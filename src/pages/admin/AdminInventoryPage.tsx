import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  History,
  Info,
  RefreshCw,
  Search,
} from 'lucide-react';
import { formatInrAmount } from '../../config';
import {
  INVENTORY_MOVEMENT_TYPES,
  INVENTORY_STATUSES,
  type InventoryMovementRecord,
  type InventoryMovementType,
  type InventoryStatus,
} from '../../schemas/inventory.schema';
import {
  fetchAdminInventoryList,
  fetchAdminInventoryMovements,
  fetchAdminInventorySummary,
  type AdminInventoryListResponse,
  type AdminInventorySummaryResponse,
} from '../../services/inventoryApi';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

const STATUS_LABELS: Record<InventoryStatus, string> = {
  unconfigured: 'Unconfigured',
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  tracking_disabled: 'Tracking Disabled',
};

const STATUS_BADGE_CLASSES: Record<InventoryStatus, string> = {
  unconfigured: 'border-[#D9C7A7] bg-[#FBF7EF] text-[#8A6B3F]',
  in_stock: 'border-[#C5D5CB] bg-[#F4F8F5] text-[#263D32]',
  low_stock: 'border-[#D9B675] bg-[#FDF6E7] text-[#8A5A12]',
  out_of_stock: 'border-[#E0BABA] bg-[#F9EFEF] text-[#8C2D2D]',
  tracking_disabled: 'border-[#D8D4CC] bg-[#F4F2ED] text-[#5B6066]',
};

