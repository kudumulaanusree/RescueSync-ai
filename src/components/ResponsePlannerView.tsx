import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Route, Send, ShieldCheck, Truck } from 'lucide-react';
import type {
  DisasterType,
  PlatformState,
  RequestPriority,
  RequiredSupplyItem,
  ResponsePlan,
} from '../types/rescue';
import { RescueMap } from './RescueMap';

interface ResponsePlannerViewProps {
  state: PlatformState;
  initialRequestId?: string;
  onGeneratePlan: (payload: {
    requestId?: string;
    targetLocation?: string;
    emergencyType?: DisasterType;
    priority?: RequestPriority;
    peopleAffected?: number;
    requiredSupplies?: RequiredSupplyItem[];
    useGemini?: boolean;
  }) => Promise<ResponsePlan>;
  onExecutePlan: (payload: {
    requestId?: string;
    vehicleId: string;
    targetLocation: string;
    recommendedRoute: string;
    estimatedDeliveryMinutes: number;
    waypoints: Array<[number, number]>;
    requiredSupplies: RequiredSupplyItem[];
  }) => Promise<void>;
}

export function ResponsePlannerView({
  state,
  initialRequestId,
  onGeneratePlan,
  onExecutePlan,
}: ResponsePlannerViewProps) {
  const pendingRequests = state.requests.filter((r) => r.status !== 'Completed');
  const [mode, setMode] = useState<'request' | 'custom'>('request');
  const [selectedRequestId, setSelectedRequestId] = useState(
    initialRequestId || pendingRequests[0]?.id || ''
  );
  const [useGemini, setUseGemini] = useState(false);

  const [customLocation, setCustomLocation] = useState('Patamata Riverfront Camp');
  const [customType, setCustomType] = useState<DisasterType>('Flood');
  const [customPriority, setCustomPriority] = useState<RequestPriority>('Critical');
  const [customPeople, setCustomPeople] = useState('2100');
  const [customFood, setCustomFood] = useState('1200');
  const [customWater, setCustomWater] = useState('800');
  const [customMedical, setCustomMedical] = useState('120');

  const [plan, setPlan] = useState<ResponsePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [executedBanner, setExecutedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialRequestId) {
      setMode('request');
      setSelectedRequestId(initialRequestId);
    }
  }, [initialRequestId]);

  const handleGenerate = async () => {
    setLoading(true);
    setExecutedBanner(null);
    try {
      const nextPlan =
        mode === 'request' && selectedRequestId
          ? await onGeneratePlan({ requestId: selectedRequestId, useGemini })
          : await onGeneratePlan({
              targetLocation: customLocation,
              emergencyType: customType,
              priority: customPriority,
              peopleAffected: Number(customPeople) || 1500,
              requiredSupplies: [
                { category: 'Food Packets', quantity: Number(customFood) || 500 },
                { category: 'Drinking Water', quantity: Number(customWater) || 400 },
                { category: 'Medical Kits', quantity: Number(customMedical) || 80 },
              ],
              useGemini,
            });
      setPlan(nextPlan);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!plan && (selectedRequestId || mode === 'custom')) {
      handleGenerate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExecute = async () => {
    if (!plan || !plan.assignedVehicle) return;
    setExecuting(true);
    try {
      await onExecutePlan({
        requestId: plan.requestId,
        vehicleId: plan.assignedVehicle.id,
        targetLocation: plan.targetLocation,
        recommendedRoute: plan.recommendedRoute.corridorName,
        estimatedDeliveryMinutes: plan.estimatedDeliveryMinutes,
        waypoints: plan.recommendedRoute.waypoints,
        requiredSupplies: plan.requiredResources.map((r) => ({
          category: r.category,
          quantity: r.requested,
        })),
      });
      setExecutedBanner(
        `Dispatched ${plan.assignedVehicle.callsign} to ${plan.targetLocation}. Warehouse stock updated and live route activated.`
      );
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Control Panel */}
        <div className="glass-panel rounded-xl p-5 xl:col-span-4 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Intelligent Response Planner
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Combines disaster severity, depot stock, fleet proximity, and road safety
            </p>
          </div>

          <div className="flex rounded-lg border border-slate-800 bg-[#081226] p-1">
            <button
              type="button"
              onClick={() => setMode('request')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'request' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Existing Request
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'custom' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Custom Scenario
            </button>
          </div>

          {mode === 'request' ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Select Relief Request
              </label>
              <select
                value={selectedRequestId}
                onChange={(e) => setSelectedRequestId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {pendingRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.locationName} ({r.priority}, {r.status})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Target Location
                </label>
                <input
                  type="text"
                  value={customLocation}
                  onChange={(e) => setCustomLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Type</label>
                  <select
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value as DisasterType)}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 text-xs text-slate-100"
                  >
                    <option value="Flood">Flood</option>
                    <option value="Cyclone">Cyclone</option>
                    <option value="Earthquake">Earthquake</option>
                    <option value="Wildfire">Wildfire</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Priority</label>
                  <select
                    value={customPriority}
                    onChange={(e) => setCustomPriority(e.target.value as RequestPriority)}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 text-xs text-slate-100"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    People Affected
                  </label>
                  <input
                    type="number"
                    value={customPeople}
                    onChange={(e) => setCustomPeople(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Food Packets
                  </label>
                  <input
                    type="number"
                    value={customFood}
                    onChange={(e) => setCustomFood(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Water Cans
                  </label>
                  <input
                    type="number"
                    value={customWater}
                    onChange={(e) => setCustomWater(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Medical Kits
                  </label>
                  <input
                    type="number"
                    value={customMedical}
                    onChange={(e) => setCustomMedical(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {state.geminiAvailable && (
            <label className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#081226]/70 px-3 py-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useGemini}
                onChange={(e) => setUseGemini(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-cyan-500"
              />
              <span>Enhance coordinator narrative with Gemini AI</span>
            </label>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
          >
            <Cpu className="h-4 w-4" />
            {loading ? 'Synthesizing Multi-Agent Plan...' : 'Generate Response Plan'}
          </button>
        </div>

        {/* Right Plan Output */}
        <div className="space-y-5 xl:col-span-8">
          {executedBanner && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{executedBanner}</span>
            </div>
          )}

          {plan && (
            <>
              <div className="glass-panel rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
                  <div>
                    <div className="text-xs text-slate-400">
                      <span className="font-mono text-cyan-400">{plan.id}</span>
                      {' · '}
                      <span>{plan.reasoningMode}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-slate-50">
                      Response Plan: {plan.targetLocation}
                    </h3>
                  </div>

                  {plan.assignedVehicle && (
                    <button
                      type="button"
                      onClick={handleExecute}
                      disabled={executing}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-400 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {executing ? 'Dispatching...' : 'Execute Dispatch Plan'}
                    </button>
                  )}
                </div>

                {/* 4 Key Outputs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-slate-800 bg-[#081226]/70 p-3.5">
                    <div className="text-[11px] text-slate-400">Recommended Priority</div>
                    <div className="mt-1 font-display text-base font-semibold text-red-400">
                      {plan.recommendedPriority}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                      Score {plan.priorityScore}/100
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#081226]/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Vehicle Assignment</span>
                      <Truck className="h-3.5 w-3.5 text-cyan-400" />
                    </div>
                    <div className="mt-1 font-mono text-base font-semibold text-slate-100">
                      {plan.assignedVehicle ? plan.assignedVehicle.callsign : 'None Ready'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {plan.assignedVehicle
                        ? `${plan.assignedVehicle.type} · ${plan.assignedVehicle.distanceKm} km`
                        : 'All fleet units active'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#081226]/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Recommended Route</span>
                      <Route className="h-3.5 w-3.5 text-cyan-400" />
                    </div>
                    <div className="mt-1 text-xs font-semibold text-cyan-300">
                      {plan.recommendedRoute.corridorName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Status: {plan.recommendedRoute.safetyStatus} · {plan.recommendedRoute.distanceKm} km
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#081226]/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Estimated Delivery</span>
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    </div>
                    <div className="mt-1 font-mono text-base font-semibold tabular-nums text-emerald-400">
                      {plan.estimatedDeliveryMinutes} min
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Avoids {plan.recommendedRoute.avoidedBlockedRoads.length} blocked road(s)
                    </div>
                  </div>
                </div>

                {/* Explanation */}
                <div className="rounded-lg border border-cyan-500/20 bg-cyan-950/20 p-4">
                  <div className="text-xs font-semibold text-cyan-300">
                    Unified Decision Explanation ({plan.reasoningMode})
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                    {plan.explanation}
                  </p>
                </div>

                {/* Resource Verification Table */}
                <div>
                  <h4 className="mb-2 text-xs font-semibold text-slate-300">
                    Required Resource Allocation Check
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="pb-2 font-medium">Category</th>
                          <th className="pb-2 font-medium">Source Depot</th>
                          <th className="pb-2 text-right font-medium">Requested</th>
                          <th className="pb-2 text-right font-medium">Available</th>
                          <th className="pb-2 text-right font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {plan.requiredResources.map((res) => (
                          <tr key={res.category}>
                            <td className="py-2 font-medium text-slate-100">{res.category}</td>
                            <td className="py-2 text-slate-300">{res.warehouseName}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-slate-200">
                              {res.requested.toLocaleString()}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-slate-200">
                              {res.available.toLocaleString()}
                            </td>
                            <td
                              className={`py-2 text-right font-medium ${
                                res.status === 'Fulfilled'
                                  ? 'text-emerald-400'
                                  : res.status === 'Partial Shortage'
                                  ? 'text-orange-400'
                                  : 'text-red-400'
                              }`}
                            >
                              {res.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Agent Breakdown */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 md:grid-cols-2">
                  {plan.agentBreakdown.slice(0, 4).map((item) => (
                    <div
                      key={item.agentId}
                      className="rounded-lg border border-slate-800/80 bg-[#081226]/60 p-3"
                    >
                      <div className="text-[11px] font-semibold text-cyan-400">
                        {item.agentName}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {item.assessment}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Planned Route Preview Map */}
              <div className="glass-panel rounded-xl p-5">
                <h4 className="mb-3 font-display text-sm font-semibold text-slate-100">
                  Planned Safe Corridor Overlay
                </h4>
                <RescueMap
                  disasters={state.disasters}
                  roadCorridors={state.roadCorridors}
                  vehicles={state.vehicles}
                  supplies={state.supplies}
                  highlightRoute={plan.recommendedRoute.waypoints}
                  heightClass="h-[290px]"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
