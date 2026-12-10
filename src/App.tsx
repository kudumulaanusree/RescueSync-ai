import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ClipboardList,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Play,
  RotateCcw,
  ShieldAlert,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { AgentSwarmView } from './components/AgentSwarmView';
import { SignInPage, SignOutPage } from './components/AuthPages';
import { CommandCentreView, type NavSection } from './components/CommandCentreView';
import { DemoScenarioBanner } from './components/DemoScenarioBanner';
import { DisasterMonitoringView } from './components/DisasterMonitoringView';
import { EmergencyRequestsView } from './components/EmergencyRequestsView';
import { ResponsePlannerView } from './components/ResponsePlannerView';
import { SupplyChainView } from './components/SupplyChainView';
import { VehicleTrackingView } from './components/VehicleTrackingView';
import { api, setAuthToken, setOnUnauthorized } from './services/api';
import type {
  AuthUser,
  EmergencyRequest,
  OperatorRole,
  PlatformState,
} from './types/rescue';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'command', label: 'Command Centre', icon: LayoutDashboard },
  { id: 'disasters', label: 'Disaster Monitoring', icon: AlertTriangle },
  { id: 'agents', label: 'AI Agent Swarm', icon: Bot },
  { id: 'supplies', label: 'Supply Chain', icon: Package },
  { id: 'vehicles', label: 'Vehicle Tracking', icon: Truck },
  { id: 'requests', label: 'Emergency Requests', icon: ClipboardList },
  { id: 'planner', label: 'Response Planner', icon: Cpu },
];

type AuthView = 'signin' | 'dashboard' | 'signout';

