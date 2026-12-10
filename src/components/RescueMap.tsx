import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type {
  Disaster,
  EmergencyRequest,
  RoadCorridor,
  SupplyItem,
  Vehicle,
} from '../types/rescue';

interface RescueMapProps {
  disasters?: Disaster[];
  vehicles?: Vehicle[];
  supplies?: SupplyItem[];
  requests?: EmergencyRequest[];
  roadCorridors?: RoadCorridor[];
  highlightRoute?: Array<[number, number]>;
  focusCoords?: [number, number] | null;
  heightClass?: string;
  showLegend?: boolean;
  onSelectDisaster?: (disaster: Disaster) => void;
  onSelectVehicle?: (vehicle: Vehicle) => void;
}

const SEVERITY_COLORS: Record<string, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Moderate: '#eab308',
  Low: '#38bdf8',
};

const VEHICLE_STATUS_COLORS: Record<string, string> = {
  Available: '#10b981',
  'En Route': '#06b6d4',
  Delivering: '#f97316',
  Returning: '#38bdf8',
  Maintenance: '#64748b',
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function RescueMap({
  disasters = [],
  vehicles = [],
  supplies = [],
  requests = [],
  roadCorridors = [],
  highlightRoute,
  focusCoords,
  heightClass = 'h-[380px]',
  showLegend = true,
  onSelectDisaster,
  onSelectVehicle,
}: RescueMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [16.78, 81.35],
      zoom: 8,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Road corridors
    for (const road of roadCorridors) {
      const color =
        road.status === 'Blocked'
          ? '#ef4444'
          : road.status === 'Caution'
          ? '#f97316'
          : '#06b6d4';

      const polyline = L.polyline(road.coordinates, {
        color,
        weight: road.status === 'Blocked' ? 4 : 3,
        opacity: road.status === 'Blocked' ? 0.9 : 0.65,
        dashArray: road.status === 'Blocked' ? '8 8' : undefined,
      });

      polyline.bindPopup(
        `<div style="min-width:200px">
          <div style="font-weight:600;font-size:13px;margin-bottom:4px;color:${color}">${escapeHtml(road.name)}</div>
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px">Status: <strong>${escapeHtml(road.status)}</strong></div>
          <div style="font-size:11px;color:#94a3b8">${escapeHtml(road.reason)}</div>
        </div>`
      );
      polyline.addTo(group);
    }

    // 2. Highlighted planned route
    if (highlightRoute && highlightRoute.length >= 2) {
      L.polyline(highlightRoute, {
        color: '#22d3ee',
        weight: 5,
        opacity: 0.95,
      }).addTo(group);
    }

    // 3. Disasters (zones + markers)
    for (const dis of disasters) {
      const color = SEVERITY_COLORS[dis.severity] ?? '#f97316';
      L.circle([dis.lat, dis.lng], {
        radius: dis.radiusKm * 1000,
        color,
        weight: 1.5,
        opacity: 0.7,
        fillColor: color,
        fillOpacity: dis.status === 'Contained' ? 0.07 : 0.16,
      }).addTo(group);

      const icon = L.divIcon({
        className: 'custom-disaster-pin',
        html: `<div style="width:28px;height:28px;border-radius:6px;background:#0c172e;border:2px solid ${color};display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.6);">
          <span style="font-size:11px;font-weight:700;color:${color}">${escapeHtml(dis.type.slice(0, 1))}</span>
        </div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([dis.lat, dis.lng], { icon });
      marker.bindPopup(
        `<div style="min-width:220px">
          <div style="font-weight:600;font-size:13px;color:#f8fafc;margin-bottom:2px">${escapeHtml(dis.name)}</div>
          <div style="font-size:11px;color:${color};margin-bottom:6px">${escapeHtml(dis.type)} · ${escapeHtml(dis.severity)} · ${escapeHtml(dis.status)}</div>
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px">Affected: ${dis.affectedPopulation.toLocaleString()} residents</div>
          <div style="font-size:11px;color:#94a3b8">${escapeHtml(dis.affectedAreas.join(', '))}</div>
        </div>`
      );
      if (onSelectDisaster) {
        marker.on('click', () => onSelectDisaster(dis));
      }
      marker.addTo(group);
    }

    // 4. Unique warehouse depots derived from supplies
    const warehouseMap = new Map<
      string,
      { id: string; name: string; lat: number; lng: number; totalUnits: number }
    >();
    for (const s of supplies) {
      const existing = warehouseMap.get(s.warehouseId);
      if (existing) {
        existing.totalUnits += s.quantity;
      } else {
        warehouseMap.set(s.warehouseId, {
          id: s.warehouseId,
          name: s.warehouseName,
          lat: s.warehouseLat,
          lng: s.warehouseLng,
          totalUnits: s.quantity,
        });
      }
    }

    for (const wh of warehouseMap.values()) {
      const icon = L.divIcon({
        className: 'custom-warehouse-pin',
        html: `<div style="width:22px;height:22px;border-radius:4px;background:#0f1d3a;border:1.5px solid #38bdf8;display:flex;align-items:center;justify-content:center;color:#38bdf8;font-size:10px;font-weight:700;">W</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      L.marker([wh.lat, wh.lng], { icon })
        .bindPopup(
          `<div style="min-width:180px">
            <div style="font-weight:600;font-size:13px;color:#38bdf8">${escapeHtml(wh.name)}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px">Depot ID: ${escapeHtml(wh.id)}</div>
            <div style="font-size:12px;color:#e2e8f0;margin-top:4px">Available Stock: ${wh.totalUnits.toLocaleString()} units</div>
          </div>`
        )
        .addTo(group);
    }

    // 5. Pending / active emergency requests
    for (const req of requests.filter((r) => r.status !== 'Completed')) {
      const color = req.priority === 'Critical' ? '#ef4444' : '#f97316';
      const icon = L.divIcon({
        className: 'custom-request-pin',
        html: `<div style="width:16px;height:16px;transform:rotate(45deg);background:${color};border:2px solid #060d1f;box-shadow:0 0 0 2px ${color}44;"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker([req.lat, req.lng], { icon })
        .bindPopup(
          `<div style="min-width:200px">
            <div style="font-weight:600;font-size:13px;color:#f8fafc">${escapeHtml(req.locationName)}</div>
            <div style="font-size:11px;color:${color};margin-top:2px">${escapeHtml(req.id)} · ${escapeHtml(req.priority)} · ${escapeHtml(req.status)}</div>
            <div style="font-size:12px;color:#cbd5e1;margin-top:4px">${req.peopleAffected.toLocaleString()} people affected</div>
          </div>`
        )
        .addTo(group);
    }

    // 6. Vehicles & active routes
    for (const veh of vehicles) {
      const color = VEHICLE_STATUS_COLORS[veh.status] ?? '#06b6d4';

      if (veh.routeWaypoints && veh.routeWaypoints.length >= 2 && veh.status !== 'Available') {
        L.polyline(veh.routeWaypoints, {
          color: '#22d3ee',
          weight: 2.5,
          opacity: 0.85,
          dashArray: '4 6',
        }).addTo(group);
      }

      const icon = L.divIcon({
        className: 'custom-vehicle-pin',
        html: `<div style="padding:2px 6px;border-radius:4px;background:#060d1f;border:1.5px solid ${color};color:${color};font-size:10px;font-weight:700;font-family:monospace;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.65);">${escapeHtml(veh.callsign)}</div>`,
        iconSize: [68, 20],
        iconAnchor: [34, 10],
      });

      const marker = L.marker([veh.lat, veh.lng], { icon });
      marker.bindPopup(
        `<div style="min-width:210px">
          <div style="font-weight:600;font-size:13px;color:${color}">${escapeHtml(veh.callsign)} · ${escapeHtml(veh.type)}</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:3px">Status: ${escapeHtml(veh.status)} (${veh.deliveryProgress}%)</div>
          <div style="font-size:11px;color:#94a3b8;margin-top:2px">Location: ${escapeHtml(veh.currentLocationName)}</div>
          ${
            veh.assignedDestination
              ? `<div style="font-size:11px;color:#38bdf8;margin-top:4px">Destination: ${escapeHtml(veh.assignedDestination)}</div>`
              : ''
          }
          ${
            veh.cargoSummary
              ? `<div style="font-size:11px;color:#cbd5e1;margin-top:2px">Cargo: ${escapeHtml(veh.cargoSummary)}</div>`
              : ''
          }
        </div>`
      );
      if (onSelectVehicle) {
        marker.on('click', () => onSelectVehicle(veh));
      }
      marker.addTo(group);
    }
  }, [disasters, vehicles, supplies, requests, roadCorridors, highlightRoute, onSelectDisaster, onSelectVehicle]);

  useEffect(() => {
    if (focusCoords && mapRef.current) {
      mapRef.current.flyTo(focusCoords, 10, { duration: 0.7 });
    }
  }, [focusCoords]);

  return (
    <div className="rescue-map-container relative w-full overflow-hidden rounded-xl border border-slate-700/40 bg-[#060d1f]">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {showLegend && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-800/80 bg-[#081126]/95 px-4 py-2.5 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-red-500 bg-red-500/30" />
            Disaster Zone
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-sky-400 bg-sky-400/20" />
            Supply Depot
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 bg-orange-500" />
            Relief Request
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-cyan-400" />
            Safe Corridor
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-red-500" />
            Blocked Road
          </span>
          <span className="ml-auto font-mono text-[11px] text-slate-400">
            OpenStreetMap Tactical Layer
          </span>
        </div>
      )}
    </div>
  );
}
