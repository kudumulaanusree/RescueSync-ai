import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  advanceDeliveryProgress,
  executeDispatchPlan,
  generateIntelligentResponsePlan,
  runSwarmCoordinationCycle,
  triggerHackathonFloodDemo,
} from './server/agentEngine.ts';
import { authStore } from './server/authStore.ts';
import { computeStockStatus, dataStore } from './server/dataStore.ts';
import type {
  AuthUser,
  Disaster,
  DisasterStatus,
  EmergencyRequest,
  RequestStatus,
  SupplyItem,
  VehicleStatus,
} from './src/types/rescue.ts';

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const user = authStore.verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  (req as express.Request & { authUser?: AuthUser }).authUser = user;
  return next();
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  // Public health & auth routes
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/auth/status', (_req, res) => {
    res.json({ hasAccounts: authStore.hasAnyUsers() });
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const { email, name, password, role } = req.body as {
        email?: string;
        name?: string;
        password?: string;
        role?: string;
      };
      if (!email || !name || !password) {
        return res.status(400).json({ error: 'Email, full name, and password are required.' });
      }
      const result = authStore.registerUser({ email, name, password, role });
      dataStore.appendActivity({
        source: 'Command Auth',
        category: 'Coordination',
        message: `Operator ${result.user.name} (${result.user.role}) registered and signed in.`,
        severity: 'info',
      });
      return res.status(201).json(result);
    } catch (err) {
      return res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }
      const result = authStore.loginUser({ email, password });
      dataStore.appendActivity({
        source: 'Command Auth',
        category: 'Coordination',
        message: `Operator ${result.user.name} (${result.user.role}) signed in to Command Centre.`,
        severity: 'info',
      });
      return res.json(result);
    } catch (err) {
      return res
        .status(401)
        .json({ error: err instanceof Error ? err.message : 'Invalid credentials.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const user = authStore.verifyToken(token);
      authStore.revokeToken(token);
      if (user) {
        dataStore.appendActivity({
          source: 'Command Auth',
          category: 'Coordination',
          message: `Operator ${user.name} signed out cleanly.`,
          severity: 'info',
        });
      }
    }
    return res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as express.Request & { authUser?: AuthUser }).authUser;
    return res.json({ user });
  });

  // Protect all operational platform routes
  app.use('/api', requireAuth);

  app.get('/api/state', (_req, res) => {
    res.json(dataStore.getState());
  });

  // Disasters
  app.post('/api/disasters', (req, res) => {
    const body = req.body as Partial<Disaster>;
    if (!body.name || !body.type || !body.severity) {
      return res.status(400).json({ error: 'Name, type, and severity are required.' });
    }
    const nowIso = new Date().toISOString();
    const newDisaster: Disaster = {
      id: `DIS-${Math.floor(200 + Math.random() * 799)}`,
      name: body.name.trim(),
      type: body.type,
      severity: body.severity,
      status: body.status ?? 'Active',
      lat: Number(body.lat) || 16.58,
      lng: Number(body.lng) || 80.75,
      radiusKm: Number(body.radiusKm) || 15,
      affectedAreas:
        Array.isArray(body.affectedAreas) && body.affectedAreas.length > 0
          ? body.affectedAreas
          : ['Central Sector'],
      affectedPopulation: Number(body.affectedPopulation) || 1200,
      weatherConditions: body.weatherConditions ?? {
        temperatureC: 28,
        windKmh: 38,
        precipitationMm: 64,
        visibilityKm: 4.5,
        summary: 'Active hazard monitoring advisory',
      },
      blockedRoads: Array.isArray(body.blockedRoads) ? body.blockedRoads : [],
      detectedAt: nowIso,
      description:
        body.description?.trim() ||
        'Field sensor alert registered via RescueSync Command Centre.',
    };

    const state = dataStore.saveState((s) => ({
      ...s,
      disasters: [newDisaster, ...s.disasters],
      activityFeed: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          source: 'Disaster Intelligence Agent',
          category: 'Disaster' as const,
          message: `Registered ${newDisaster.severity} ${newDisaster.type}: ${newDisaster.name} (${newDisaster.affectedPopulation.toLocaleString()} affected).`,
          severity: (newDisaster.severity === 'Critical' ? 'critical' : 'warning') as
            | 'critical'
            | 'warning',
        },
        ...s.activityFeed,
      ].slice(0, 60),
    }));

    return res.status(201).json({ disaster: newDisaster, state });
  });

  app.patch('/api/disasters/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body as { status?: DisasterStatus };
    const existing = dataStore.getState().disasters.find((d) => d.id === id);
    if (!existing) {
      return res.status(404).json({ error: 'Disaster not found.' });
    }
    const nowIso = new Date().toISOString();
    const state = dataStore.saveState((s) => ({
      ...s,
      disasters: s.disasters.map((d) =>
        d.id === id ? { ...d, status: status ?? d.status } : d
      ),
      activityFeed: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          source: 'Disaster Intelligence Agent',
          category: 'Disaster' as const,
          message: `Updated ${existing.name} status to ${status ?? existing.status}.`,
          severity: (status === 'Contained' ? 'success' : 'info') as 'success' | 'info',
        },
        ...s.activityFeed,
      ].slice(0, 60),
    }));
    return res.json({ state });
  });

  // Supplies
  app.patch('/api/supplies/:id', (req, res) => {
    const { id } = req.params;
    const { quantity, minThreshold, delta } = req.body as {
      quantity?: number;
      minThreshold?: number;
      delta?: number;
    };

    const existing = dataStore.getState().supplies.find((s) => s.id === id);
    if (!existing) {
      return res.status(404).json({ error: 'Supply item not found.' });
    }

    const nowIso = new Date().toISOString();
    const nextQty =
      typeof delta === 'number'
        ? Math.max(0, existing.quantity + delta)
        : typeof quantity === 'number'
        ? Math.max(0, quantity)
        : existing.quantity;
    const nextMin =
      typeof minThreshold === 'number' ? Math.max(1, minThreshold) : existing.minThreshold;
    const nextStatus = computeStockStatus({ quantity: nextQty, minThreshold: nextMin });

    const state = dataStore.saveState((s) => ({
      ...s,
      supplies: s.supplies.map((item) =>
        item.id === id
          ? {
              ...item,
              quantity: nextQty,
              minThreshold: nextMin,
              status: nextStatus,
              lastUpdated: nowIso,
            }
          : item
      ),
      activityFeed: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          source: 'Supply Management Agent',
          category: 'Supply' as const,
          message: `Inventory updated: ${existing.name} (${existing.warehouseName}) set to ${nextQty.toLocaleString()} ${existing.unit} (${nextStatus}).`,
          severity: (nextStatus === 'Critical Shortage'
            ? 'critical'
            : nextStatus === 'Low Stock'
            ? 'warning'
            : 'info') as 'critical' | 'warning' | 'info',
        },
        ...s.activityFeed,
      ].slice(0, 60),
    }));

    return res.json({ state });
  });

  app.post('/api/supplies', (req, res) => {
    const body = req.body as Partial<SupplyItem>;
    if (!body.name || !body.category || !body.warehouseName) {
      return res.status(400).json({ error: 'Name, category, and warehouse are required.' });
    }
    const nowIso = new Date().toISOString();
    const qty = Math.max(0, Number(body.quantity) || 0);
    const minT = Math.max(1, Number(body.minThreshold) || 100);
    const newItem: SupplyItem = {
      id: `SUP-${Math.floor(20 + Math.random() * 80)}`,
      name: body.name.trim(),
      category: body.category,
      warehouseId: body.warehouseId || 'WH-VJA',
      warehouseName: body.warehouseName.trim(),
      warehouseLat: Number(body.warehouseLat) || 16.5193,
      warehouseLng: Number(body.warehouseLng) || 80.6305,
      quantity: qty,
      unit: body.unit?.trim() || 'units',
      minThreshold: minT,
      allocatedQuantity: 0,
      status: computeStockStatus({ quantity: qty, minThreshold: minT }),
      lastUpdated: nowIso,
    };

    const state = dataStore.saveState((s) => ({
      ...s,
      supplies: [newItem, ...s.supplies],
      activityFeed: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          source: 'Supply Management Agent',
          category: 'Supply' as const,
          message: `Added ${newItem.name} (${newItem.quantity.toLocaleString()} ${newItem.unit}) at ${newItem.warehouseName}.`,
          severity: 'info' as const,
        },
        ...s.activityFeed,
      ].slice(0, 60),
    }));
    return res.status(201).json({ supply: newItem, state });
  });

  // Vehicles
  app.patch('/api/vehicles/:id', (req, res) => {
    const { id } = req.params;
    const {
      status,
      assignedRequestId,
      assignedDestination,
      deliveryProgress,
      cargoSummary,
    } = req.body as {
      status?: VehicleStatus;
      assignedRequestId?: string;
      assignedDestination?: string;
      deliveryProgress?: number;
      cargoSummary?: string;
    };

    const existing = dataStore.getState().vehicles.find((v) => v.id === id);
    if (!existing) {
      return res.status(404).json({ error: 'Vehicle not found.' });
    }

    const nowIso = new Date().toISOString();
    const state = dataStore.saveState((s) => {
      let targetLat = existing.destinationLat;
      let targetLng = existing.destinationLng;
      let destName = assignedDestination ?? existing.assignedDestination;
      let updatedRequests = s.requests;

      if (assignedRequestId) {
        const reqObj = s.requests.find((r) => r.id === assignedRequestId);
        if (reqObj) {
          targetLat = reqObj.lat;
          targetLng = reqObj.lng;
          destName = reqObj.locationName;
          updatedRequests = s.requests.map((r) =>
            r.id === assignedRequestId
              ? {
                  ...r,
                  status: 'Assigned' as const,
                  assignedVehicleId: existing.id,
                  recommendedRoute: r.recommendedRoute ?? 'NH-16 Elevated Coastal Highway',
                  estimatedDeliveryMinutes: r.estimatedDeliveryMinutes ?? 34,
                }
              : r
          );
        }
      }

      const nextStatus = status ?? (assignedRequestId ? 'En Route' : existing.status);
      const nextProgress =
        typeof deliveryProgress === 'number'
          ? Math.max(0, Math.min(100, deliveryProgress))
          : nextStatus === 'Available'
          ? 0
          : existing.deliveryProgress;

      return {
        ...s,
        requests: updatedRequests,
        vehicles: s.vehicles.map((v) =>
          v.id === id
            ? {
                ...v,
                status: nextStatus,
                assignedRequestId:
                  nextStatus === 'Available'
                    ? undefined
                    : assignedRequestId ?? v.assignedRequestId,
                assignedDestination: nextStatus === 'Available' ? undefined : destName,
                destinationLat: nextStatus === 'Available' ? undefined : targetLat,
                destinationLng: nextStatus === 'Available' ? undefined : targetLng,
                deliveryProgress: nextProgress,
                cargoSummary:
                  nextStatus === 'Available' ? undefined : cargoSummary ?? v.cargoSummary,
                routeWaypoints:
                  nextStatus === 'Available'
                    ? undefined
                    : targetLat !== undefined && targetLng !== undefined
                    ? ([
                        [v.lat, v.lng],
                        [targetLat, targetLng],
                      ] as Array<[number, number]>)
                    : v.routeWaypoints,
              }
            : v
        ),
        activityFeed: [
          {
            id: `ACT-${Date.now().toString(36).toUpperCase()}`,
            timestamp: nowIso,
            source: 'Fleet Coordination Agent',
            category: 'Fleet' as const,
            message: assignedRequestId
              ? `Assigned ${existing.callsign} (${existing.type}) to ${destName} (${assignedRequestId}).`
              : `Updated ${existing.callsign} status to ${nextStatus} (${nextProgress}%).`,
            severity: 'info' as const,
          },
          ...s.activityFeed,
        ].slice(0, 60),
      };
    });

    return res.json({ state });
  });

  app.post('/api/vehicles/tick', (_req, res) => {
    const state = advanceDeliveryProgress();
    return res.json({ state });
  });

  // Emergency Requests
  app.post('/api/requests', (req, res) => {
    const body = req.body as Partial<EmergencyRequest>;
    if (!body.locationName || !body.emergencyType || !body.priority) {
      return res.status(400).json({ error: 'Location, emergency type, and priority are required.' });
    }
    const nowIso = new Date().toISOString();
    const newReq: EmergencyRequest = {
      id: `REQ-${Math.floor(210 + Math.random() * 780)}`,
      disasterId: body.disasterId,
      locationName: body.locationName.trim(),
      lat: Number(body.lat) || 16.5062,
      lng: Number(body.lng) || 80.648,
      emergencyType: body.emergencyType,
      requiredSupplies:
        Array.isArray(body.requiredSupplies) && body.requiredSupplies.length > 0
          ? body.requiredSupplies
          : [
              { category: 'Food Packets', quantity: 600 },
              { category: 'Drinking Water', quantity: 400 },
            ],
      priority: body.priority,
      peopleAffected: Math.max(10, Number(body.peopleAffected) || 500),
      status: 'Pending',
      createdAt: nowIso,
      notes: body.notes?.trim(),
    };

    const state = dataStore.saveState((s) => ({
      ...s,
      requests: [newReq, ...s.requests],
      activityFeed: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          source: 'Emergency Coordination Agent',
          category: 'Disaster' as const,
          message: `New ${newReq.priority} relief request ${newReq.id} logged for ${newReq.locationName} (${newReq.peopleAffected.toLocaleString()} affected).`,
          severity: (newReq.priority === 'Critical' ? 'critical' : 'warning') as
            | 'critical'
            | 'warning',
        },
        ...s.activityFeed,
      ].slice(0, 60),
    }));

    return res.status(201).json({ request: newReq, state });
  });

  app.patch('/api/requests/:id', (req, res) => {
    const { id } = req.params;
    const { status, priority } = req.body as {
      status?: RequestStatus;
      priority?: EmergencyRequest['priority'];
    };
    const existing = dataStore.getState().requests.find((r) => r.id === id);
    if (!existing) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    const nowIso = new Date().toISOString();
    const state = dataStore.saveState((s) => ({
      ...s,
      requests: s.requests.map((r) =>
        r.id === id
          ? {
              ...r,
              status: status ?? r.status,
              priority: priority ?? r.priority,
            }
          : r
      ),
      activityFeed: [
        {
          id: `ACT-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          source: 'Emergency Coordination Agent',
          category: 'Coordination' as const,
          message: `Request ${id} (${existing.locationName}) updated to ${status ?? existing.status}.`,
          severity: (status === 'Completed' ? 'success' : 'info') as 'success' | 'info',
        },
        ...s.activityFeed,
      ].slice(0, 60),
    }));
    return res.json({ state });
  });

  // Multi-Agent Swarm & Response Planner
  app.post('/api/agents/coordinate', (_req, res) => {
    const state = runSwarmCoordinationCycle();
    return res.json({ state });
  });

  app.post('/api/planner/generate', async (req, res) => {
    try {
      const plan = await generateIntelligentResponsePlan(req.body ?? {});
      return res.json({ plan });
    } catch (error) {
      console.error('Planner generation error:', error);
      return res.status(500).json({ error: 'Failed to generate response plan.' });
    }
  });

  app.post('/api/planner/execute', (req, res) => {
    try {
      const state = executeDispatchPlan(req.body);
      return res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to execute dispatch plan.';
      return res.status(400).json({ error: message });
    }
  });

  // Hackathon Flood Demo Scenario
  app.post('/api/demo/flood', (_req, res) => {
    const result = triggerHackathonFloodDemo();
    return res.json(result);
  });

  app.post('/api/demo/reset', (_req, res) => {
    const state = dataStore.resetDemoState();
    return res.json({ state });
  });

  // Ensure unknown /api/* routes always return JSON instead of HTML/text fallbacks
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve Vite middleware in dev, or built static assets in prod
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distDir));

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RescueSync AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RescueSync AI server:', err);
  process.exit(1);
});