export default function App() {
  const [authView, setAuthView] = useState<AuthView>('signin');
  const [authReady, setAuthReady] = useState(false);
  const [hasAccounts, setHasAccounts] = useState(true);
  const [signInInitialTab, setSignInInitialTab] = useState<'signin' | 'register' | undefined>(
    undefined
  );
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [lastSignedOutUser, setLastSignedOutUser] = useState<AuthUser | null>(null);
  const [signedOutAt, setSignedOutAt] = useState<string>(new Date().toISOString());

  const [state, setState] = useState<PlatformState | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('command');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authConnectionError, setAuthConnectionError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoSteps, setDemoSteps] = useState<string[] | null>(null);
  const [plannerRequestId, setPlannerRequestId] = useState<string | undefined>(undefined);

  const checkAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setHasAccounts(status.hasAccounts);
      setAuthConnectionError(null);
    } catch (err) {
      setHasAccounts(true);
      setAuthConnectionError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the RescueSync backend API server.'
      );
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  useEffect(() => {
    setOnUnauthorized(() => {
      setAuthToken(null);
      setCurrentUser(null);
      setState(null);
      setAuthView('signin');
      setError('Your session expired. Please sign in again.');
    });
    return () => setOnUnauthorized(null);
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getState();
      setState(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach RescueSync API');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLogin = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setAuthToken(res.token);
    setCurrentUser(res.user);
    setHasAccounts(true);
    setError(null);
    setAuthView('dashboard');
    await loadState();
  };

  const handleRegister = async (payload: {
    email: string;
    name: string;
    password: string;
    role: OperatorRole;
  }) => {
    const res = await api.register(payload);
    setAuthToken(res.token);
    setCurrentUser(res.user);
    setHasAccounts(true);
    setError(null);
    setAuthView('dashboard');
    await loadState();
  };

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // Proceed with client session clear even if server session already expired
    } finally {
      setLastSignedOutUser(currentUser);
      setSignedOutAt(new Date().toISOString());
      setAuthToken(null);
      setCurrentUser(null);
      setState(null);
      setDemoSteps(null);
      setMobileMenuOpen(false);
      setAuthView('signout');
    }
  };

  const handleRunFloodDemo = async () => {
    setDemoLoading(true);
    try {
      const res = await api.runFloodDemo();
      setState(res.state);
      setDemoSteps(res.summary.steps);
      setActiveNav('command');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run flood demo scenario');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleResetDemo = async () => {
    try {
      const res = await api.resetDemo();
      setState(res.state);
      setDemoSteps(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset demo data');
    }
  };

  const handlePlanRequest = (req: EmergencyRequest) => {
    setPlannerRequestId(req.id);
    setActiveNav('planner');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#060d1f] flex items-center justify-center text-xs text-slate-400">
        Initializing RescueSync AI Command Portal...
      </div>
    );
  }

  if (authView === 'signin') {
    return (
      <SignInPage
        hasAccounts={hasAccounts}
        initialTab={signInInitialTab}
        backendError={authConnectionError}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  if (authView === 'signout') {
    return (
      <SignOutPage
        lastUser={lastSignedOutUser}
        signedOutAt={signedOutAt}
        onReturnToSignIn={() => {
          setSignInInitialTab('signin');
          setAuthView('signin');
        }}
        onSwitchToRegister={() => {
          setSignInInitialTab('register');
          setAuthView('signin');
        }}
      />
    );
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#081226] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-5 w-5 text-cyan-400" />
          <span className="font-display text-base font-bold tracking-tight text-slate-50">
            RescueSync AI
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation"
            className="rounded-lg border border-slate-700 p-2 text-slate-200"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden'
        } w-full shrink-0 border-b border-slate-800/80 bg-[#081226]/95 lg:block lg:w-64 lg:border-b-0 lg:border-r`}
      >
        <div className="flex h-full flex-col justify-between p-4">
          <div>
            <div className="hidden items-center gap-2.5 px-2 py-2 lg:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <div className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap">
                  RescueSync AI
                </div>
                <div className="text-[11px] text-slate-400">Disaster Relief Command</div>
              </div>
            </div>

            <nav className="mt-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                const badgeCount =
                  item.id === 'disasters'
                    ? state?.disasters.filter((d) => d.status === 'Active').length
                    : item.id === 'requests'
                    ? state?.requests.filter((r) => r.status === 'Pending').length
                    : undefined;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </span>
                    {badgeCount !== undefined && badgeCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-orange-400">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 space-y-3">
            {/* Sidebar Demo Quick Action */}
            <div className="rounded-xl border border-slate-800 bg-[#060d1f]/80 p-3.5">
              <div className="text-xs font-semibold text-slate-100">Hackathon Demo</div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                Simulate a major river flood triggering all 5 AI agents, safe rerouting, and dispatch.
              </p>
              <button
                type="button"
                onClick={handleRunFloodDemo}
                disabled={demoLoading}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                {demoLoading ? 'Simulating...' : 'Run Flood Demo'}
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Demo Data
              </button>
            </div>

            {/* Signed-In Operator Card & Sign Out */}
            {currentUser && (
              <div className="rounded-xl border border-slate-800 bg-[#060d1f]/90 p-3.5">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {currentUser.name}
                    </div>
                    <div className="truncate text-[11px] text-cyan-400">{currentUser.role}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-red-500/40 hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 bg-[#081226]/70 px-6 py-4">
          <div>
            <h1 className="font-display text-xl font-semibold tracking-tight text-slate-50">
              {activeNavMeta.label}
            </h1>
            <p className="text-xs text-slate-400">
              Krishna–Godavari Operational Theatre ·{' '}
              {state
                ? `${state.disasters.filter((d) => d.status === 'Active').length} active hazards · Updated ${new Date(
                    state.lastUpdated
                  ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'Loading telemetry...'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser && (
              <span className="hidden text-xs text-slate-300 md:inline">
                {currentUser.name} · <span className="text-cyan-400">{currentUser.role}</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleRunFloodDemo}
              disabled={demoLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-400 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              {demoLoading ? 'Running Demo...' : '1-Click Flood Demo'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-red-500/40 hover:text-red-300 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6 space-y-6">
          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-300">
              {error}
            </div>
          )}

          {demoSteps && state && (
            <DemoScenarioBanner
              state={state}
              steps={demoSteps}
              onClose={() => setDemoSteps(null)}
              onTickVehicles={async () => {
                const res = await api.tickVehicles();
                setState(res.state);
              }}
              onResetDemo={handleResetDemo}
              onNavigate={setActiveNav}
            />
          )}

          {loading || !state ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="glass-panel h-28 animate-pulse rounded-xl bg-slate-800/30"
                />
              ))}
            </div>
          ) : (
            <>
              {activeNav === 'command' && (
                <CommandCentreView
                  state={state}
                  onNavigate={setActiveNav}
                  onRunFloodDemo={handleRunFloodDemo}
                  onTickVehicles={async () => {
                    const res = await api.tickVehicles();
                    setState(res.state);
                  }}
                  demoLoading={demoLoading}
                />
              )}

              {activeNav === 'disasters' && (
                <DisasterMonitoringView
                  state={state}
                  onCreateDisaster={async (payload) => {
                    const res = await api.createDisaster(payload);
                    setState(res.state);
                  }}
                  onUpdateStatus={async (id, status) => {
                    const res = await api.updateDisasterStatus(id, status);
                    setState(res.state);
                  }}
                />
              )}

              {activeNav === 'agents' && (
                <AgentSwarmView
                  state={state}
                  onCoordinateSwarm={async () => {
                    const res = await api.coordinateSwarm();
                    setState(res.state);
                  }}
                  onOpenPlanner={() => setActiveNav('planner')}
                />
              )}

              {activeNav === 'supplies' && (
                <SupplyChainView
                  state={state}
                  onUpdateSupply={async (id, payload) => {
                    const res = await api.updateSupply(id, payload);
                    setState(res.state);
                  }}
                  onCreateSupply={async (payload) => {
                    const res = await api.createSupply(payload);
                    setState(res.state);
                  }}
                />
              )}

              {activeNav === 'vehicles' && (
                <VehicleTrackingView
                  state={state}
                  onUpdateVehicle={async (id, payload) => {
                    const res = await api.updateVehicle(id, payload);
                    setState(res.state);
                  }}
                  onTickVehicles={async () => {
                    const res = await api.tickVehicles();
                    setState(res.state);
                  }}
                />
              )}

              {activeNav === 'requests' && (
                <EmergencyRequestsView
                  state={state}
                  onCreateRequest={async (payload) => {
                    const res = await api.createRequest(payload);
                    setState(res.state);
                  }}
                  onUpdateRequest={async (id, payload) => {
                    const res = await api.updateRequest(id, payload);
                    setState(res.state);
                  }}
                  onPlanRequest={handlePlanRequest}
                />
              )}

              {activeNav === 'planner' && (
                <ResponsePlannerView
                  state={state}
                  initialRequestId={plannerRequestId}
                  onGeneratePlan={async (payload) => {
                    const res = await api.generatePlan(payload);
                    return res.plan;
                  }}
                  onExecutePlan={async (payload) => {
                    const res = await api.executePlan(payload);
                    setState(res.state);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
