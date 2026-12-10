import type {
  AuthUser,
  Disaster,
  DisasterStatus,
  DisasterType,
  OperatorRole,
  PlatformState,
  RequestPriority,
  RequestStatus,
  RequiredSupplyItem,
  ResponsePlan,
  SupplyItem,
  VehicleStatus,
} from '../types/rescue';

// Hold Bearer token strictly in JS memory (never localStorage / sessionStorage)
let authToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function setOnUnauthorized(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) ?? {}),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const rawText = await res.text();
  let data: Record<string, unknown> = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      throw new Error(
        `Backend API is unreachable at this URL (HTTP ${res.status}). Use the live Development App URL or publish the full-stack server.`
      );
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth/login') && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    const errMsg =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => requestJson<{ hasAccounts: boolean }>('/api/auth/status'),

  register: (payload: {
    email: string;
    name: string;
    password: string;
    role: OperatorRole;
  }) =>
    requestJson<{ user: AuthUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    requestJson<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  getMe: () => requestJson<{ user: AuthUser }>('/api/auth/me'),

  getState: () => requestJson<PlatformState>('/api/state'),

  createDisaster: (payload: Partial<Disaster>) =>
    requestJson<{ disaster: Disaster; state: PlatformState }>('/api/disasters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDisasterStatus: (id: string, status: DisasterStatus) =>
    requestJson<{ state: PlatformState }>(`/api/disasters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  updateSupply: (
    id: string,
    payload: { quantity?: number; minThreshold?: number; delta?: number }
  ) =>
    requestJson<{ state: PlatformState }>(`/api/supplies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createSupply: (payload: Partial<SupplyItem>) =>
    requestJson<{ supply: SupplyItem; state: PlatformState }>('/api/supplies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateVehicle: (
    id: string,
    payload: {
      status?: VehicleStatus;
      assignedRequestId?: string;
      assignedDestination?: string;
      deliveryProgress?: number;
      cargoSummary?: string;
    }
  ) =>
    requestJson<{ state: PlatformState }>(`/api/vehicles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  tickVehicles: () =>
    requestJson<{ state: PlatformState }>('/api/vehicles/tick', {
      method: 'POST',
    }),

  createRequest: (payload: {
    locationName: string;
    lat?: number;
    lng?: number;
    emergencyType: DisasterType;
    priority: RequestPriority;
    peopleAffected: number;
    requiredSupplies: RequiredSupplyItem[];
    notes?: string;
  }) =>
    requestJson<{ state: PlatformState }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRequest: (id: string, payload: { status?: RequestStatus; priority?: RequestPriority }) =>
    requestJson<{ state: PlatformState }>(`/api/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  coordinateSwarm: () =>
    requestJson<{ state: PlatformState }>('/api/agents/coordinate', {
      method: 'POST',
    }),

  generatePlan: (payload: {
    requestId?: string;
    targetLocation?: string;
    lat?: number;
    lng?: number;
    emergencyType?: DisasterType;
    priority?: RequestPriority;
    peopleAffected?: number;
    requiredSupplies?: RequiredSupplyItem[];
    useGemini?: boolean;
  }) =>
    requestJson<{ plan: ResponsePlan }>('/api/planner/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  executePlan: (payload: {
    requestId?: string;
    vehicleId: string;
    targetLocation: string;
    lat?: number;
    lng?: number;
    recommendedRoute: string;
    estimatedDeliveryMinutes: number;
    waypoints: Array<[number, number]>;
    requiredSupplies: RequiredSupplyItem[];
  }) =>
    requestJson<{ state: PlatformState }>('/api/planner/execute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runFloodDemo: () =>
    requestJson<{
      state: PlatformState;
      summary: {
        disasterId: string;
        requestId: string;
        vehicleCallsign: string;
        routeName: string;
        steps: string[];
      };
    }>('/api/demo/flood', { method: 'POST' }),

  resetDemo: () =>
    requestJson<{ state: PlatformState }>('/api/demo/reset', {
      method: 'POST',
    }),
};
