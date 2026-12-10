export type DisasterType = 'Flood' | 'Earthquake' | 'Cyclone' | 'Wildfire';
export type SeverityLevel = 'Critical' | 'High' | 'Moderate' | 'Low';
export type DisasterStatus = 'Active' | 'Monitoring' | 'Contained';

export type SupplyCategory =
  | 'Food Packets'
  | 'Drinking Water'
  | 'Medical Kits'
  | 'Emergency Medicines'
  | 'Rescue Equipment';

export type StockStatus = 'Adequate' | 'Low Stock' | 'Critical Shortage';

export type VehicleType =
  | 'Amphibious Truck'
  | 'Heavy Relief Convoy'
  | 'Medical Mobile Unit'
  | 'Rescue Helicopter'
  | 'All-Terrain Cargo';

export type VehicleStatus =
  | 'Available'
  | 'En Route'
  | 'Delivering'
  | 'Returning'
  | 'Maintenance';

export type RequestPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export type RequestStatus = 'Pending' | 'Assigned' | 'Completed';

export type AgentId =
  | 'disaster-intel'
  | 'supply-mgmt'
  | 'route-opt'
  | 'fleet-coord'
  | 'emergency-coord';

export type AgentStatus = 'Active' | 'Analysing' | 'Coordinating' | 'Standby';

export interface WeatherConditions {
  temperatureC: number;
  windKmh: number;
  precipitationMm: number;
  visibilityKm: number;
  summary: string;
}

export interface Disaster {
  id: string;
  name: string;
  type: DisasterType;
  severity: SeverityLevel;
  status: DisasterStatus;
  lat: number;
  lng: number;
  radiusKm: number;
  affectedAreas: string[];
  affectedPopulation: number;
  weatherConditions: WeatherConditions;
  blockedRoads: string[];
  detectedAt: string;
  description: string;
}

export interface SupplyItem {
  id: string;
  name: string;
  category: SupplyCategory;
  warehouseId: string;
  warehouseName: string;
  warehouseLat: number;
  warehouseLng: number;
  quantity: number;
  unit: string;
  minThreshold: number;
  allocatedQuantity: number;
  status: StockStatus;
  lastUpdated: string;
}

export interface Vehicle {
  id: string;
  callsign: string;
  type: VehicleType;
  status: VehicleStatus;
  lat: number;
  lng: number;
  currentLocationName: string;
  assignedRequestId?: string;
  assignedDestination?: string;
  destinationLat?: number;
  destinationLng?: number;
  deliveryProgress: number;
  capacityKg: number;
  cargoSummary?: string;
  etaMinutes?: number;
  routeWaypoints?: Array<[number, number]>;
}

export interface RequiredSupplyItem {
  category: SupplyCategory;
  quantity: number;
}

export interface EmergencyRequest {
  id: string;
  disasterId?: string;
  locationName: string;
  lat: number;
  lng: number;
  emergencyType: DisasterType;
  requiredSupplies: RequiredSupplyItem[];
  priority: RequestPriority;
  peopleAffected: number;
  status: RequestStatus;
  assignedVehicleId?: string;
  recommendedRoute?: string;
  estimatedDeliveryMinutes?: number;
  createdAt: string;
  notes?: string;
}

export interface RoadCorridor {
  id: string;
  name: string;
  status: 'Safe' | 'Caution' | 'Blocked';
  reason: string;
  distanceKm: number;
  estimatedMinutes: number;
  coordinates: Array<[number, number]>;
}

export interface AgentState {
  id: AgentId;
  name: string;
  shortTitle: string;
  role: string;
  status: AgentStatus;
  responsibilities: string[];
  latestActivity: string;
  latestDecision: string;
  reasoningMode: 'Rule-Based Simulation' | 'Gemini-Assisted + Rules';
  lastRunAt: string;
  metrics: Array<{ label: string; value: string }>;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  source: string;
  category: 'Disaster' | 'Supply' | 'Route' | 'Fleet' | 'Coordination';
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
}

export interface ResponsePlanResourceCheck {
  category: SupplyCategory;
  requested: number;
  available: number;
  warehouseName: string;
  warehouseId: string;
  shortage: number;
  status: 'Fulfilled' | 'Partial Shortage' | 'Critical Shortage';
}

export interface ResponsePlan {
  id: string;
  requestId?: string;
  targetLocation: string;
  emergencyType: DisasterType;
  peopleAffected: number;
  recommendedPriority: RequestPriority;
  priorityScore: number;
  requiredResources: ResponsePlanResourceCheck[];
  assignedVehicle: {
    id: string;
    callsign: string;
    type: VehicleType;
    distanceKm: number;
    currentLocationName: string;
  } | null;
  recommendedRoute: {
    corridorName: string;
    safetyStatus: 'Safe' | 'Caution';
    avoidedBlockedRoads: string[];
    distanceKm: number;
    waypoints: Array<[number, number]>;
  };
  estimatedDeliveryMinutes: number;
  explanation: string;
  agentBreakdown: Array<{
    agentId: AgentId;
    agentName: string;
    assessment: string;
  }>;
  reasoningMode: 'Rule-Based Simulation' | 'Gemini-Assisted + Rules';
  generatedAt: string;
}

export type OperatorRole =
  | 'Incident Commander'
  | 'Logistics Officer'
  | 'Field Coordinator';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: OperatorRole;
  createdAt: string;
}

export interface PlatformState {
  disasters: Disaster[];
  supplies: SupplyItem[];
  vehicles: Vehicle[];
  requests: EmergencyRequest[];
  roadCorridors: RoadCorridor[];
  agents: AgentState[];
  activityFeed: ActivityLog[];
  demoScenarioActive: boolean;
  demoStep: number;
  geminiAvailable: boolean;
  lastUpdated: string;
}
