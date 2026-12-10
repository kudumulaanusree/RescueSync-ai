import { useMemo, useState } from 'react';
import { CloudRain, Flame, MapPin, Plus, Search, Waves, Wind, X } from 'lucide-react';
import type {
  Disaster,
  DisasterStatus,
  DisasterType,
  PlatformState,
  SeverityLevel,
} from '../types/rescue';
import { RescueMap } from './RescueMap';

interface DisasterMonitoringViewProps {
  state: PlatformState;
  onCreateDisaster: (payload: Partial<Disaster>) => Promise<void>;
  onUpdateStatus: (id: string, status: DisasterStatus) => Promise<void>;
}

const DISASTER_TYPES: Array<'All' | DisasterType> = [
  'All',
  'Flood',
  'Cyclone',
  'Earthquake',
  'Wildfire',
];

const SEVERITY_STYLES: Record<SeverityLevel, string> = {
  Critical: 'text-red-400',
  High: 'text-orange-400',
  Moderate: 'text-amber-300',
  Low: 'text-cyan-300',
};

export function DisasterMonitoringView({
  state,
  onCreateDisaster,
  onUpdateStatus,
}: DisasterMonitoringViewProps) {
  const [typeFilter, setTypeFilter] = useState<'All' | DisasterType>('All');
  const [search, setSearch] = useState('');
  const [focusCoords, setFocusCoords] = useState<[number, number] | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    type: 'Flood' as DisasterType,
    severity: 'High' as SeverityLevel,
    affectedAreas: '',
    affectedPopulation: '2400',
    lat: '16.58',
    lng: '80.78',
    description: '',
  });

  const filteredDisasters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.disasters.filter((d) => {
      if (typeFilter !== 'All' && d.type !== typeFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.type.toLowerCase().includes(q) ||
        d.affectedAreas.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [state.disasters, typeFilter, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSubmitting(true);
    try {
      await onCreateDisaster({
        name: form.name,
        type: form.type,
        severity: form.severity,
        affectedAreas: form.affectedAreas
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        affectedPopulation: Number(form.affectedPopulation) || 1500,
        lat: Number(form.lat) || 16.58,
        lng: Number(form.lng) || 80.78,
        description: form.description,
      });
      setShowModal(false);
      setForm({
        name: '',
        type: 'Flood',
        severity: 'High',
        affectedAreas: '',
        affectedPopulation: '2400',
        lat: '16.58',
        lng: '80.78',
        description: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Actions Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          {DISASTER_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                typeFilter === t
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t}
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
              placeholder="Search disaster or area..."
              className="w-56 rounded-lg border border-slate-700/80 bg-[#081226] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-400 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Register Disaster
          </button>
        </div>
      </div>

      {/* Interactive Hazard Map */}
      <div className="glass-panel rounded-xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Live Disaster & Road Closure Map
            </h2>
            <p className="text-xs text-slate-400">
              Click any disaster card below to center the map on that hazard zone
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            Showing {filteredDisasters.length} hazard(s)
          </span>
        </div>

        <RescueMap
          disasters={filteredDisasters}
          roadCorridors={state.roadCorridors}
          supplies={state.supplies}
          vehicles={state.vehicles}
          focusCoords={focusCoords}
          heightClass="h-[380px]"
        />
      </div>

      {/* Disaster Registry Grid */}
      {filteredDisasters.length === 0 ? (
        <div className="glass-panel rounded-xl p-10 text-center">
          <p className="text-sm text-slate-300">No disasters match the current filter.</p>
          <button
            type="button"
            onClick={() => {
              setTypeFilter('All');
              setSearch('');
            }}
            className="mt-3 rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-cyan-300 hover:bg-slate-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredDisasters.map((dis) => (
            <div
              key={dis.id}
              className="glass-panel flex flex-col justify-between rounded-xl p-5 transition-colors hover:border-slate-600/60"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-400">
                      <span className={SEVERITY_STYLES[dis.severity]}>{dis.severity} Severity</span>
                      {' · '}
                      <span>{dis.type}</span>
                      {' · '}
                      <span className="font-mono">{dis.id}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-semibold text-slate-50">
                      {dis.name}
                    </h3>
                  </div>

                  <select
                    aria-label={`Status for ${dis.name}`}
                    value={dis.status}
                    onChange={(e) => onUpdateStatus(dis.id, e.target.value as DisasterStatus)}
                    className="rounded-lg border border-slate-700 bg-[#081226] px-2.5 py-1 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Monitoring">Monitoring</option>
                    <option value="Contained">Contained</option>
                  </select>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {dis.description}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3 text-xs">
                  <div>
                    <span className="text-slate-400">Affected Areas</span>
                    <div className="mt-0.5 font-medium text-slate-200">
                      {dis.affectedAreas.join(', ')}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Population Impacted</span>
                    <div className="mt-0.5 font-mono font-semibold tabular-nums text-orange-300">
                      {dis.affectedPopulation.toLocaleString()} residents
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-cyan-400" />
                    <span className="font-mono tabular-nums">{dis.weatherConditions.windKmh} km/h</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CloudRain className="h-3.5 w-3.5 text-cyan-400" />
                    <span className="font-mono tabular-nums">{dis.weatherConditions.precipitationMm} mm</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {dis.type === 'Wildfire' ? (
                      <Flame className="h-3.5 w-3.5 text-orange-400" />
                    ) : (
                      <Waves className="h-3.5 w-3.5 text-cyan-400" />
                    )}
                    <span>{dis.weatherConditions.summary}</span>
                  </span>
                </div>

                {dis.blockedRoads.length > 0 && (
                  <div className="mt-3 rounded-lg bg-red-950/30 px-3 py-2 text-xs text-red-300">
                    Blocked Roads: {dis.blockedRoads.join(', ')}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {dis.lat.toFixed(4)}, {dis.lng.toFixed(4)} · Radius {dis.radiusKm} km
                </span>
                <button
                  type="button"
                  onClick={() => setFocusCoords([dis.lat, dis.lng])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Locate on Map
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Register Disaster Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="glass-panel-elevated w-full max-w-lg rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-50">
                Register New Disaster Event
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Disaster Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Krishna Estuary Tidal Overflow"
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Disaster Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as DisasterType })}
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
                    Severity Level
                  </label>
                  <select
                    value={form.severity}
                    onChange={(e) => setForm({ ...form, severity: e.target.value as SeverityLevel })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Affected Areas (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.affectedAreas}
                    onChange={(e) => setForm({ ...form, affectedAreas: e.target.value })}
                    placeholder="Avanigadda, Repalle"
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Population Affected
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={form.affectedPopulation}
                    onChange={(e) => setForm({ ...form, affectedPopulation: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={form.lat}
                    onChange={(e) => setForm({ ...form, lat: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={form.lng}
                    onChange={(e) => setForm({ ...form, lng: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Situation Summary
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Sensor observations and immediate hazards..."
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-orange-400 disabled:opacity-60"
                >
                  {submitting ? 'Registering...' : 'Register Hazard'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
