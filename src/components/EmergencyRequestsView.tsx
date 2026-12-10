import { useMemo, useState } from 'react';
import { CheckCircle, Plus, Search, Sparkles, X } from 'lucide-react';
import type {
  DisasterType,
  EmergencyRequest,
  PlatformState,
  RequestPriority,
  RequestStatus,
  SupplyCategory,
} from '../types/rescue';

interface EmergencyRequestsViewProps {
  state: PlatformState;
  onCreateRequest: (payload: {
    locationName: string;
    lat?: number;
    lng?: number;
    emergencyType: DisasterType;
    priority: RequestPriority;
    peopleAffected: number;
    requiredSupplies: Array<{ category: SupplyCategory; quantity: number }>;
    notes?: string;
  }) => Promise<void>;
  onUpdateRequest: (
    id: string,
    payload: { status?: RequestStatus; priority?: RequestPriority }
  ) => Promise<void>;
  onPlanRequest: (request: EmergencyRequest) => void;
}

const STATUS_TABS: Array<'All' | RequestStatus> = ['All', 'Pending', 'Assigned', 'Completed'];

const PRIORITY_COLORS: Record<RequestPriority, string> = {
  Critical: 'text-red-400',
  High: 'text-orange-400',
  Medium: 'text-amber-300',
  Low: 'text-cyan-300',
};

const STATUS_COLORS: Record<RequestStatus, string> = {
  Pending: 'text-orange-400',
  Assigned: 'text-cyan-400',
  Completed: 'text-emerald-400',
};

export function EmergencyRequestsView({
  state,
  onCreateRequest,
  onUpdateRequest,
  onPlanRequest,
}: EmergencyRequestsViewProps) {
  const [statusTab, setStatusTab] = useState<'All' | RequestStatus>('All');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [form, setForm] = useState({
    locationName: '',
    emergencyType: 'Flood' as DisasterType,
    priority: 'High' as RequestPriority,
    peopleAffected: '1200',
    foodQty: '800',
    waterQty: '600',
    medicalQty: '100',
    rescueQty: '15',
    lat: '16.54',
    lng: '80.74',
    notes: '',
  });

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.requests.filter((r) => {
      if (statusTab !== 'All' && r.status !== statusTab) return false;
      if (!q) return true;
      return (
        r.locationName.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.emergencyType.toLowerCase().includes(q)
      );
    });
  }, [state.requests, statusTab, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.locationName.trim()) return;
    const requiredSupplies: Array<{ category: SupplyCategory; quantity: number }> = [];
    if (Number(form.foodQty) > 0)
      requiredSupplies.push({ category: 'Food Packets', quantity: Number(form.foodQty) });
    if (Number(form.waterQty) > 0)
      requiredSupplies.push({ category: 'Drinking Water', quantity: Number(form.waterQty) });
    if (Number(form.medicalQty) > 0)
      requiredSupplies.push({ category: 'Medical Kits', quantity: Number(form.medicalQty) });
    if (Number(form.rescueQty) > 0)
      requiredSupplies.push({ category: 'Rescue Equipment', quantity: Number(form.rescueQty) });

    await onCreateRequest({
      locationName: form.locationName,
      emergencyType: form.emergencyType,
      priority: form.priority,
      peopleAffected: Number(form.peopleAffected) || 500,
      lat: Number(form.lat) || 16.54,
      lng: Number(form.lng) || 80.74,
      requiredSupplies,
      notes: form.notes,
    });
    setShowCreateModal(false);
    setForm({
      locationName: '',
      emergencyType: 'Flood',
      priority: 'High',
      peopleAffected: '1200',
      foodQty: '800',
      waterQty: '600',
      medicalQty: '100',
      rescueQty: '15',
      lat: '16.54',
      lng: '80.74',
      notes: '',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Filter Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusTab === tab
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search request or location..."
              className="w-56 rounded-lg border border-slate-700/80 bg-[#081226] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-orange-400 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            New Relief Request
          </button>
        </div>
      </div>

      {/* Request Cards */}
      <div className="space-y-4">
        {filteredRequests.map((req) => {
          const assignedVehicle = req.assignedVehicleId
            ? state.vehicles.find((v) => v.id === req.assignedVehicleId)
            : null;

          return (
            <div key={req.id} className="glass-panel rounded-xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">
                    <span className="font-mono font-medium text-slate-200">{req.id}</span>
                    {' · '}
                    <span className={PRIORITY_COLORS[req.priority]}>{req.priority} Priority</span>
                    {' · '}
                    <span>{req.emergencyType}</span>
                    {' · '}
                    <span className={STATUS_COLORS[req.status]}>{req.status}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-50">
                    {req.locationName}
                  </h3>
                  {req.notes && (
                    <p className="mt-1 text-xs text-slate-400">{req.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {req.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => onPlanRequest(req)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Plan & Dispatch
                    </button>
                  )}
                  {req.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => onUpdateRequest(req.id, { status: 'Completed' })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:border-emerald-500/50 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle className="h-3.5 w-3.5" />
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-3 md:grid-cols-3 text-xs">
                <div>
                  <span className="text-slate-400">People Affected</span>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-100">
                    {req.peopleAffected.toLocaleString()}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400">Required Supplies</span>
                  <div className="mt-0.5 text-slate-200">
                    {req.requiredSupplies
                      .map((s) => `${s.quantity.toLocaleString()} ${s.category}`)
                      .join(' · ')}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400">Assignment & Route</span>
                  <div className="mt-0.5 text-slate-200">
                    {assignedVehicle
                      ? `${assignedVehicle.callsign} (${assignedVehicle.deliveryProgress}%) · ${
                          req.recommendedRoute ?? 'Active Corridor'
                        }`
                      : 'Awaiting vehicle & route assignment'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {filteredRequests.length === 0 && (
          <div className="glass-panel rounded-xl p-10 text-center text-sm text-slate-400">
            No relief requests match the selected filter.
          </div>
        )}
      </div>

      {/* Create Request Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="glass-panel-elevated w-full max-w-lg rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-50">
                Create Emergency Relief Request
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Disaster Location / Shelter Name
                </label>
                <input
                  type="text"
                  required
                  value={form.locationName}
                  onChange={(e) => setForm({ ...form, locationName: e.target.value })}
                  placeholder="e.g., Avanigadda Cyclone Relief Shelter"
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Emergency Type
                  </label>
                  <select
                    value={form.emergencyType}
                    onChange={(e) =>
                      setForm({ ...form, emergencyType: e.target.value as DisasterType })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Flood">Flood</option>
                    <option value="Cyclone">Cyclone</option>
                    <option value="Earthquake">Earthquake</option>
                    <option value="Wildfire">Wildfire</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as RequestPriority })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    People Affected
                  </label>
                  <input
                    type="number"
                    min={10}
                    required
                    value={form.peopleAffected}
                    onChange={(e) => setForm({ ...form, peopleAffected: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Food Packets</label>
                  <input
                    type="number"
                    min={0}
                    value={form.foodQty}
                    onChange={(e) => setForm({ ...form, foodQty: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Drinking Water</label>
                  <input
                    type="number"
                    min={0}
                    value={form.waterQty}
                    onChange={(e) => setForm({ ...form, waterQty: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Medical Kits</label>
                  <input
                    type="number"
                    min={0}
                    value={form.medicalQty}
                    onChange={(e) => setForm({ ...form, medicalQty: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Rescue Gear</label>
                  <input
                    type="number"
                    min={0}
                    value={form.rescueQty}
                    onChange={(e) => setForm({ ...form, rescueQty: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Field Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Access hazards, vulnerable groups, drop-zone landmarks..."
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-orange-400"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
