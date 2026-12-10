import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AuthUser, OperatorRole } from '../src/types/rescue.ts';

interface StoredUserRecord {
  id: string;
  email: string;
  name: string;
  role: OperatorRole;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionRecord {
  jti: string;
  userId: string;
  expiresAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'rescuesync-users.json');

const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const ALLOWED_ROLES: OperatorRole[] = [
  'Incident Commander',
  'Logistics Officer',
  'Field Coordinator',
];

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function toPublicUser(record: StoredUserRecord): AuthUser {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    createdAt: record.createdAt,
  };
}

class AuthStore {
  private users: StoredUserRecord[] = [];
  private activeSessions = new Map<string, SessionRecord>();

  constructor() {
    this.users = this.loadUsers();
  }

  private loadUsers(): StoredUserRecord[] {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(USERS_FILE)) {
        const raw = fs.readFileSync(USERS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as StoredUserRecord[];
      }
    } catch (err) {
      console.error('Failed to read users store:', err);
    }
    return [];
  }

  private persistUsers(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(USERS_FILE, JSON.stringify(this.users, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to persist users store:', err);
    }
  }

  hasAnyUsers(): boolean {
    return this.users.length > 0;
  }

  registerUser(params: {
    email: string;
    name: string;
    password: string;
    role?: string;
  }): { user: AuthUser; token: string } {
    const email = params.email.trim().toLowerCase();
    const name = params.name.trim();
    const password = params.password;
    const role: OperatorRole = ALLOWED_ROLES.includes(params.role as OperatorRole)
      ? (params.role as OperatorRole)
      : 'Incident Commander';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please provide a valid email address.');
    }
    if (name.length < 2 || name.length > 80) {
      throw new Error('Display name must be between 2 and 80 characters.');
    }
    if (password.length < 8 || password.length > 128) {
      throw new Error('Password must be at least 8 characters long.');
    }
    if (this.users.some((u) => u.email === email)) {
      throw new Error('An operator account with this email already exists.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const record: StoredUserRecord = {
      id: `USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      email,
      name,
      role,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    this.users.push(record);
    this.persistUsers();

    const token = this.issueToken(record.id);
    return { user: toPublicUser(record), token };
  }

  loginUser(params: { email: string; password: string }): { user: AuthUser; token: string } {
    const email = params.email.trim().toLowerCase();
    const password = params.password;

    const record = this.users.find((u) => u.email === email);
    if (!record || !verifyPassword(password, record.salt, record.passwordHash)) {
      throw new Error('Invalid email or password.');
    }

    const token = this.issueToken(record.id);
    return { user: toPublicUser(record), token };
  }

  private issueToken(userId: string): string {
    const jti = crypto.randomBytes(16).toString('hex');
    const expiresAt = Date.now() + SESSION_TTL_MS;
    this.activeSessions.set(jti, { jti, userId, expiresAt });

    const payload = Buffer.from(JSON.stringify({ sub: userId, jti, exp: expiresAt })).toString(
      'base64url'
    );
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  verifyToken(token: string): AuthUser | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;

    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
        sub: string;
        jti: string;
        exp: number;
      };
      if (Date.now() > parsed.exp) {
        this.activeSessions.delete(parsed.jti);
        return null;
      }
      const session = this.activeSessions.get(parsed.jti);
      if (!session || session.userId !== parsed.sub) {
        return null;
      }
      const user = this.users.find((u) => u.id === parsed.sub);
      return user ? toPublicUser(user) : null;
    } catch {
      return null;
    }
  }

  revokeToken(token: string): void {
    const parts = token.split('.');
    if (parts.length !== 2) return;
    try {
      const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as {
        jti?: string;
      };
      if (parsed.jti) {
        this.activeSessions.delete(parsed.jti);
      }
    } catch {
      // Ignore malformed token on logout
    }
  }
}

export const authStore = new AuthStore();
