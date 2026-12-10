import { useMemo, useState } from 'react';
import { Minus, PackagePlus, Plus, Search, X } from 'lucide-react';
import type { PlatformState, StockStatus, SupplyCategory, SupplyItem } from '../types/rescue';

interface SupplyChainViewProps {
  state: PlatformState;
  onUpdateSupply: (
    id: string,
    payload: { quantity?: number; minThreshold?: number; delta?: number }
  ) => Promise<void>;
  onCreateSupply: (payload: Partial<SupplyItem>) => Promise<void>;
}

const CATEGORIES: Array<'All' | SupplyCategory> = [
  'All',
  'Food Packets',
  'Drinking Water',
  'Medical Kits',
  'Emergency Medicines',
  'Rescue Equipment',
];

const WAREHOUSES = [
  { id: 'WH-VJA', name: 'Vijayawada Central Depot', lat: 16.5193, lng: 80.6305 },
  { id: 'WH-GNT', name: 'Guntur Regional Medical Hub', lat: 16.3067, lng: 80.4365 },
  { id: 'WH-ELR', name: 'Eluru Rapid Staging Base', lat: 16.7107, lng: 81.0952 },
  { id: 'WH-VSK', name: 'Visakhapatnam Coastal Hub', lat: 17.6868, lng: 83.2185 },
];

export function SupplyChainView({
  state,
  onUpdateSupply,
  onCreateSupply,
}: SupplyChainViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | SupplyCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StockStatus>('All');
  const [search, setSearch] = useState('');
  const [editingItem, setEditingItem] = useState<SupplyItem | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editThreshold, setEditThreshold] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newForm, setNewForm] = useState({
    name: '',
    category: 'Food Packets' as SupplyCategory,
    warehouseId: 'WH-VJA',
    quantity: '500',
    unit: 'packets',
    minThreshold: '250',
  });

  const filteredSupplies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.supplies.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.warehouseName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [state.supplies, categoryFilter, statusFilter, search]);

  const totals = useMemo(() => {
    return {
      totalAvailable: state.supplies.reduce((s, i) => s + i.quantity, 0),
      totalAllocated: state.supplies.reduce((s, i) => s + i.allocatedQuantity, 0),
      lowOrCritical: state.supplies.filter((i) => i.status !== 'Adequate').length,
    };
  }, [state.supplies]);

  const handleOpenEdit = (item: SupplyItem) => {
    setEditingItem(item);
    setEditQty(String(item.quantity));
    setEditThreshold(String(item.minThreshold));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    await onUpdateSupply(editingItem.id, {
      quantity: Math.max(0, Number(editQty) || 0),
      minThreshold: Math.max(1, Number(editThreshold) || 100),
    });
    setEditingItem(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    const wh = WAREHOUSES.find((w) => w.id === newForm.warehouseId) ?? WAREHOUSES[0];
    await onCreateSupply({
      name: newForm.name,
      category: newForm.category,
      warehouseId: wh.id,
      warehouseName: wh.name,
      warehouseLat: wh.lat,
      warehouseLng: wh.lng,
      quantity: Number(newForm.quantity) || 0,
      unit: newForm.unit,
      minThreshold: Number(newForm.minThreshold) || 100,
    });
    setShowAddModal(false);
    setNewForm({
      name: '',
      category: 'Food Packets',
      warehouseId: 'WH-VJA',
      quantity: '500',
      unit: 'packets',
      minThreshold: '250',
    });
  };

  const statusTextColor: Record<StockStatus, string> = {
    Adequate: 'text-emerald-400',
    'Low Stock': 'text-orange-400',
    'Critical Shortage': 'text-red-400',
  };

  return (
    <div className="space-y-6">
      {/* Top Summary Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Available Warehouse Stock</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {totals.totalAvailable.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">Across 4 regional relief depots</div>
        </div>
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Allocated to Relief Missions</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cyan-300">
            {totals.totalAllocated.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">Reserved & actively in transit</div>
        </div>
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">Shortage Alerts</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-orange-400">
            {totals.lowOrCritical}
          </div>
          <div className="mt-1 text-xs text-slate-400">Items below safety threshold</div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by stock status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | StockStatus)}
            className="rounded-lg border border-slate-700 bg-[#081226] px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="All">All Stock Levels</option>
            <option value="Adequate">Adequate</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Critical Shortage">Critical Shortage</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item or warehouse..."
              className="w-52 rounded-lg border border-slate-700/80 bg-[#081226] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            Add Supply Item
          </button>
        </div>
      </div>

      {/* Supply Inventory Table */}
      <div className="glass-panel rounded-xl p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-3 font-medium">Supply Item</th>
                <th className="pb-3 font-medium">Category</th>
                <th className="pb-3 font-medium">Warehouse</th>
                <th className="pb-3 text-right font-medium">In Stock</th>
                <th className="pb-3 text-right font-medium">Threshold</th>
                <th className="pb-3 text-right font-medium">Allocated</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 text-right font-medium">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSupplies.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/25">
                  <td className="py-3 font-medium text-slate-100">
                    <div>{item.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{item.id}</div>
                  </td>
                  <td className="py-3 text-slate-300">{item.category}</td>
                  <td className="py-3 text-slate-300">{item.warehouseName}</td>
                  <td className="py-3 text-right font-mono font-semibold tabular-nums text-slate-100">
                    {item.quantity.toLocaleString()} {item.unit}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-slate-400">
                    {item.minThreshold.toLocaleString()}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-cyan-300">
                    {item.allocatedQuantity.toLocaleString()}
                  </td>
                  <td className={`py-3 font-medium ${statusTextColor[item.status]}`}>
                    {item.status}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title="Decrease stock by 100"
                        onClick={() => onUpdateSupply(item.id, { delta: -100 })}
                        className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-orange-500/60 hover:text-orange-300"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Restock by +250"
                        onClick={() => onUpdateSupply(item.id, { delta: 250 })}
                        className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300"
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredSupplies.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No inventory records match the current search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Stock Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="glass-panel-elevated w-full max-w-md rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Update Inventory: {editingItem.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">{editingItem.warehouseName}</p>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Quantity ({editingItem.unit})
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Minimum Safety Threshold
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editThreshold}
                  onChange={(e) => setEditThreshold(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Supply Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="glass-panel-elevated w-full max-w-md rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-50">
                Add Supply Inventory Item
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Item Name
                </label>
                <input
                  type="text"
                  required
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  placeholder="e.g., Portable Solar Water Purifiers"
                  className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Category
                  </label>
                  <select
                    value={newForm.category}
                    onChange={(e) =>
                      setNewForm({ ...newForm, category: e.target.value as SupplyCategory })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Warehouse
                  </label>
                  <select
                    value={newForm.warehouseId}
                    onChange={(e) => setNewForm({ ...newForm, warehouseId: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {WAREHOUSES.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newForm.quantity}
                    onChange={(e) => setNewForm({ ...newForm, quantity: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Unit
                  </label>
                  <input
                    type="text"
                    required
                    value={newForm.unit}
                    onChange={(e) => setNewForm({ ...newForm, unit: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Min Threshold
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newForm.minThreshold}
                    onChange={(e) => setNewForm({ ...newForm, minThreshold: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#081226] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Add Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
