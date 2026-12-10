import { GoogleGenAI } from '@google/genai';
import type {
  AgentState,
  Disaster,
  DisasterType,
  EmergencyRequest,
  PlatformState,
  RequestPriority,
  RequiredSupplyItem,
  ResponsePlan,
  ResponsePlanResourceCheck,
  RoadCorridor,
  Vehicle,
} from '../src/types/rescue.ts';
import { computeStockStatus, dataStore } from './dataStore.ts';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function priorityScoreFromInputs(
  priority: RequestPriority,
  peopleAffected: number,
  relatedDisaster?: Disaster
): number {
  const baseMap: Record<RequestPriority, number> = {
    Critical: 70,
    High: 52,
    Medium: 34,
    Low: 18,
  };
  let score = baseMap[priority];
  score += Math.min(20, Math.round(peopleAffected / 250));
  if (relatedDisaster) {
    if (relatedDisaster.severity === 'Critical') score += 10;
    else if (relatedDisaster.severity === 'High') score += 6;
  }
  return Math.min(100, score);
}

function recommendPriorityFromScore(score: number): RequestPriority {
  if (score >= 80) return 'Critical';
  if (score >= 58) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

function selectBestVehicle(
  vehicles: Vehicle[],
  targetLat: number,
  targetLng: number,
  emergencyType: DisasterType
): {
  vehicle: Vehicle;
  distanceKm: number;
} | null {
  const available = vehicles.filter((v) => v.status === 'Available');
  if (available.length === 0) return null;

  const scored = available.map((v) => {
    const dist = haversineKm(v.lat, v.lng, targetLat, targetLng);
    let terrainBonus = 0;
    if (emergencyType === 'Flood' && v.type === 'Amphibious Truck') terrainBonus = -25;
    if (emergencyType === 'Cyclone' && (v.type === 'Amphibious Truck' || v.type === 'Rescue Helicopter'))
      terrainBonus = -20;
    if (emergencyType === 'Wildfire' && v.type === 'All-Terrain Cargo') terrainBonus = -15;
    if (v.type === 'Rescue Helicopter') terrainBonus -= 8;
    return { vehicle: v, distanceKm: dist, rankScore: dist + terrainBonus };
  });

  scored.sort((a, b) => a.rankScore - b.rankScore);
  return { vehicle: scored[0].vehicle, distanceKm: scored[0].distanceKm };
}

function selectSafeRoute(
  roadCorridors: RoadCorridor[],
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  vehicleType?: string
): {
  corridorName: string;
  safetyStatus: 'Safe' | 'Caution';
  avoidedBlockedRoads: string[];
  distanceKm: number;
  waypoints: Array<[number, number]>;
} {
  const blocked = roadCorridors.filter((r) => r.status === 'Blocked').map((r) => r.name);
  const safeCorridors = roadCorridors.filter((r) => r.status === 'Safe');
  const cautionCorridors = roadCorridors.filter((r) => r.status === 'Caution');

  const directDist = haversineKm(startLat, startLng, endLat, endLng);
  const chosenCorridor =
    safeCorridors[0] ?? cautionCorridors[0] ?? {
      name: 'Elevated Regional Bypass Corridor',
      status: 'Safe' as const,
    };

  const midLat = (startLat + endLat) / 2 + 0.035;
  const midLng = (startLng + endLng) / 2 - 0.025;

  const safetyStatus: 'Safe' | 'Caution' =
    chosenCorridor.status === 'Caution' ? 'Caution' : 'Safe';

  const corridorName =
    vehicleType === 'Rescue Helicopter'
      ? 'Direct Low-Altitude Airlift Vector'
      : `${chosenCorridor.name} -> Elevated Access Spur`;

  return {
    corridorName,
    safetyStatus,
    avoidedBlockedRoads: blocked,
    distanceKm: Math.max(8, Math.round(directDist * 1.18 * 10) / 10),
    waypoints: [
      [startLat, startLng],
      [Math.round(midLat * 10000) / 10000, Math.round(midLng * 10000) / 10000],
      [endLat, endLng],
    ],
  };
}

export async function generateIntelligentResponsePlan(params: {
  requestId?: string;
  targetLocation?: string;
  lat?: number;
  lng?: number;
  emergencyType?: DisasterType;
  priority?: RequestPriority;
  peopleAffected?: number;
  requiredSupplies?: RequiredSupplyItem[];
  useGemini?: boolean;
}): Promise<ResponsePlan> {
  const state = dataStore.getState();

  let targetRequest: EmergencyRequest | undefined;
  if (params.requestId) {
    targetRequest = state.requests.find((r) => r.id === params.requestId);
  }

  const targetLocation =
    targetRequest?.locationName ?? params.targetLocation ?? 'Patamata & Penamaluru Flood Sector';
  const lat = targetRequest?.lat ?? params.lat ?? 16.4971;
  const lng = targetRequest?.lng ?? params.lng ?? 80.6685;
  const emergencyType: DisasterType =
    targetRequest?.emergencyType ?? params.emergencyType ?? 'Flood';
  const peopleAffected = targetRequest?.peopleAffected ?? params.peopleAffected ?? 1800;
  const basePriority: RequestPriority = targetRequest?.priority ?? params.priority ?? 'High';
  const requiredSupplies: RequiredSupplyItem[] =
    targetRequest?.requiredSupplies ??
    params.requiredSupplies ?? [
      { category: 'Food Packets', quantity: 1000 },
      { category: 'Drinking Water', quantity: 600 },
      { category: 'Medical Kits', quantity: 120 },
    ];

  // 1. Disaster Intelligence Agent evaluation
  const relatedDisaster = state.disasters.find(
    (d) =>
      d.id === targetRequest?.disasterId ||
      (d.status === 'Active' && haversineKm(d.lat, d.lng, lat, lng) < 60)
  );
  const priorityScore = priorityScoreFromInputs(basePriority, peopleAffected, relatedDisaster);
  const recommendedPriority = recommendPriorityFromScore(priorityScore);

  // 2. Supply Management Agent evaluation
  const requiredResources: ResponsePlanResourceCheck[] = requiredSupplies.map((req) => {
    const candidates = state.supplies
      .filter((s) => s.category === req.category)
      .sort((a, b) => b.quantity - a.quantity);
    const best = candidates[0];
    if (!best) {
      return {
        category: req.category,
        requested: req.quantity,
        available: 0,
        warehouseName: 'No Depot Stock',
        warehouseId: 'NONE',
        shortage: req.quantity,
        status: 'Critical Shortage',
      };
    }
    const shortage = Math.max(0, req.quantity - best.quantity);
    const status =
      shortage === 0
        ? 'Fulfilled'
        : best.quantity >= req.quantity * 0.5
        ? 'Partial Shortage'
        : 'Critical Shortage';
    return {
      category: req.category,
      requested: req.quantity,
      available: best.quantity,
      warehouseName: best.warehouseName,
      warehouseId: best.warehouseId,
      shortage,
      status,
    };
  });

  // 3. Fleet Coordination Agent evaluation
  const vehicleMatch = selectBestVehicle(state.vehicles, lat, lng, emergencyType);

  // 4. Route Optimisation Agent evaluation
  const originLat = vehicleMatch?.vehicle.lat ?? 16.5193;
  const originLng = vehicleMatch?.vehicle.lng ?? 80.6305;
  const routeRec = selectSafeRoute(
    state.roadCorridors,
    originLat,
    originLng,
    lat,
    lng,
    vehicleMatch?.vehicle.type
  );

  const speedKmh =
    vehicleMatch?.vehicle.type === 'Rescue Helicopter'
      ? 165
      : vehicleMatch?.vehicle.type === 'Amphibious Truck'
      ? 42
      : 54;
  const estimatedDeliveryMinutes = Math.max(
    14,
    Math.round((routeRec.distanceKm / speedKmh) * 60 + 8)
  );

  const disasterAssessment = relatedDisaster
    ? `Matched active ${relatedDisaster.type} (${relatedDisaster.name}, severity ${relatedDisaster.severity}) affecting ${peopleAffected.toLocaleString()} people in ${targetLocation}. Priority score ${priorityScore}/100 (${recommendedPriority}).`
    : `Evaluated standalone ${emergencyType} incident at ${targetLocation} affecting ${peopleAffected.toLocaleString()} residents. Computed priority score ${priorityScore}/100 (${recommendedPriority}).`;

  const shortages = requiredResources.filter((r) => r.shortage > 0);
  const supplyAssessment =
    shortages.length === 0
      ? `All ${requiredResources.length} requested supply categories verified in regional depots with zero immediate shortages.`
      : `Detected ${shortages.length} partial/critical stock gap(s): ${shortages
          .map((s) => `${s.category} (-${s.shortage})`)
          .join(', ')}.`;

  const routeAssessment = `Selected ${routeRec.corridorName} (${routeRec.distanceKm} km, status: ${routeRec.safetyStatus}), bypassing ${routeRec.avoidedBlockedRoads.length} blocked road(s)${
    routeRec.avoidedBlockedRoads.length > 0
      ? ` (${routeRec.avoidedBlockedRoads.join(', ')})`
      : ''
  }.`;

  const fleetAssessment = vehicleMatch
    ? `Matched ${vehicleMatch.vehicle.callsign} (${vehicleMatch.vehicle.type}, ${vehicleMatch.distanceKm} km from target) stationed at ${vehicleMatch.vehicle.currentLocationName}.`
    : `All fleet units are currently deployed on active missions; queued for next returning carrier.`;

  let explanation = `Rule-based multi-agent synthesis for ${targetLocation}: ${recommendedPriority} dispatch priority assigned based on ${peopleAffected.toLocaleString()} affected people and ${emergencyType.toLowerCase()} hazard severity. ${
    vehicleMatch
      ? `${vehicleMatch.vehicle.callsign} (${vehicleMatch.vehicle.type}) is recommended to haul supplies via ${routeRec.corridorName}, avoiding blocked corridors (${
          routeRec.avoidedBlockedRoads.join(', ') || 'none'
        }) with an estimated arrival of ${estimatedDeliveryMinutes} minutes.`
      : 'Awaiting next available vehicle release to execute convoy dispatch.'
  }`;
  let reasoningMode: ResponsePlan['reasoningMode'] = 'Rule-Based Simulation';

  if (params.useGemini && process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      const prompt = [
        'You are the Emergency Coordination Agent for RescueSync AI.',
        'Summarize an actionable, concise 2-3 sentence operational dispatch explanation based strictly on these verified telemetry facts:',
        `- Target: ${targetLocation} (${emergencyType}, ${peopleAffected} affected, Priority: ${recommendedPriority})`,
        `- Supply Check: ${supplyAssessment}`,
        `- Fleet Match: ${fleetAssessment}`,
        `- Route Check: ${routeAssessment}`,
        `- Estimated Delivery Time: ${estimatedDeliveryMinutes} minutes.`,
        'Do not invent numbers or locations not listed above.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });
      if (response.text && response.text.trim().length > 20) {
        explanation = response.text.trim();
        reasoningMode = 'Gemini-Assisted + Rules';
      }
    } catch (err) {
      console.warn('Gemini synthesis unavailable, falling back to deterministic explanation:', err);
    }
  }

  return {
    id: `PLAN-${Date.now().toString(36).toUpperCase()}`,
    requestId: targetRequest?.id,
    targetLocation,
    emergencyType,
    peopleAffected,
    recommendedPriority,
    priorityScore,
    requiredResources,
    assignedVehicle: vehicleMatch
      ? {
          id: vehicleMatch.vehicle.id,
          callsign: vehicleMatch.vehicle.callsign,
          type: vehicleMatch.vehicle.type,
          distanceKm: vehicleMatch.distanceKm,
          currentLocationName: vehicleMatch.vehicle.currentLocationName,
        }
      : null,
    recommendedRoute: routeRec,
    estimatedDeliveryMinutes,
    explanation,
    agentBreakdown: [
      {
        agentId: 'disaster-intel',
        agentName: 'Disaster Intelligence Agent',
        assessment: disasterAssessment,
      },
      {
        agentId: 'supply-mgmt',
        agentName: 'Supply Management Agent',
        assessment: supplyAssessment,
      },
      {
        agentId: 'route-opt',
        agentName: 'Route Optimisation Agent',
        assessment: routeAssessment,
      },
      {
        agentId: 'fleet-coord',
        agentName: 'Fleet Coordination Agent',
        assessment: fleetAssessment,
      },
      {
        agentId: 'emergency-coord',
        agentName: 'Emergency Coordination Agent',
        assessment: explanation,
      },
    ],
    reasoningMode,
    generatedAt: new Date().toISOString(),
  };
}

export function runSwarmCoordinationCycle(): PlatformState {
  const nowIso = new Date().toISOString();
  return dataStore.saveState((state) => {
    const activeDisasters = state.disasters.filter((d) => d.status === 'Active');
    const exposedPop = activeDisasters.reduce((sum, d) => sum + d.affectedPopulation, 0);
    const lowOrCriticalSupplies = state.supplies.filter((s) => s.status !== 'Adequate');
    const blockedRoads = state.roadCorridors.filter((r) => r.status === 'Blocked');
    const safeRoads = state.roadCorridors.filter((r) => r.status === 'Safe');
    const availableVehicles = state.vehicles.filter((v) => v.status === 'Available');
    const activeVehicles = state.vehicles.filter(
      (v) => v.status === 'En Route' || v.status === 'Delivering'
    );
    const pendingRequests = state.requests.filter((r) => r.status === 'Pending');

    const topDisaster =
      [...activeDisasters].sort((a, b) => b.affectedPopulation - a.affectedPopulation)[0] ??
      state.disasters[0];
    const topPending =
      [...pendingRequests].sort((a, b) => b.peopleAffected - a.peopleAffected)[0] ?? null;

    const updatedAgents: AgentState[] = state.agents.map((agent) => {
      switch (agent.id) {
        case 'disaster-intel':
          return {
            ...agent,
            status: 'Active',
            lastRunAt: nowIso,
            latestActivity: `Audited ${activeDisasters.length} active hazards (${exposedPop.toLocaleString()} exposed residents).`,
            latestDecision: topDisaster
              ? `Prioritized ${topDisaster.name} (${topDisaster.severity}) across ${topDisaster.affectedAreas.join(', ')}.`
              : 'All regional hazard telemetry nominal.',
            metrics: [
              { label: 'Active Hazards', value: String(activeDisasters.length) },
              { label: 'Residents Exposed', value: `${(exposedPop / 1000).toFixed(1)}k` },
            ],
          };
        case 'supply-mgmt':
          return {
            ...agent,
            status: 'Active',
            lastRunAt: nowIso,
            latestActivity: `Scanned ${state.supplies.length} depot inventory lines across 4 regional hubs.`,
            latestDecision:
              lowOrCriticalSupplies.length > 0
                ? `Flagged ${lowOrCriticalSupplies.length} shortage alert(s): ${lowOrCriticalSupplies
                    .slice(0, 2)
                    .map((s) => s.name)
                    .join(', ')}.`
                : 'All emergency stockpiles are above minimum safety thresholds.',
            metrics: [
              { label: 'Low/Critical SKUs', value: String(lowOrCriticalSupplies.length) },
              {
                label: 'Allocated Units',
                value: state.supplies
                  .reduce((acc, s) => acc + s.allocatedQuantity, 0)
                  .toLocaleString(),
              },
            ],
          };
        case 'route-opt':
          return {
            ...agent,
            status: 'Active',
            lastRunAt: nowIso,
            latestActivity: `Evaluated ${state.roadCorridors.length} highway & coastal corridors.`,
            latestDecision:
              blockedRoads.length > 0
                ? `Blocked routing on ${blockedRoads.map((r) => r.name).join('; ')}. Primary safe corridor: ${
                    safeRoads[0]?.name ?? 'Regional Bypass'
                  }.`
                : 'All primary relief corridors clear for convoy transit.',
            metrics: [
              { label: 'Blocked Corridors', value: String(blockedRoads.length) },
              { label: 'Safe Corridors', value: String(safeRoads.length) },
            ],
          };
        case 'fleet-coord':
          return {
            ...agent,
            status: 'Coordinating',
            lastRunAt: nowIso,
            latestActivity: `Tracking ${activeVehicles.length} active mission(s) and ${availableVehicles.length} ready unit(s).`,
            latestDecision:
              availableVehicles.length > 0
                ? `Staged ${availableVehicles[0].callsign} (${availableVehicles[0].type}) at ${availableVehicles[0].currentLocationName} for immediate dispatch.`
                : 'All units currently committed; monitoring return legs.',
            metrics: [
              { label: 'Units Available', value: String(availableVehicles.length) },
              { label: 'Active Missions', value: String(activeVehicles.length) },
            ],
          };
        case 'emergency-coord':
          return {
            ...agent,
            status: 'Coordinating',
            lastRunAt: nowIso,
            latestActivity: `Synchronized 4 specialist agent reports across ${pendingRequests.length} pending request(s).`,
            latestDecision: topPending
              ? `Queued ${topPending.id} (${topPending.locationName}, ${topPending.peopleAffected.toLocaleString()} affected) for top-priority dispatch.`
              : 'All pending emergency relief requests currently have assigned vehicles.',
            metrics: [
              { label: 'Pending Queue', value: String(pendingRequests.length) },
              {
                label: 'Assigned/Done',
                value: String(state.requests.filter((r) => r.status !== 'Pending').length),
              },
            ],
          };
      }
    });

    const newLog = {
      id: `ACT-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      source: 'Emergency Coordination Agent',
      category: 'Coordination' as const,
      message: `Swarm coordination cycle completed: ${activeDisasters.length} active disasters, ${lowOrCriticalSupplies.length} supply alerts, ${pendingRequests.length} pending requests evaluated.`,
      severity: 'info' as const,
    };

    return {
      ...state,
      agents: updatedAgents,
      activityFeed: [newLog, ...state.activityFeed].slice(0, 60),
    };
  });
}

export function executeDispatchPlan(params: {
  requestId?: string;
  vehicleId: string;
  targetLocation: string;
  lat?: number;
  lng?: number;
  recommendedRoute: string;
  estimatedDeliveryMinutes: number;
  waypoints: Array<[number, number]>;
  requiredSupplies: RequiredSupplyItem[];
}): PlatformState {
  const nowIso = new Date().toISOString();

  return dataStore.saveState((state) => {
    const vehicle = state.vehicles.find((v) => v.id === params.vehicleId);
    if (!vehicle) {
      throw new Error('Selected vehicle not found');
    }

    let reqId = params.requestId;
    let targetLat = params.lat ?? 16.4971;
    let targetLng = params.lng ?? 80.6685;

    const updatedRequests = [...state.requests];
    if (reqId) {
      const idx = updatedRequests.findIndex((r) => r.id === reqId);
      if (idx >= 0) {
        targetLat = updatedRequests[idx].lat;
        targetLng = updatedRequests[idx].lng;
        updatedRequests[idx] = {
          ...updatedRequests[idx],
          status: 'Assigned',
          assignedVehicleId: vehicle.id,
          recommendedRoute: params.recommendedRoute,
          estimatedDeliveryMinutes: params.estimatedDeliveryMinutes,
        };
      }
    } else {
      reqId = `REQ-${Math.floor(300 + Math.random() * 699)}`;
      updatedRequests.unshift({
        id: reqId,
        locationName: params.targetLocation,
        lat: targetLat,
        lng: targetLng,
        emergencyType: 'Flood',
        requiredSupplies: params.requiredSupplies,
        priority: 'High',
        peopleAffected: 1500,
        status: 'Assigned',
        assignedVehicleId: vehicle.id,
        recommendedRoute: params.recommendedRoute,
        estimatedDeliveryMinutes: params.estimatedDeliveryMinutes,
        createdAt: nowIso,
        notes: 'Dispatched directly from Intelligent Response Planner.',
      });
    }

    // Allocate supplies from matching category depots
    const updatedSupplies = state.supplies.map((s) => ({ ...s }));
    const cargoParts: string[] = [];

    for (const reqItem of params.requiredSupplies) {
      let remainingToAllocate = reqItem.quantity;
      const matching = updatedSupplies
        .filter((s) => s.category === reqItem.category && s.quantity > 0)
        .sort((a, b) => b.quantity - a.quantity);

      for (const depotItem of matching) {
        if (remainingToAllocate <= 0) break;
        const take = Math.min(depotItem.quantity, remainingToAllocate);
        depotItem.quantity -= take;
        depotItem.allocatedQuantity += take;
        depotItem.status = computeStockStatus(depotItem);
        depotItem.lastUpdated = nowIso;
        remainingToAllocate -= take;
      }
      cargoParts.push(`${reqItem.quantity.toLocaleString()} ${reqItem.category}`);
    }

    const updatedVehicles = state.vehicles.map((v) =>
      v.id === vehicle.id
        ? {
            ...v,
            status: 'En Route' as const,
            assignedRequestId: reqId,
            assignedDestination: params.targetLocation,
            destinationLat: targetLat,
            destinationLng: targetLng,
            deliveryProgress: 12,
            cargoSummary: cargoParts.join(' · '),
            etaMinutes: params.estimatedDeliveryMinutes,
            routeWaypoints: params.waypoints,
          }
        : v
    );

    const newLog = {
      id: `ACT-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      source: 'Emergency Coordination Agent',
      category: 'Fleet' as const,
      message: `Dispatched ${vehicle.callsign} (${vehicle.type}) to ${params.targetLocation} for ${reqId} via ${params.recommendedRoute}.`,
      severity: 'success' as const,
    };

    return {
      ...state,
      requests: updatedRequests,
      supplies: updatedSupplies,
      vehicles: updatedVehicles,
      activityFeed: [newLog, ...state.activityFeed].slice(0, 60),
    };
  });
}

export function advanceDeliveryProgress(): PlatformState {
  const nowIso = new Date().toISOString();
  return dataStore.saveState((state) => {
    const newLogs: PlatformState['activityFeed'] = [];
    const completedReqIds = new Set<string>();

    const updatedVehicles = state.vehicles.map((v) => {
      if (v.status === 'En Route' || v.status === 'Delivering') {
        const nextProgress = Math.min(100, v.deliveryProgress + 28);
        if (nextProgress >= 100) {
          if (v.assignedRequestId) {
            completedReqIds.add(v.assignedRequestId);
          }
          newLogs.push({
            id: `ACT-${Date.now().toString(36)}-${v.id}`,
            timestamp: nowIso,
            source: 'Fleet Coordination Agent',
            category: 'Fleet',
            message: `${v.callsign} completed 100% delivery at ${v.assignedDestination ?? 'target sector'} (${v.assignedRequestId ?? 'Mission'}).`,
            severity: 'success',
          });
          return {
            ...v,
            status: 'Returning' as const,
            deliveryProgress: 100,
            etaMinutes: 0,
            lat: v.destinationLat ?? v.lat,
            lng: v.destinationLng ?? v.lng,
            currentLocationName: v.assignedDestination ?? v.currentLocationName,
          };
        }

        // Interpolate position along route if destination exists
        const nextLat =
          v.destinationLat !== undefined
            ? v.lat + (v.destinationLat - v.lat) * 0.35
            : v.lat;
        const nextLng =
          v.destinationLng !== undefined
            ? v.lng + (v.destinationLng - v.lng) * 0.35
            : v.lng;

        return {
          ...v,
          status: nextProgress >= 75 ? ('Delivering' as const) : ('En Route' as const),
          deliveryProgress: nextProgress,
          etaMinutes: Math.max(4, Math.round((v.etaMinutes ?? 30) * 0.65)),
          lat: Math.round(nextLat * 10000) / 10000,
          lng: Math.round(nextLng * 10000) / 10000,
        };
      }
      return v;
    });

    const updatedRequests = state.requests.map((r) =>
      completedReqIds.has(r.id)
        ? { ...r, status: 'Completed' as const, estimatedDeliveryMinutes: 0 }
        : r
    );

    return {
      ...state,
      vehicles: updatedVehicles,
      requests: updatedRequests,
      activityFeed: [...newLogs, ...state.activityFeed].slice(0, 60),
    };
  });
}

export function triggerHackathonFloodDemo(): {
  state: PlatformState;
  summary: {
    disasterId: string;
    requestId: string;
    vehicleCallsign: string;
    routeName: string;
    steps: string[];
  };
} {
  // Start from a clean baseline before triggering the demo if already run, or layer cleanly
  const base = dataStore.resetDemoState();
  const nowIso = new Date().toISOString();

  const disasterId = 'DIS-DEMO-FLOOD';
  const requestId = 'REQ-DEMO-901';

  const floodDisaster: Disaster = {
    id: disasterId,
    name: 'Krishna River Basin Flash Flood',
    type: 'Flood',
    severity: 'Critical',
    status: 'Active',
    lat: 16.475,
    lng: 80.725,
    radiusKm: 22,
    affectedAreas: ['Patamata', 'Penamaluru', 'Kankipadu', 'Vuyyuru'],
    affectedPopulation: 4200,
    weatherConditions: {
      temperatureC: 24,
      windKmh: 58,
      precipitationMm: 192,
      visibilityKm: 1.4,
      summary: 'Extreme monsoon cloudburst; Krishna river level +2.4m above danger mark',
    },
    blockedRoads: ['NH-65 Lowland Causeway (Kankipadu–Vuyyuru)'],
    detectedAt: nowIso,
    description:
      'Sudden upstream spillway release combined with 192mm cloudburst flooded eastern urban and delta wards.',
  };

  const floodedRoad: RoadCorridor = {
    id: 'RD-DEMO-BLOCKED',
    name: 'NH-65 Lowland Causeway (Kankipadu–Vuyyuru)',
    status: 'Blocked',
    reason: '1.8m floodwater submergence across eastern approach bridge',
    distanceKm: 26,
    estimatedMinutes: 0,
    coordinates: [
      [16.5062, 80.648],
      [16.465, 80.725],
      [16.418, 80.825],
    ],
  };

  const safeDetour: RoadCorridor = {
    id: 'RD-DEMO-SAFE',
    name: 'Inner Ring Elevated Flood Bypass',
    status: 'Safe',
    reason: 'Elevated embankment clear of flood crest; verified by Route Agent',
    distanceKm: 31,
    estimatedMinutes: 36,
    coordinates: [
      [16.5193, 80.6305],
      [16.548, 80.695],
      [16.512, 80.768],
      [16.475, 80.725],
    ],
  };

  const demoRequest: EmergencyRequest = {
    id: requestId,
    disasterId,
    locationName: 'Penamaluru & Kankipadu Flood Shelters',
    lat: 16.475,
    lng: 80.725,
    emergencyType: 'Flood',
    requiredSupplies: [
      { category: 'Food Packets', quantity: 1800 },
      { category: 'Drinking Water', quantity: 1200 },
      { category: 'Medical Kits', quantity: 180 },
      { category: 'Rescue Equipment', quantity: 25 },
    ],
    priority: 'Critical',
    peopleAffected: 4200,
    status: 'Assigned',
    assignedVehicleId: 'VEH-01',
    recommendedRoute: 'Inner Ring Elevated Flood Bypass (avoiding NH-65 Lowland Causeway)',
    estimatedDeliveryMinutes: 36,
    createdAt: nowIso,
    notes: 'Automated emergency relief dispatch triggered during Krishna River Flash Flood.',
  };

  // Deduct/allocate supplies for the demo request
  const updatedSupplies = base.supplies.map((s) => {
    if (s.id === 'SUP-01') {
      const nextQty = Math.max(0, s.quantity - 1800);
      return {
        ...s,
        quantity: nextQty,
        allocatedQuantity: s.allocatedQuantity + 1800,
        status: computeStockStatus({ quantity: nextQty, minThreshold: s.minThreshold }),
        lastUpdated: nowIso,
      };
    }
    if (s.id === 'SUP-02') {
      const nextQty = Math.max(0, s.quantity - 1200);
      return {
        ...s,
        quantity: nextQty,
        allocatedQuantity: s.allocatedQuantity + 1200,
        status: computeStockStatus({ quantity: nextQty, minThreshold: s.minThreshold }),
        lastUpdated: nowIso,
      };
    }
    if (s.id === 'SUP-03') {
      const nextQty = Math.max(0, s.quantity - 180);
      return {
        ...s,
        quantity: nextQty,
        allocatedQuantity: s.allocatedQuantity + 180,
        status: computeStockStatus({ quantity: nextQty, minThreshold: s.minThreshold }),
        lastUpdated: nowIso,
      };
    }
    if (s.id === 'SUP-05') {
      const nextQty = Math.max(0, s.quantity - 25);
      return {
        ...s,
        quantity: nextQty,
        allocatedQuantity: s.allocatedQuantity + 25,
        status: computeStockStatus({ quantity: nextQty, minThreshold: s.minThreshold }),
        lastUpdated: nowIso,
      };
    }
    return s;
  });

  // Assign AQUA-01 (Amphibious Truck) and ROTOR-07 (Rescue Helicopter)
  const updatedVehicles = base.vehicles.map((v) => {
    if (v.id === 'VEH-01') {
      return {
        ...v,
        status: 'En Route' as const,
        assignedRequestId: requestId,
        assignedDestination: 'Penamaluru & Kankipadu Flood Shelters',
        destinationLat: 16.475,
        destinationLng: 80.725,
        deliveryProgress: 38,
        cargoSummary: '1,800 Food Packets · 1,200 Water Cans · 25 Rescue Boat Sets',
        etaMinutes: 24,
        lat: 16.535,
        lng: 80.692,
        currentLocationName: 'Inner Ring Elevated Flood Bypass',
        routeWaypoints: safeDetour.coordinates,
      };
    }
    if (v.id === 'VEH-04') {
      return {
        ...v,
        status: 'Delivering' as const,
        assignedRequestId: requestId,
        assignedDestination: 'Penamaluru & Kankipadu Flood Shelters',
        destinationLat: 16.475,
        destinationLng: 80.725,
        deliveryProgress: 72,
        cargoSummary: '180 Trauma & First-Aid Medical Kits',
        etaMinutes: 9,
        lat: 16.54,
        lng: 80.84,
        currentLocationName: 'Eluru–Penamaluru Airlift Corridor',
        routeWaypoints: [
          [16.7107, 81.0952],
          [16.58, 80.91],
          [16.475, 80.725],
        ] as Array<[number, number]>,
      };
    }
    return v;
  });

  const demoLogs = [
    {
      id: `ACT-DEMO-5`,
      timestamp: nowIso,
      source: 'Emergency Coordination Agent',
      category: 'Coordination' as const,
      message:
        'Unified Flood Response Plan executed: AQUA-01 (38%) and ROTOR-07 (72%) active toward Penamaluru & Kankipadu.',
      severity: 'success' as const,
    },
    {
      id: `ACT-DEMO-4`,
      timestamp: nowIso,
      source: 'Fleet Coordination Agent',
      category: 'Fleet' as const,
      message:
        'Assigned AQUA-01 (Amphibious Truck) and ROTOR-07 (Rescue Helicopter) to REQ-DEMO-901.',
      severity: 'info' as const,
    },
    {
      id: `ACT-DEMO-3`,
      timestamp: nowIso,
      source: 'Route Optimisation Agent',
      category: 'Route' as const,
      message:
        'Flagged NH-65 Lowland Causeway as flooded/blocked; computed safe detour via Inner Ring Elevated Flood Bypass.',
      severity: 'warning' as const,
    },
    {
      id: `ACT-DEMO-2`,
      timestamp: nowIso,
      source: 'Supply Management Agent',
      category: 'Supply' as const,
      message:
        'Reserved 1,800 Food Packets, 1,200 Water Cans, 180 Medical Kits, and 25 Rescue Boat Sets across Vijayawada, Guntur, and Eluru depots.',
      severity: 'info' as const,
    },
    {
      id: `ACT-DEMO-1`,
      timestamp: nowIso,
      source: 'Disaster Intelligence Agent',
      category: 'Disaster' as const,
      message:
        'CRITICAL: Registered Krishna River Basin Flash Flood affecting 4,200 residents across Patamata, Penamaluru, Kankipadu, and Vuyyuru.',
      severity: 'critical' as const,
    },
  ];

  const updatedAgents: AgentState[] = base.agents.map((agent) => {
    switch (agent.id) {
      case 'disaster-intel':
        return {
          ...agent,
          status: 'Active',
          lastRunAt: nowIso,
          latestActivity: 'Detected Krishna River Basin Flash Flood (192mm cloudburst, +2.4m surge).',
          latestDecision: 'Classified DIS-DEMO-FLOOD as Critical; mapped 4 inundated wards (4,200 residents).',
          metrics: [
            { label: 'Active Hazards', value: '4' },
            { label: 'Residents Exposed', value: '63.1k' },
          ],
        };
      case 'supply-mgmt':
        return {
          ...agent,
          status: 'Active',
          lastRunAt: nowIso,
          latestActivity: 'Allocated 3,205 emergency units from Vijayawada, Guntur & Eluru depots.',
          latestDecision: 'Verified sufficient food/water reserves; flagged Guntur Medical Kits for replenishment.',
          metrics: [
            { label: 'Low/Critical SKUs', value: '4' },
            { label: 'Allocated Units', value: '7,953' },
          ],
        };
      case 'route-opt':
        return {
          ...agent,
          status: 'Active',
          lastRunAt: nowIso,
          latestActivity: 'Blocked NH-65 Lowland Causeway due to 1.8m floodwater submergence.',
          latestDecision: 'Routed AQUA-01 via Inner Ring Elevated Flood Bypass + ROTOR-07 direct airlift.',
          metrics: [
            { label: 'Blocked Corridors', value: '3' },
            { label: 'Safe Corridors', value: '3' },
          ],
        };
      case 'fleet-coord':
        return {
          ...agent,
          status: 'Coordinating',
          lastRunAt: nowIso,
          latestActivity: 'Dispatched AQUA-01 (38% progress) and ROTOR-07 (72% progress).',
          latestDecision: 'Simultaneous amphibious + helicopter drop cuts medical arrival time to 9 mins.',
          metrics: [
            { label: 'Units Available', value: '1' },
            { label: 'Active Missions', value: '4' },
          ],
        };
      case 'emergency-coord':
        return {
          ...agent,
          status: 'Coordinating',
          lastRunAt: nowIso,
          latestActivity: 'Synchronized all 5 agents for Krishna River Flash Flood (REQ-DEMO-901).',
          latestDecision: 'Dual-vector relief operation active; command dashboard updated with live ETAs.',
          metrics: [
            { label: 'Pending Queue', value: '2' },
            { label: 'Active Dispatches', value: '4' },
          ],
        };
    }
  });

  const nextState = dataStore.saveState((s) => ({
    ...s,
    disasters: [floodDisaster, ...s.disasters],
    roadCorridors: [safeDetour, floodedRoad, ...s.roadCorridors],
    requests: [demoRequest, ...s.requests],
    supplies: updatedSupplies,
    vehicles: updatedVehicles,
    agents: updatedAgents,
    activityFeed: [...demoLogs, ...s.activityFeed].slice(0, 60),
    demoScenarioActive: true,
    demoStep: 10,
  }));

  return {
    state: nextState,
    summary: {
      disasterId,
      requestId,
      vehicleCallsign: 'AQUA-01 & ROTOR-07',
      routeName: safeDetour.name,
      steps: [
        '1. Detected & registered Krishna River Basin Flash Flood (Critical)',
        '2. Identified 4 affected wards (Patamata, Penamaluru, Kankipadu, Vuyyuru — 4,200 residents)',
        '3. Logged critical relief request REQ-DEMO-901 for food, water, medical kits, and rescue boats',
        '4. Audited warehouse inventory across Vijayawada, Guntur, and Eluru hubs',
        '5. Selected AQUA-01 (Amphibious Truck) and ROTOR-07 (Rescue Helicopter)',
        '6. Blocked flooded NH-65 Causeway and computed safe Inner Ring Elevated Flood Bypass',
        '7. Reserved supplies and dispatched dual land + air relief vectors',
        '8. Synchronized all 5 AI Agent decisions in the swarm console',
        '9. Live delivery progress initialized (AQUA-01 at 38%, ROTOR-07 at 72%)',
        '10. Updated Command Centre KPIs, map overlays, and analytics',
      ],
    },
  };
}
