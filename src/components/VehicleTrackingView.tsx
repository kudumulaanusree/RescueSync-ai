import { useMemo, useState } from 'react';
import { FastForward, MapPin, Search, Send, X } from 'lucide-react';
import type { PlatformState, Vehicle, VehicleStatus } from '../types/rescue';
import { RescueMap } from './RescueMap';

interface VehicleTrackingViewProps {
  state: PlatformState;
  onUpdateVehicle: (
    id: string,
    payload: {
      status?: VehicleStatus;
      assignedRequestId?: string;
      assignedDestination?: string;
      deliveryProgress?: number;
      cargoSummary?: string;
    }
  ) => Promise<void>;
  onTickVehicles: () => Promise<void>;
}

const STATUS_FILTERS: Array<'All' | VehicleStatus> = [
  'All',
  'Available',
  'En Route',
  'Delivering',
  'Returning',
];

const STATUS_COLOR: Record<VehicleStatus, string> = {
  Available: 'text-emerald-400',
  'En Route': 'text-cyan-400',
  Delivering: 'text-orange-400',
  Returning: 'text-sky-300',
  Maintenance: 'text-slate-400',
};

export function VehicleTrackingView({
  state,
  onUpdateVehicle,
  onTickVehicles,
}: VehicleTrackingViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | VehicleStatus>('All');
  const [search, setSearch] = useState('');
  const [focusCoords, setFocusCoords] = useState<[number, number] | null>(null);
  const [assigningVehicle, setAssigningVehicle] = useState<Vehicle | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [cargoSummary, setCargoSummary] = useState('');

  const pendingOrActiveRequests = useMemo(
    () => state.requests.filter((r) => r.status !== 'Completed'),
    [state.requests]
  );

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.vehicles.filter((v) => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.callsign.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.type.toLowerCase().includes(q) ||
        v.currentLocationName.toLowerCase().includes(q) ||
        (v.assignedDestination?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.vehicles, statusFilter, search]);

  const openAssignModal = (vehicle: Vehicle) => {
    setAssigningVehicle(vehicle);
    setSelectedRequestId(pendingOrActiveRequests[0]?.id ?? '');
    setCargoSummary(vehicle.cargoSummary ?? 'Emergency Food, Water & Medical Rations');
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningVehicle || !selectedRequestId) return;
    await onUpdateVehicle(assigningVehicle.id, {
      status: 'En Route',
      assignedRequestId: selectedRequestId,
      deliveryProgress: 15,
      cargoSummary,
    });
    setAssigningVehicle(null);
  };

  return (
    <div className="space-y-6">
      {/* Map */}
      <div className="glass-panel rounded-xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Live Fleet Telemetry & Active Delivery Routes
            </h2>
            <p className="text-xs text-slate-400">
              Track relief trucks, amphibious carriers, medical vans, and rescue helicopters
            </p>
          </div>
          <button
            type="button"
            onClick={onTickVehicles}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
          >
            <FastForward className="h-3.5 w-3.5" />
            Advance Active Deliveries
          </button>
        </div>

        <RescueMap
          vehicles={filteredVehicles}
          disasters={state.disasters}
          roadCorridors={state.roadCorridors}
          supplies={state.supplies}
          requests={state.requests}
          focusCoords={focusCoords}
          heightClass="h-[360px]"
        />
      </div>

      {/* Filter Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vehicle ID, callsign, or destination..."
            className="w-64 rounded-lg border border-slate-700/80 bg-[#081226] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Fleet Table */}
      <div className="glass-panel rounded-xl p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-3 font-medium">Vehicle</th>
                <th className="pb-3 font-medium">Current Location</th>
                <th className="pb-3 font-medium">Assigned Destination</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Delivery Progress</th>
                <th className="pb-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredVehicles.map((veh) => (
                <tr key={veh.id} className="hover:bg-slate-800/25">
                  <td className="py-3">
                    <div className="font-mono font-semibold text-slate-100">
                      {veh.callsign} <span className="text-slate-500">({veh.id})</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {veh.type} · {veh.capacityKg.toLocaleString()} kg cap
                    </div>
                  </td>
                  <td className="py-3 text-slate-200">{veh.currentLocationName}</td>
                  <td className="py-3 text-slate-200">
                    {veh.assignedDestination ? (
                      <div>
                        <div>{veh.assignedDestination}</div>
                        <div className="text-[11px] text-slate-400">
                          {veh.assignedRequestId}
                          {veh.etaMinutes ? ` · ETA ${veh.etaMinutes} min` : ''}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-500">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3">
                    <select
                      aria-label={`Status for ${veh.callsign}`}
                      value={veh.status}
                      onChange={(e) =>
                        onUpdateVehicle(veh.id, { status: e.target.value as VehicleStatus })
                      }
                      className={`rounded-lg border border-slate-700 bg-[#081226] px-2.5 py-1 text-xs font-medium focus:border-cyan-500 focus:outline-none ${STATUS_COLOR[veh.status]}`}
                    >
                      <option value="Available">Available</option>
                      <option value="En Route">En Route</option>
                      <option value="Delivering">Delivering</option>
                      <option value="Returning">Returning</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-300"
                          style={{ width: `${veh.deliveryProgress}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-slate-300">
                        {veh.deliveryProgress}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setFocusCoords([veh.lat, veh.lng])}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300"
                      >
                        <MapPin className="h-3 w-3" />
                        Track
                      </button>
                      <button
                        type="button"
                        onClick={() => openAssignModal(veh)}
                        className="inline-flex items-center gap-1 rounded bg-cyan-500/90 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                      >
                        <Send className="h-3 w-3" />
                        Assign
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Vehicle Modal */}
      {assigningVehicle && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="glass-panel-elevated w-full max-w-md rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Assign {assigningVehicle.callsign} ({assigningVehicle.type})
              </h3>
              <button
                type="button"
                onClick={() => setAssigningVehicle(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Target Emergency Request
                </label>
                <select
                  value={selectedRequestId}
                  onChange={(e) => setSelectedRequestId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  {pendingOrActiveRequests.length === 0 ? (
                    <option value="">No active requests available</option>
                  ) : (
                    pendingOrActiveRequests.map((req) => (
                      <option key={req.id} value={req.id}>
                        {req.id} — {req.locationName} ({req.priority})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Cargo Manifest Summary
                </label>
                <input
                  type="text"
                  value={cargoSummary}
                  onChange={(e) => setCargoSummary(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningVehicle(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedRequestId}
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  Dispatch Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
