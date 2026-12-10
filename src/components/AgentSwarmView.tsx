import { useState } from 'react';
import {
  Bot,
  Compass,
  PackageCheck,
  Radar,
  RefreshCw,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import type { AgentId, PlatformState } from '../types/rescue';

interface AgentSwarmViewProps {
  state: PlatformState;
  onCoordinateSwarm: () => Promise<void>;
  onOpenPlanner: () => void;
}

const AGENT_ICONS: Record<AgentId, typeof Radar> = {
  'disaster-intel': Radar,
  'supply-mgmt': PackageCheck,
  'route-opt': Compass,
  'fleet-coord': Truck,
  'emergency-coord': ShieldAlert,
};

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function AgentSwarmView({
  state,
  onCoordinateSwarm,
  onOpenPlanner,
}: AgentSwarmViewProps) {
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    setRunning(true);
    try {
      await onCoordinateSwarm();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Swarm Controls */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-50">
            Autonomous Five-Agent Coordination Swarm
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Deterministic rule-based simulation across hazard telemetry, inventory thresholds, road safety, and vehicle routing
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenPlanner}
            className="rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
          >
            Open Response Planner
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Synchronizing Swarm...' : 'Run Swarm Coordination Cycle'}
          </button>
        </div>
      </div>

      {/* 5 Specialized Agent Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {state.agents.map((agent) => {
          const Icon = AGENT_ICONS[agent.id] ?? Bot;
          const isCoordinator = agent.id === 'emergency-coord';

          return (
            <div
              key={agent.id}
              className={`glass-panel rounded-xl p-5 ${
                isCoordinator ? 'lg:col-span-2 border-cyan-500/30' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-50">
                      {agent.name}
                    </h3>
                    <div className="mt-0.5 text-xs text-slate-400">
                      <span className="text-cyan-400">{agent.status}</span>
                      {' · '}
                      <span>{agent.reasoningMode}</span>
                      {' · '}
                      <span className="font-mono tabular-nums">
                        Updated {formatTime(agent.lastRunAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-5">
                  {agent.metrics.map((m) => (
                    <div key={m.label} className="text-right">
                      <div className="text-[11px] text-slate-400">{m.label}</div>
                      <div className="font-mono text-base font-semibold tabular-nums text-slate-100">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-300">{agent.role}</p>

              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 md:grid-cols-2">
                <div>
                  <div className="text-[11px] font-medium text-slate-400">
                    Core Responsibilities
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                    {agent.responsibilities.map((resp) => (
                      <li key={resp} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" />
                        <span>{resp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-400">
                      Latest Activity
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {agent.latestActivity}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#081226]/90 p-3">
                    <div className="text-[11px] font-medium text-cyan-400">
                      Active Decision
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-100">
                      {agent.latestDecision}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Road Corridor Analysis Table owned by Route Optimisation Agent */}
      <div className="glass-panel rounded-xl p-5">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-50">
            Route Safety & Road Corridor Matrix
          </h3>
          <p className="text-xs text-slate-400">
            Evaluated continuously by the Route Optimisation Agent
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 font-medium">Corridor</th>
                <th className="pb-2.5 font-medium">Safety Status</th>
                <th className="pb-2.5 font-medium">Condition Assessment</th>
                <th className="pb-2.5 text-right font-medium">Distance</th>
                <th className="pb-2.5 text-right font-medium">Est. Transit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {state.roadCorridors.map((road) => {
                const statusColor =
                  road.status === 'Blocked'
                    ? 'text-red-400'
                    : road.status === 'Caution'
                    ? 'text-orange-400'
                    : 'text-emerald-400';

                return (
                  <tr key={road.id} className="hover:bg-slate-800/30">
                    <td className="py-3 font-medium text-slate-100">{road.name}</td>
                    <td className={`py-3 font-medium ${statusColor}`}>{road.status}</td>
                    <td className="py-3 text-slate-300">{road.reason}</td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                      {road.distanceKm} km
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-200">
                      {road.estimatedMinutes > 0 ? `${road.estimatedMinutes} min` : 'Closed'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
