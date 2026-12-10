import { CheckCircle2, FastForward, RotateCcw, X } from 'lucide-react';
import type { PlatformState } from '../types/rescue';
import type { NavSection } from './CommandCentreView';

interface DemoScenarioBannerProps {
  state: PlatformState;
  steps: string[];
  onClose: () => void;
  onTickVehicles: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export function DemoScenarioBanner({
  state,
  steps,
  onClose,
  onTickVehicles,
  onResetDemo,
  onNavigate,
}: DemoScenarioBannerProps) {
  const aqua = state.vehicles.find((v) => v.id === 'VEH-01');
  const rotor = state.vehicles.find((v) => v.id === 'VEH-04');

  return (
    <div className="glass-panel-elevated rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-xs font-medium text-cyan-400">
            Hackathon Demonstration Active · Krishna River Basin Flash Flood
          </div>
          <h3 className="mt-1 font-display text-base font-semibold text-slate-50">
            End-to-End Multi-Agent Flood Relief Coordination
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTickVehicles}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
          >
            <FastForward className="h-3.5 w-3.5" />
            Advance Delivery Progress
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Baseline
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scenario summary"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Demo Vehicles */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {[aqua, rotor].filter(Boolean).map((veh) => (
          <div
            key={veh!.id}
            className="rounded-lg border border-slate-800 bg-[#081226]/75 p-3.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-cyan-300">
                {veh!.callsign} · {veh!.type}
              </span>
              <span className="font-mono tabular-nums text-slate-200">
                {veh!.status} ({veh!.deliveryProgress}%)
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-cyan-400 transition-all duration-300"
                style={{ width: `${veh!.deliveryProgress}%` }}
              />
            </div>
            <div className="mt-2 text-[11px] text-slate-400">
              {veh!.cargoSummary || 'Standing by'}
            </div>
          </div>
        ))}
      </div>

      {/* 10 Execution Steps */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {steps.map((step) => (
          <div key={step} className="flex items-start gap-2 text-xs text-slate-200">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{step}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-800/80 pt-3 text-xs">
        <span className="text-slate-400">Inspect module updates:</span>
        <button
          type="button"
          onClick={() => onNavigate('disasters')}
          className="font-medium text-cyan-400 hover:text-cyan-300"
        >
          Disaster Map
        </button>
        <span className="text-slate-600">·</span>
        <button
          type="button"
          onClick={() => onNavigate('agents')}
          className="font-medium text-cyan-400 hover:text-cyan-300"
        >
          AI Agent Swarm
        </button>
        <span className="text-slate-600">·</span>
        <button
          type="button"
          onClick={() => onNavigate('vehicles')}
          className="font-medium text-cyan-400 hover:text-cyan-300"
        >
          Vehicle Tracking
        </button>
        <span className="text-slate-600">·</span>
        <button
          type="button"
          onClick={() => onNavigate('supplies')}
          className="font-medium text-cyan-400 hover:text-cyan-300"
        >
          Supply Inventory
        </button>
      </div>
    </div>
  );
}