const MOVEMENT_TYPE_LABELS: Record<InventoryMovementType, string> = {
  INITIAL_STOCK: 'Initial Stock',
  STOCK_RECEIVED: 'Stock Received',
  STOCK_ADJUSTMENT: 'Adjustment',
  DAMAGE_REMOVAL: 'Damage Removal',
  ORDER_RESERVATION: 'Order Reserve',
  ORDER_RELEASE: 'Order Release',
  ORDER_FULFILMENT: 'Order Fulfilment',
  CORRECTION: 'Correction / Config',
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '—';
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminInventoryPage() {
  const [activeTab, setActiveTab] = useState<'inventory' | 'ledger'>('inventory');

  // Inventory list state
  const [listData, setListData] = useState<AdminInventoryListResponse | null>(null);
  const [summaryMeta, setSummaryMeta] = useState<AdminInventorySummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [trackingFilter, setTrackingFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated_desc');
  const [page, setPage] = useState(1);

  // Movement ledger state
  const [movements, setMovements] = useState<InventoryMovementRecord[]>([]);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerTotalPages, setLedgerTotalPages] = useState(1);
  const [ledgerTotalItems, setLedgerTotalItems] = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerQuery, setLedgerQuery] = useState('');
  const [appliedLedgerQuery, setAppliedLedgerQuery] = useState('');
  const [ledgerType, setLedgerType] = useState('all');
  const [ledgerFrom, setLedgerFrom] = useState('');
  const [ledgerTo, setLedgerTo] = useState('');

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, sumRes] = await Promise.all([
        fetchAdminInventoryList({
          q: appliedQuery || undefined,
          categoryId,
          status: statusFilter,
          tracking: trackingFilter,
          sort: sortBy,
          page,
          pageSize: 20,
        }),
        fetchAdminInventorySummary().catch(() => null),
      ]);
      setListData(invRes);
      if (sumRes) setSummaryMeta(sumRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory records.');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, categoryId, statusFilter, trackingFilter, sortBy, page]);

  const loadLedger = useCallback(async () => {
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const res = await fetchAdminInventoryMovements({
        q: appliedLedgerQuery || undefined,
        movementType: ledgerType,
        fromDate: ledgerFrom || undefined,
        toDate: ledgerTo || undefined,
        page: ledgerPage,
        pageSize: 25,
      });
      setMovements(res.movements);
      setLedgerTotalPages(res.pagination.totalPages);
      setLedgerTotalItems(res.pagination.totalItems);
    } catch (err) {
      setLedgerError(err instanceof Error ? err.message : 'Unable to load movement ledger.');
    } finally {
      setLedgerLoading(false);
    }
  }, [appliedLedgerQuery, ledgerType, ledgerFrom, ledgerTo, ledgerPage]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    if (activeTab === 'ledger') {
      void loadLedger();
    }
  }, [activeTab, loadLedger]);

  const summary = listData?.summary;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="font-mono-tabular text-xs text-[#9E7C4C]">Phase 07 · Inventory Operations</p>
          <h1 className="mt-1.5 font-display text-3xl font-medium text-[#172B3A] sm:text-4xl">
            Inventory & Stock Control
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5B6066]">
            Authoritative stock accounting for VEYORA catalogue products. Available quantity is
            strictly derived as physical on-hand minus reserved units, and every stock mutation
            writes an immutable movement ledger entry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void loadInventory();
              if (activeTab === 'ledger') void loadLedger();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Server-Derived Operational Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Catalogue Products</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#172B3A]">
            {summary ? summary.totalCatalogueProducts : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary
              ? `${summary.inventoryConfiguredCount} configured${summary.inventoryConfiguredPercent !== null ? ` (${summary.inventoryConfiguredPercent}%)` : ''} · ${summary.inventoryUnconfiguredCount} unconfigured`
              : 'Loading summary...'}
          </p>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">In Stock (Tracked)</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#263D32]">
            {summary ? summary.inStockCount : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary ? `${summary.trackingDisabledCount} tracking disabled` : '—'}
          </p>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Low Stock / Out of Stock</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#8A5A12]">
            {summary ? `${summary.lowStockCount} / ${summary.outOfStockCount}` : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            Based on explicit operator thresholds only
          </p>
        </div>

        <div className="border border-[#E2DDD3] bg-white p-5">
          <p className="text-xs text-[#5B6066]">Physical Stock Units (Configured)</p>
          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#172B3A]">
            {summary ? summary.totalPhysicalUnits.toLocaleString('en-IN') : '—'}
          </p>
          <p className="mt-1 text-xs text-[#5B6066]">
            {summary
              ? `${summary.totalReservedUnits.toLocaleString('en-IN')} reserved · ${summary.totalAvailableTrackedUnits.toLocaleString('en-IN')} available`
              : '—'}
          </p>
        </div>
      </div>

      {/* Inactive Notification Policy Notice */}
      {summaryMeta?.notifications && (
        <div className="flex items-start gap-3 border border-[#E2DDD3] bg-white px-4 py-3 text-xs text-[#5B6066]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <div>
            <span className="font-medium text-[#172B3A]">Low-Stock Alert Channels: Inactive</span>
            <span className="mx-1.5">·</span>
            <span>{summaryMeta.notifications.statusMessage}</span>
          </div>
        </div>
      )}

      {/* Low Stock / Out of Stock Attention Strip (real items only) */}
      {summaryMeta && (summaryMeta.lowStockItems.length > 0 || summaryMeta.outOfStockItems.length > 0) && (
        <div className="border border-[#D9B675] bg-[#FDF6E7] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8A5A12]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Attention Required: {summaryMeta.lowStockItems.length} Low Stock ·{' '}
                {summaryMeta.outOfStockItems.length} Out of Stock
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('inventory');
                  setStatusFilter('low_stock');
                  setPage(1);
                }}
                className="text-xs font-medium text-[#172B3A] underline underline-offset-4 cursor-pointer"
              >
                Filter Low Stock
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('inventory');
                  setStatusFilter('out_of_stock');
                  setPage(1);
                }}
                className="text-xs font-medium text-[#8C2D2D] underline underline-offset-4 cursor-pointer"
              >
                Filter Out of Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Primary View Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2DDD3]">
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={cn(
            'inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors cursor-pointer',
            activeTab === 'inventory'
              ? 'border-[#172B3A] text-[#172B3A]'
              : 'border-transparent text-[#5B6066] hover:text-[#172B3A]',
          )}
        >
          <Boxes className="h-4 w-4" aria-hidden="true" />
          Product Inventory
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={cn(
            'inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors cursor-pointer',
            activeTab === 'ledger'
              ? 'border-[#172B3A] text-[#172B3A]'
              : 'border-transparent text-[#5B6066] hover:text-[#172B3A]',
          )}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          Movement Ledger
        </button>
      </div>

      {/* TAB 1: Product Inventory Table */}
      {activeTab === 'inventory' && (
        <div className="space-y-5">
          {/* Filters */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedQuery(searchInput.trim());
              setPage(1);
            }}
            className="grid gap-3 border border-[#E2DDD3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-12"
          >
            <div className="relative lg:col-span-4">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777777]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by product name or SKU..."
                aria-label="Search inventory by product name or SKU"
                className="h-10 w-full border border-[#CCC4B6] bg-white pl-9 pr-3 text-sm text-[#172B3A] focus:border-[#172B3A] focus:outline-none"
              />
            </div>

            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
            >
              <option value="all">All Categories</option>
              {(listData?.categories ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by inventory status"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
            >
              <option value="all">All Statuses</option>
              {INVENTORY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>

            <select
              value={trackingFilter}
              onChange={(e) => {
                setTrackingFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by tracking mode"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
            >
              <option value="all">All Tracking</option>
              <option value="enabled">Tracking Enabled</option>
              <option value="disabled">Tracking Disabled</option>
              <option value="unconfigured">Unconfigured</option>
            </select>

            <div className="flex gap-2 lg:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort inventory"
                className="h-10 min-w-0 flex-1 border border-[#CCC4B6] bg-white px-2.5 text-xs text-[#172B3A]"
              >
                <option value="updated_desc">Recently Updated</option>
                <option value="name_asc">Name A–Z</option>
                <option value="name_desc">Name Z–A</option>
                <option value="available_asc">Lowest Available</option>
                <option value="available_desc">Highest Available</option>
              </select>
              <Button type="submit" variant="primary" size="sm" className="min-h-[40px] px-3">
                Go
              </Button>
            </div>
          </form>

          {/* Loading / Error / Empty / Table */}
          {loading ? (
            <div className="border border-[#E2DDD3] bg-white p-10 text-center text-sm text-[#5B6066]">
              Loading authoritative inventory records...
            </div>
          ) : error ? (
            <div
              role="alert"
              className="border border-[#8C2D2D] bg-[#F9EFEF] p-6 text-sm text-[#8C2D2D]"
            >
              <p className="font-medium">Unable to load inventory</p>
              <p className="mt-1 text-xs">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => void loadInventory()}
              >
                Retry
              </Button>
            </div>
          ) : !listData || listData.items.length === 0 ? (
            <div className="border border-[#E2DDD3] bg-white p-12 text-center">
              <Boxes className="mx-auto h-7 w-7 text-[#9E7C4C]" aria-hidden="true" />
              <h2 className="mt-3 font-display text-2xl font-medium text-[#172B3A]">
                {summary && summary.totalCatalogueProducts === 0
                  ? 'No Catalogue Products Yet'
                  : 'No Matching Inventory Records'}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#5B6066]">
                {summary && summary.totalCatalogueProducts === 0
                  ? 'Create products in the Catalogue first. VEYORA never fabricates placeholder products or dummy stock counts.'
                  : 'Adjust your search query or filters to view other catalogue items.'}
              </p>
              {summary && summary.totalCatalogueProducts === 0 && (
                <Link
                  to="/admin/catalogue/products/new"
                  className="mt-5 inline-flex items-center gap-1.5 border border-[#172B3A] bg-[#172B3A] px-4 py-2 text-xs font-medium text-white"
                >
                  Create Catalogue Product
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto border border-[#E2DDD3] bg-white lg:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[11px] font-semibold text-[#5B6066]">
                      <th className="px-4 py-3">Product & SKU</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">On Hand</th>
                      <th className="px-4 py-3 text-right">Reserved</th>
                      <th className="px-4 py-3 text-right">Available</th>
                      <th className="px-4 py-3 text-right">Threshold</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DDD3]">
                    {listData.items.map((row) => (
                      <tr key={row.productId} className="hover:bg-[#FAF8F4]">
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#172B3A]">{row.productName}</p>
                          <p className="mt-0.5 font-mono-tabular text-[11px] text-[#5B6066]">
                            {row.sku} · {formatInrAmount(row.sellingPrice)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-[#5B6066]">{row.categoryName}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-block border px-2 py-0.5 text-[11px] font-medium',
                              STATUS_BADGE_CLASSES[row.status],
                            )}
                          >
                            {STATUS_LABELS[row.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-tabular text-[#172B3A]">
                          {row.onHand !== null ? row.onHand : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-tabular text-[#5B6066]">
                          {row.reserved !== null ? row.reserved : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-tabular font-semibold text-[#172B3A]">
                          {row.available !== null ? row.available : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-tabular text-[#5B6066]">
                          {row.lowStockThreshold !== null ? row.lowStockThreshold : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-[#5B6066]">
                          {formatDateTime(row.updatedAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            to={`/admin/inventory/${row.productId}`}
                            className="inline-flex items-center gap-1 font-medium text-[#172B3A] underline underline-offset-4 hover:text-[#9E7C4C]"
                          >
                            {row.status === 'unconfigured' ? 'Initialize' : 'Manage'}
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-3 lg:hidden">
                {listData.items.map((row) => (
                  <div
                    key={row.productId}
                    className="border border-[#E2DDD3] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[#172B3A]">{row.productName}</p>
                        <p className="mt-0.5 font-mono-tabular text-xs text-[#5B6066]">
                          {row.sku} · {row.categoryName}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 border px-2 py-0.5 text-[11px] font-medium',
                          STATUS_BADGE_CLASSES[row.status],
                        )}
                      >
                        {STATUS_LABELS[row.status]}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 border-y border-[#E2DDD3] py-2.5 text-xs">
                      <div>
                        <p className="text-[11px] text-[#5B6066]">On Hand</p>
                        <p className="font-mono-tabular font-medium text-[#172B3A]">
                          {row.onHand !== null ? row.onHand : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#5B6066]">Reserved</p>
                        <p className="font-mono-tabular text-[#5B6066]">
                          {row.reserved !== null ? row.reserved : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#5B6066]">Available</p>
                        <p className="font-mono-tabular font-semibold text-[#172B3A]">
                          {row.available !== null ? row.available : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#5B6066]">{formatDateTime(row.updatedAt)}</span>
                      <Link
                        to={`/admin/inventory/${row.productId}`}
                        className="font-medium text-[#172B3A] underline underline-offset-4"
                      >
                        {row.status === 'unconfigured' ? 'Initialize Stock →' : 'Manage Stock →'}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {listData.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between border border-[#E2DDD3] bg-white px-4 py-3 text-xs text-[#5B6066]">
                  <span>
                    Page {listData.pagination.page} of {listData.pagination.totalPages} (
                    {listData.pagination.totalItems} items)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!listData.pagination.hasPrev}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!listData.pagination.hasNext}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: Append-Only Movement Ledger */}
      {activeTab === 'ledger' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedLedgerQuery(ledgerQuery.trim());
              setLedgerPage(1);
            }}
            className="grid gap-3 border border-[#E2DDD3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-12"
          >
            <input
              type="search"
              value={ledgerQuery}
              onChange={(e) => setLedgerQuery(e.target.value)}
              placeholder="Search SKU, product, reason, or order ID..."
              aria-label="Search movement ledger"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-sm text-[#172B3A] lg:col-span-4"
            />
            <select
              value={ledgerType}
              onChange={(e) => {
                setLedgerType(e.target.value);
                setLedgerPage(1);
              }}
              aria-label="Filter by movement type"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-3"
            >
              <option value="all">All Movement Types</option>
              {INVENTORY_MOVEMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {MOVEMENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={ledgerFrom}
              onChange={(e) => {
                setLedgerFrom(e.target.value);
                setLedgerPage(1);
              }}
              aria-label="From date"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
            />
            <input
              type="date"
              value={ledgerTo}
              onChange={(e) => {
                setLedgerTo(e.target.value);
                setLedgerPage(1);
              }}
              aria-label="To date"
              className="h-10 border border-[#CCC4B6] bg-white px-3 text-xs text-[#172B3A] lg:col-span-2"
            />
            <Button type="submit" variant="primary" size="sm" className="min-h-[40px] lg:col-span-1">
              Filter
            </Button>
          </form>

          {ledgerLoading ? (
            <div className="border border-[#E2DDD3] bg-white p-10 text-center text-sm text-[#5B6066]">
              Loading movement audit ledger...
            </div>
          ) : ledgerError ? (
            <div
              role="alert"
              className="border border-[#8C2D2D] bg-[#F9EFEF] p-6 text-sm text-[#8C2D2D]"
            >
              <p className="font-medium">Unable to load movement ledger</p>
              <p className="mt-1 text-xs">{ledgerError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => void loadLedger()}
              >
                Retry
              </Button>
            </div>
          ) : movements.length === 0 ? (
            <div className="border border-[#E2DDD3] bg-white p-12 text-center">
              <History className="mx-auto h-7 w-7 text-[#9E7C4C]" aria-hidden="true" />
              <h2 className="mt-3 font-display text-2xl font-medium text-[#172B3A]">
                No Inventory Movements Recorded
              </h2>
              <p className="mx-auto mt-2 max-w-md text-xs text-[#5B6066]">
                Every stock initialization, receipt, adjustment, reservation, release, and
                fulfilment action appends an immutable audit record here.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-[#E2DDD3] bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[11px] font-semibold text-[#5B6066]">
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Product & SKU</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Delta</th>
                      <th className="px-4 py-3 text-right">On Hand</th>
                      <th className="px-4 py-3 text-right">Reserved</th>
                      <th className="px-4 py-3">Reason & Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DDD3]">
                    {movements.map((mov) => (
                      <tr key={mov.movementId} className="hover:bg-[#FAF8F4]">
                        <td className="whitespace-nowrap px-4 py-3 text-[#5B6066]">
                          {formatDateTime(mov.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/admin/inventory/${mov.productId}`}
                            className="font-medium text-[#172B3A] hover:underline"
                          >
                            {mov.productNameSnapshot}
                          </Link>
                          <p className="font-mono-tabular text-[11px] text-[#5B6066]">
                            {mov.skuSnapshot}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-[#172B3A]">
                          {MOVEMENT_TYPE_LABELS[mov.movementType]}
                        </td>
                        <td
                          className={cn(
                            'whitespace-nowrap px-4 py-3 text-right font-mono-tabular font-semibold',
                            mov.quantityDelta > 0
                              ? 'text-[#263D32]'
                              : mov.quantityDelta < 0
                                ? 'text-[#8C2D2D]'
                                : 'text-[#5B6066]',
                          )}
                        >
                          {mov.quantityDelta > 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono-tabular text-[#172B3A]">
                          {mov.onHandBefore} → {mov.onHandAfter}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono-tabular text-[#5B6066]">
                          {mov.reservedBefore} → {mov.reservedAfter}
                        </td>
                        <td className="px-4 py-3 text-[#5B6066]">
                          <p className="text-[#202326]">{mov.reason}</p>
                          <p className="mt-0.5 font-mono-tabular text-[11px]">
                            {mov.referenceType}
                            {mov.referenceId ? ` · ${mov.referenceId}` : ''} · actor:{' '}
                            {mov.actorUid.slice(0, 10)}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {ledgerTotalPages > 1 && (
                <div className="flex items-center justify-between border border-[#E2DDD3] bg-white px-4 py-3 text-xs text-[#5B6066]">
                  <span>
                    Page {ledgerPage} of {ledgerTotalPages} ({ledgerTotalItems} entries)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={ledgerPage <= 1}
                      onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={ledgerPage >= ledgerTotalPages}
                      onClick={() => setLedgerPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
