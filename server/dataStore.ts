import fs from 'fs';
import path from 'path';
import type {
  ActivityLog,
  PlatformState,
  StockStatus,
  SupplyItem,
} from '../src/types/rescue.ts';
import { createInitialSeedState } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'rescuesync-db.json');

export function computeStockStatus(item: Pick<SupplyItem, 'quantity' | 'minThreshold'>): StockStatus {
  if (item.quantity <= item.minThreshold * 0.72) {
    return 'Critical Shortage';
  }
  if (item.quantity <= item.minThreshold) {
    return 'Low Stock';
  }
  return 'Adequate';
}

class DataStore {
  private state: PlatformState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): PlatformState {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as PlatformState;
        parsed.geminiAvailable = Boolean(process.env.GEMINI_API_KEY);
        return parsed;
      }
    } catch (error) {
      console.error('Failed to read persisted RescueSync DB, initializing seed data:', error);
    }
    const seed = createInitialSeedState();
    this.persist(seed);
    return seed;
  }

  private persist(nextState: PlatformState): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(nextState, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to persist RescueSync DB:', error);
    }
  }

  getState(): PlatformState {
    this.state.geminiAvailable = Boolean(process.env.GEMINI_API_KEY);
    return this.state;
  }

  saveState(updater: (current: PlatformState) => PlatformState): PlatformState {
    const updated = updater(this.state);
    updated.lastUpdated = new Date().toISOString();
    updated.geminiAvailable = Boolean(process.env.GEMINI_API_KEY);
    this.state = updated;
    this.persist(updated);
    return this.state;
  }

  resetDemoState(): PlatformState {
    const seed = createInitialSeedState();
    this.state = seed;
    this.persist(seed);
    return this.state;
  }

  appendActivity(
    entry: Omit<ActivityLog, 'id' | 'timestamp'> & { timestamp?: string }
  ): ActivityLog {
    const log: ActivityLog = {
      id: `ACT-${Date.now().toString(36).toUpperCase()}`,
      timestamp: entry.timestamp ?? new Date().toISOString(),
      source: entry.source,
      category: entry.category,
      message: entry.message,
      severity: entry.severity,
    };
    this.saveState((s) => ({
      ...s,
      activityFeed: [log, ...s.activityFeed].slice(0, 60),
    }));
    return log;
  }
}

export const dataStore = new DataStore();
