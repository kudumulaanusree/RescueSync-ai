import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  ShieldAlert,
  User,
  UserPlus,
} from 'lucide-react';
import type { AuthUser, OperatorRole } from '../types/rescue';

interface SignInPageProps {
  hasAccounts: boolean;
  backendError?: string | null;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: {
    email: string;
    name: string;
    password: string;
    role: OperatorRole;
  }) => Promise<void>;
  initialTab?: 'signin' | 'register';
}

export function SignInPage({
  hasAccounts,
  backendError,
  onLogin,
  onRegister,
  initialTab,
}: SignInPageProps) {
  const [tab, setTab] = useState<'signin' | 'register'>(
    initialTab ?? (hasAccounts ? 'signin' : 'register')
  );
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<OperatorRole>('Incident Commander');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialTab) {
      setTab(hasAccounts ? 'signin' : 'register');
    }
  }, [hasAccounts, initialTab]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === 'signin') {
        await onLogin(email, password);
      } else {
        await onRegister({ email, name, password, role });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Briefing Panel */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold tracking-tight text-slate-50">
                RescueSync AI
              </div>
              <div className="text-xs text-slate-400">
                Autonomous Disaster Response & Supply Chain Platform
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-50 text-balance">
              Command centre access for multi-agent disaster relief.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 max-w-lg">
              Sign in to monitor active floods, cyclones, earthquakes, and wildfires, inspect warehouse stock, track relief fleets, and execute coordinated dispatch plans.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2">
            <div className="glass-panel rounded-xl p-4">
              <div className="font-mono text-lg font-semibold tabular-nums text-cyan-400">5</div>
              <div className="mt-1 text-xs text-slate-300">Specialized AI Agents</div>
            </div>
            <div className="glass-panel rounded-xl p-4">
              <div className="font-mono text-lg font-semibold tabular-nums text-orange-400">4</div>
              <div className="mt-1 text-xs text-slate-300">Regional Supply Hubs</div>
            </div>
            <div className="glass-panel rounded-xl p-4">
              <div className="font-mono text-lg font-semibold tabular-nums text-emerald-400">24/7</div>
              <div className="mt-1 text-xs text-slate-300">Route & Fleet Tracking</div>
            </div>
          </div>
        </div>

        {/* Right Sign In / Create Account Card */}
        <div className="lg:col-span-6">
          <div className="glass-panel-elevated rounded-2xl p-6 sm:p-8">
            <div className="flex rounded-lg border border-slate-800 bg-[#081226] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setError(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                  tab === 'signin'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                  tab === 'register'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create Operator Account
              </button>
            </div>

            {!hasAccounts && !backendError && tab === 'register' && (
              <div className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-3.5 py-2.5 text-xs text-cyan-200">
                No operator accounts exist yet. Create your first commander account below to unlock the dashboard.
              </div>
            )}

            {(error || backendError) && (
              <div className="mt-4 rounded-lg border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-300">
                {error || backendError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {tab === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Operator Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Anusree Kudumula"
                        className="w-full rounded-lg border border-slate-700 bg-[#081226] py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-role"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      Command Role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as OperatorRole)}
                      className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="Incident Commander">Incident Commander</option>
                      <option value="Logistics Officer">Logistics Officer</option>
                      <option value="Field Coordinator">Field Coordinator</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="commander@rescuesync.org"
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] py-2.5 pl-9 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? tab === 'signin'
                      ? 'Signing In...'
                      : 'Creating Account...'
                    : tab === 'signin'
                    ? 'Sign In to Dashboard'
                    : 'Create Account & Enter Dashboard'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SignOutPageProps {
  lastUser: AuthUser | null;
  signedOutAt: string;
  onReturnToSignIn: () => void;
  onSwitchToRegister: () => void;
}

export function SignOutPage({
  lastUser,
  signedOutAt,
  onReturnToSignIn,
  onSwitchToRegister,
}: SignOutPageProps) {
  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 flex items-center justify-center px-4 py-12">
      <div className="glass-panel-elevated w-full max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <h1 className="mt-5 font-display text-2xl font-semibold text-slate-50">
          You have signed out
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Your RescueSync AI command session has been terminated and your active access token was revoked on the server.
        </p>

        {lastUser && (
          <div className="mt-6 rounded-xl border border-slate-800 bg-[#081226]/80 p-4 text-left text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Operator</span>
              <span className="font-medium text-slate-100">{lastUser.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Role</span>
              <span className="text-cyan-400">{lastUser.role}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Email</span>
              <span className="font-mono text-slate-300">{lastUser.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Signed Out At</span>
              <span className="font-mono tabular-nums text-slate-300">
                {new Date(signedOutAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
          </div>
        )}

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onReturnToSignIn}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <LogIn className="h-4 w-4" />
            Return to Sign In
          </button>
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Sign In with Another Account
          </button>
        </div>
      </div>
    </div>
  );
}
