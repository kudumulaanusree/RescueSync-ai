import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Package,
  Play,
  Truck,
} from 'lucide-react';
import type { PlatformState } from '../types/rescue';
import { AnalyticsCharts } from './AnalyticsCharts';
import { RescueMap } from './RescueMap';

export type NavSection =
  | 'command'
  | 'disasters'
  | 'agents'
  | 'supplies'
  | 'vehicles'
  | 'requests'
  | 'planner';

interface CommandCentreViewProps {
  state: PlatformState;
  onNavigate: (section: NavSection) => void;
  onRunFloodDemo: () => void;
  onTickVehicles: () => void;
  demoLoading: boolean;
}

function formatTimeAgo(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  return `${hrs}h ${diffMin % 60}m ago`;
}

export function CommandCentreView({
  state,
  onNavigate,
  onRunFloodDemo,
  onTickVehicles,
  demoLoading,
}: CommandCentreViewProps) {
  const activeDisasters = state.disasters.filter((d) => d.status === 'Active').length;
  const totalVehicles = state.vehicles.length;
  const activeMissions = state.vehicles.filter(
    (v) => v.status === 'En Route' || v.status === 'Delivering'
  ).length;
  const totalSupplies = state.supplies.reduce((sum, s) => sum + s.quantity, 0);
  const shortageCount = state.supplies.filter((s) => s.status !== 'Adequate').length;
  const pendingRequests = state.requests.filter((r) => r.status === 'Pending').length;
  const completedDeliveries = state.requests.filter((r) => r.status === 'Completed').length;

  const severityTone: Record<string, string> = {
    critical: 'text-red-400',
    warning: 'text-orange-400',
    success: 'text-emerald-400',
    info: 'text-cyan-400',
  };

  return (
    <div className="space-y-6">
      {/* Top 5 Operational KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <button
          type="button"
          onClick={() => onNavigate('disasters')}
          className="glass-panel group rounded-xl p-4 text-left transition-colors hover:border-red-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Disasters</span>
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {activeDisasters}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {state.disasters.length} total tracked hazards
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vehicles')}
          className="glass-panel group rounded-xl p-4 text-left transition-colors hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Relief Vehicles</span>
            <Truck className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {totalVehicles}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {activeMissions} active · {totalVehicles - activeMissions} standby/returning
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('supplies')}
          className="glass-panel group rounded-xl p-4 text-left transition-colors hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Available Supplies</span>
            <Package className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {totalSupplies.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-orange-400">
            {shortageCount} SKU(s) below threshold
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('requests')}
          className="glass-panel group rounded-xl p-4 text-left transition-colors hover:border-orange-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Requests</span>
            <ClipboardList className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {pendingRequests}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Awaiting vehicle & supply dispatch
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('requests')}
          className="glass-panel group rounded-xl p-4 text-left transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Completed Deliveries</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {completedDeliveries}
          </div>
          <div className="mt-1 text-xs text-emerald-400">
            Verified shelter handoffs
          </div>
        </button>
      </div>

      {/* Main Tactical Split: Map + Live Activity Feed */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="glass-panel rounded-xl p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Regional Operations & Hazard Map
              </h2>
              <p className="text-xs text-slate-400">
                Live disaster zones, road corridor safety, supply depots, and relief fleet
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onTickVehicles}
                className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
              >
                Advance Fleet Progress
              </button>
              <button
                type="button"
                onClick={onRunFloodDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                {demoLoading ? 'Running Flood Demo...' : 'Run Flood Demo Scenario'}
              </button>
            </div>
          </div>

          <RescueMap
            disasters={state.disasters}
            vehicles={state.vehicles}
            supplies={state.supplies}
            requests={state.requests}
            roadCorridors={state.roadCorridors}
            heightClass="h-[390px]"
          />
        </div>

        {/* Live Operational Activity Feed */}
        <div className="glass-panel flex flex-col rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Operational Activity Feed
              </h2>
              <p className="text-xs text-slate-400">
                Multi-agent decisions & dispatch events
              </p>
            </div>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1 max-h-[390px]">
            {state.activityFeed.slice(0, 14).map((item) => (
              <div
                key={item.id}
                className="border-b border-slate-800/70 pb-3 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-medium ${severityTone[item.severity] ?? 'text-slate-300'}`}>
                    {item.source}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {formatTimeAgo(item.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {item.message}
                </p>
                <div className="mt-1 text-[11px] text-slate-500">
                  {item.category} · {item.severity.toUpperCase()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Analytics Charts */}
      <AnalyticsCharts supplies={state.supplies} requests={state.requests} />

      {/* AI Agent Swarm Summary Strip */}
      <div className="glass-panel rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              AI Agent Swarm Decisions
            </h2>
            <p className="text-xs text-slate-400">
              Five specialized agents coordinating hazards, inventory, routes, and fleet dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('agents')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
          >
            Open Swarm Console
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {state.agents.map((agent) => (
            <div
              key={agent.id}
              className="rounded-lg border border-slate-800/90 bg-[#081226]/70 p-3.5"
            >
              <div className="text-xs font-semibold text-cyan-300">{agent.shortTitle}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {agent.status} · {agent.reasoningMode}
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                {agent.latestDecision}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
