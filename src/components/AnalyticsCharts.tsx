import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import type { EmergencyRequest, SupplyCategory, SupplyItem } from '../types/rescue';

interface AnalyticsChartsProps {
  supplies: SupplyItem[];
  requests: EmergencyRequest[];
}

const CATEGORIES: SupplyCategory[] = [
  'Food Packets',
  'Drinking Water',
  'Medical Kits',
  'Emergency Medicines',
  'Rescue Equipment',
];

export function AnalyticsCharts({ supplies, requests }: AnalyticsChartsProps) {
  const supplyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const requestCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const supplyChartRef = useRef<Chart | null>(null);
  const requestChartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!supplyCanvasRef.current) return;
    if (supplyChartRef.current) {
      supplyChartRef.current.destroy();
    }

    const availableByCat = CATEGORIES.map((cat) =>
      supplies.filter((s) => s.category === cat).reduce((sum, s) => sum + s.quantity, 0)
    );
    const allocatedByCat = CATEGORIES.map((cat) =>
      supplies.filter((s) => s.category === cat).reduce((sum, s) => sum + s.allocatedQuantity, 0)
    );

    supplyChartRef.current = new Chart(supplyCanvasRef.current, {
      type: 'bar',
      data: {
        labels: ['Food', 'Water', 'Med Kits', 'Medicines', 'Rescue Gear'],
        datasets: [
          {
            label: 'Available Stock',
            data: availableByCat,
            backgroundColor: 'rgba(6, 182, 212, 0.78)',
            borderColor: '#22d3ee',
            borderWidth: 1,
            borderRadius: 4,
          },
          {
            label: 'Allocated to Relief',
            data: allocatedByCat,
            backgroundColor: 'rgba(249, 115, 22, 0.78)',
            borderColor: '#fb923c',
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: {
              color: '#cbd5e1',
              font: { size: 11, family: 'Plus Jakarta Sans' },
              boxWidth: 12,
            },
          },
        },
        scales: {
          x: {
            ticks: { color: '#94a3b8', font: { size: 11 } },
            grid: { color: 'rgba(148, 163, 184, 0.08)' },
          },
          y: {
            ticks: { color: '#94a3b8', font: { size: 11 } },
            grid: { color: 'rgba(148, 163, 184, 0.08)' },
          },
        },
      },
    });

    return () => {
      supplyChartRef.current?.destroy();
      supplyChartRef.current = null;
    };
  }, [supplies]);

  useEffect(() => {
    if (!requestCanvasRef.current) return;
    if (requestChartRef.current) {
      requestChartRef.current.destroy();
    }

    const pendingCount = requests.filter((r) => r.status === 'Pending').length;
    const assignedCount = requests.filter((r) => r.status === 'Assigned').length;
    const completedCount = requests.filter((r) => r.status === 'Completed').length;

    requestChartRef.current = new Chart(requestCanvasRef.current, {
      type: 'doughnut',
      data: {
        labels: ['Pending', 'Assigned / En Route', 'Completed'],
        datasets: [
          {
            data: [pendingCount, assignedCount, completedCount],
            backgroundColor: [
              'rgba(239, 68, 68, 0.85)',
              'rgba(6, 182, 212, 0.85)',
              'rgba(16, 185, 129, 0.85)',
            ],
            borderColor: '#0c172e',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: '#cbd5e1',
              padding: 14,
              font: { size: 11, family: 'Plus Jakarta Sans' },
              boxWidth: 12,
            },
          },
        },
      },
    });

    return () => {
      requestChartRef.current?.destroy();
      requestChartRef.current = null;
    };
  }, [requests]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="glass-panel rounded-xl p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Regional Supply Stock vs. Active Allocations
            </h3>
            <p className="text-xs text-slate-400">
              Live unit quantities summed across regional warehouses
            </p>
          </div>
        </div>
        <div className="h-[220px]">
          <canvas ref={supplyCanvasRef} />
        </div>
      </div>

      <div className="glass-panel rounded-xl p-5">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Relief Request Pipeline
          </h3>
          <p className="text-xs text-slate-400">
            Current mission fulfillment distribution
          </p>
        </div>
        <div className="h-[220px]">
          <canvas ref={requestCanvasRef} />
        </div>
      </div>
    </div>
  );
}
