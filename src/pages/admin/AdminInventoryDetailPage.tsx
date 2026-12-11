import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Lock,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { formatInrAmount } from '../../config';
import { useAuth } from '../../context/AuthContext';
import type {
  InventoryMovementRecord,
  InventoryStatus,
} from '../../schemas/inventory.schema';
import {
  adjustProductStock,
  createClientIdempotencyKey,
  fetchAdminInventoryDetail,
  initializeProductInventory,
  receiveProductStock,
  updateProductInventoryTracking,
  type AdminInventoryDetailResponse,
} from '../../services/inventoryApi';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

type PendingConfirmation =
  | {
      kind: 'initialize';
      title: string;
      summaryLines: string[];
      payload: {
        initialQuantity: number;
        lowStockThreshold: number | null;
        trackingEnabled: boolean;
        reason: string;
      };
    }
  | {
      kind: 'receive';
      title: string;
      summaryLines: string[];
      payload: {
        quantity: number;
        reason: string;
        referenceId: string | null;
      };
    }
  | {
      kind: 'adjust';
      title: string;
      summaryLines: string[];
      payload: {
        movementType: 'STOCK_ADJUSTMENT' | 'DAMAGE_REMOVAL' | 'CORRECTION';
        quantityDelta: number;
        reason: string;
        referenceType: 'manual' | 'physical_count' | 'damage_report';
        referenceId: string | null;
      };
    }
  | {
      kind: 'tracking';
      title: string;
      summaryLines: string[];
      payload: {
        trackingEnabled: boolean;
        lowStockThreshold: number | null;
        reason: string;
      };
    };

const STATUS_LABELS: Record<InventoryStatus, string> = {
  unconfigured: 'Unconfigured',
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  tracking_disabled: 'Tracking Disabled',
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

export function AdminInventoryDetailPage() {
  const { productId = '' } = useParams<{ productId: string }>();
  const { verifiedSession } = useAuth();
  const isStrictAdmin = verifiedSession?.role === 'admin';

  const [detail, setDetail] = useState<AdminInventoryDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Initialize form
  const [initQty, setInitQty] = useState('0');
  const [initThreshold, setInitThreshold] = useState('');
  const [initTracking, setInitTracking] = useState(true);
  const [initReason, setInitReason] = useState('');

  // Receive form
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveRef, setReceiveRef] = useState('');
  const [receiveReason, setReceiveReason] = useState('');

  // Adjust form
  const [adjustType, setAdjustType] = useState<'STOCK_ADJUSTMENT' | 'DAMAGE_REMOVAL' | 'CORRECTION'>(
    'STOCK_ADJUSTMENT',
  );
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustRefType, setAdjustRefType] = useState<'manual' | 'physical_count' | 'damage_report'>(
    'manual',
  );
  const [adjustRef, setAdjustRef] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  // Tracking & threshold form
  const [trackingEnabledInput, setTrackingEnabledInput] = useState(true);
  const [thresholdInput, setThresholdInput] = useState('');
  const [trackingReason, setTrackingReason] = useState('');

  // Explicit confirmation modal state
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminInventoryDetail(productId);
      setDetail(res);
      if (res.inventory) {
        setTrackingEnabledInput(res.inventory.trackingEnabled);
        setThresholdInput(
          res.inventory.lowStockThreshold !== null ? String(res.inventory.lowStockThreshold) : '',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load product inventory detail.');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const executeConfirmedMutation = async () => {
    if (!pendingConfirm || submitting) return;
    setSubmitting(true);
    setMutationError(null);
    setSuccessMsg(null);

    try {
      if (pendingConfirm.kind === 'initialize') {
        const res = await initializeProductInventory(productId, {
          ...pendingConfirm.payload,
          idempotencyKey: createClientIdempotencyKey('init'),
        });
        setSuccessMsg(
          `Inventory initialized to ${res.inventory.onHand} physical unit(s) (ledger entry ${res.movement.movementId}).`,
        );
        setInitReason('');
      } else if (pendingConfirm.kind === 'receive') {
        const res = await receiveProductStock(productId, {
          ...pendingConfirm.payload,
          idempotencyKey: createClientIdempotencyKey('recv'),
        });
        setSuccessMsg(
          `Received +${pendingConfirm.payload.quantity} unit(s). New available stock: ${res.inventory.available}.`,
        );
        setReceiveQty('');
        setReceiveRef('');
        setReceiveReason('');
      } else if (pendingConfirm.kind === 'adjust') {
        const res = await adjustProductStock(productId, {
          ...pendingConfirm.payload,
          idempotencyKey: createClientIdempotencyKey('adj'),
        });
        setSuccessMsg(
          `Stock adjustment recorded (${pendingConfirm.payload.quantityDelta > 0 ? '+' : ''}${pendingConfirm.payload.quantityDelta}). New on-hand: ${res.inventory.onHand}.`,
        );
        setAdjustDelta('');
        setAdjustRef('');
        setAdjustReason('');
      } else if (pendingConfirm.kind === 'tracking') {
        const res = await updateProductInventoryTracking(productId, {
          ...pendingConfirm.payload,
          idempotencyKey: createClientIdempotencyKey('trk'),
        });
        setSuccessMsg(
          `Inventory policy updated (tracking: ${res.inventory.trackingEnabled ? 'enabled' : 'disabled'}, threshold: ${res.inventory.lowStockThreshold ?? 'not set'}).`,
        );
        setTrackingReason('');
      }

      setPendingConfirm(null);
      await loadDetail();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Inventory mutation failed.');
      setPendingConfirm(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="border border-[#E2DDD3] bg-white p-10 text-center text-sm text-[#5B6066]">
        Loading product inventory record...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/inventory"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B3A] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Inventory
        </Link>
        <div role="alert" className="border border-[#8C2D2D] bg-[#F9EFEF] p-6 text-sm text-[#8C2D2D]">
          <p className="font-medium">Unable to load inventory detail</p>
          <p className="mt-1 text-xs">{error ?? 'Product not found.'}</p>
          <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => void loadDetail()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const { product, categoryName, inventory, status, movements } = detail;

  return (
    <div className="space-y-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD3] pb-5">
        <div>
          <Link
            to="/admin/inventory"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6066] hover:text-[#172B3A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Inventory Dashboard
          </Link>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#172B3A]">
            {product.name}
          </h1>
          <p className="mt-1 font-mono-tabular text-xs text-[#5B6066]">
            SKU: {product.sku} · {categoryName} · {formatInrAmount(product.sellingPrice)} · Catalogue:{' '}
            {product.status}
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => void loadDetail()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 border border-[#C5D5CB] bg-[#F4F8F5] px-4 py-3 text-xs text-[#263D32]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {mutationError && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[#8C2D2D] bg-[#F9EFEF] px-4 py-3 text-xs text-[#8C2D2D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{mutationError}</span>
        </div>
      )}

      {/* Current Authoritative Balance */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Inventory State</p>
          <p className="mt-1.5 text-sm font-semibold text-[#172B3A]">{STATUS_LABELS[status]}</p>
          <p className="mt-1 font-mono-tabular text-[11px] text-[#5B6066]">
            {inventory ? `v${inventory.version}` : 'Not initialized'}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">On Hand (Physical)</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-medium text-[#172B3A]">
            {inventory ? inventory.onHand : '—'}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Reserved (Orders)</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-medium text-[#8A6B3F]">
            {inventory ? inventory.reserved : '—'}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Available (Derived)</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#263D32]">
            {inventory ? inventory.available : '—'}
          </p>
        </div>
        <div className="border border-[#E2DDD3] bg-white p-4">
          <p className="text-[11px] text-[#5B6066]">Low-Stock Threshold</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-medium text-[#172B3A]">
            {inventory && inventory.lowStockThreshold !== null ? inventory.lowStockThreshold : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[#5B6066]">
            {inventory ? (inventory.trackingEnabled ? 'Tracking on' : 'Tracking off') : 'Unconfigured'}
          </p>
        </div>
      </div>

      {/* Role-Based Read-Only Banner for Editor / Support */}
      {!isStrictAdmin ? (
        <div className="flex items-start gap-3 border border-[#E2DDD3] bg-white p-5 text-xs text-[#5B6066]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
          <div>
            <p className="font-medium text-[#172B3A]">Read-Only Inventory Access</p>
            <p className="mt-1">
              Your verified role (<span className="font-mono-tabular">{verifiedSession?.role}</span>)
              can view stock levels and movement history, but stock mutations require a strict{' '}
              <span className="font-mono-tabular">admin</span> claim.
            </p>
          </div>
        </div>
      ) : !inventory ? (
        /* Unconfigured -> Explicit Initialization Form */
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMutationError(null);
            const qty = Number(initQty);
            const threshold = initThreshold.trim() === '' ? null : Number(initThreshold);
            if (!Number.isInteger(qty) || qty < 0) {
              setMutationError('Initial stock quantity must be a whole number (0 or greater).');
              return;
            }
            if (threshold !== null && (!Number.isInteger(threshold) || threshold < 0)) {
              setMutationError('Low-stock threshold must be a whole number (0 or greater) or blank.');
              return;
            }
            if (initReason.trim().length < 3) {
              setMutationError('Enter a clear operational reason (at least 3 characters).');
              return;
            }
            setPendingConfirm({
              kind: 'initialize',
              title: 'Confirm Initial Stock Configuration',
              summaryLines: [
                `Product: ${product.name} (${product.sku})`,
                `Initial physical on-hand stock: ${qty} unit(s)`,
                `Stock tracking: ${initTracking ? 'Enabled' : 'Disabled'}`,
                `Low-stock threshold: ${threshold !== null ? threshold : 'Not configured'}`,
                `Reason: ${initReason.trim()}`,
              ],
              payload: {
                initialQuantity: qty,
                lowStockThreshold: threshold,
                trackingEnabled: initTracking,
                reason: initReason.trim(),
              },
            });
          }}
          className="border border-[#E2DDD3] bg-white p-6 space-y-5"
        >
          <div>
            <p className="font-mono-tabular text-xs text-[#9E7C4C]">Unconfigured Inventory</p>
            <h2 className="mt-1 font-display text-2xl font-medium text-[#172B3A]">
              Initialize Authoritative Stock Record
            </h2>
            <p className="mt-1 text-xs text-[#5B6066]">
              This product does not yet have an inventory record. Configure its initial physical
              count explicitly — VEYORA never assumes zero or unlimited stock automatically.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#172B3A]">
                Initial Physical Quantity *
              </label>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={initQty}
                onChange={(e) => setInitQty(e.target.value)}
                className="mt-1.5 h-10 w-full border border-[#CCC4B6] px-3 font-mono-tabular text-sm text-[#172B3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]">
                Low-Stock Threshold (Optional)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                placeholder="Leave blank if unset"
                value={initThreshold}
                onChange={(e) => setInitThreshold(e.target.value)}
                className="mt-1.5 h-10 w-full border border-[#CCC4B6] px-3 font-mono-tabular text-sm text-[#172B3A]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#172B3A]">
            <input
              type="checkbox"
              checked={initTracking}
              onChange={(e) => setInitTracking(e.target.checked)}
              className="h-4 w-4 accent-[#172B3A]"
            />
            <span>Enable tracked inventory control for checkout and availability</span>
          </label>

          <div>
            <label className="block text-xs font-medium text-[#172B3A]">
              Operational Reason *
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={300}
              placeholder="e.g. Initial physical warehouse count verified on intake"
              value={initReason}
              onChange={(e) => setInitReason(e.target.value)}
              className="mt-1.5 h-10 w-full border border-[#CCC4B6] px-3 text-sm text-[#172B3A]"
            />
          </div>

          <Button type="submit" variant="primary" disabled={submitting}>
            Review & Confirm Initial Stock
          </Button>
        </form>
      ) : (
        /* Configured -> Controlled Stock Operations Grid */
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Form 1: Receive Stock */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMutationError(null);
              const qty = Number(receiveQty);
              if (!Number.isInteger(qty) || qty < 1) {
                setMutationError('Received quantity must be a positive whole number.');
                return;
              }
              if (receiveReason.trim().length < 3) {
                setMutationError('Enter a reason for this stock receipt (at least 3 characters).');
                return;
              }
              setPendingConfirm({
                kind: 'receive',
                title: 'Confirm Stock Receipt',
                summaryLines: [
                  `Product: ${product.name} (${product.sku})`,
                  `Receipt quantity: +${qty} unit(s)`,
                  `On hand: ${inventory.onHand} → ${inventory.onHand + qty}`,
                  `Available: ${inventory.available} → ${inventory.available + qty}`,
                  `Reason: ${receiveReason.trim()}`,
                ],
                payload: {
                  quantity: qty,
                  reason: receiveReason.trim(),
                  referenceId: receiveRef.trim() || null,
                },
              });
            }}
            className="border border-[#E2DDD3] bg-white p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">Receive Stock</h2>
              <p className="mt-1 text-xs text-[#5B6066]">
                Record verified incoming stock additions. Appends a STOCK_RECEIVED ledger entry.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">Quantity Added *</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={receiveQty}
                  onChange={(e) => setReceiveQty(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">
                  Reference ID (Optional)
                </label>
                <input
                  type="text"
                  maxLength={128}
                  placeholder="PO / GRN reference"
                  value={receiveRef}
                  onChange={(e) => setReceiveRef(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]">Reason *</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={300}
                placeholder="e.g. Restock batch received and inspected"
                value={receiveReason}
                onChange={(e) => setReceiveReason(e.target.value)}
                className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
              />
            </div>
            <Button type="submit" variant="primary" size="sm" disabled={submitting}>
              Review Stock Receipt
            </Button>
          </form>

          {/* Form 2: Controlled Adjustment / Damage Removal / Correction */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMutationError(null);
              const delta = Number(adjustDelta);
              if (!Number.isInteger(delta) || delta === 0) {
                setMutationError('Adjustment delta must be a non-zero whole number.');
                return;
              }
              if (adjustType === 'DAMAGE_REMOVAL' && delta > 0) {
                setMutationError('Damage removal must use a negative quantity delta (e.g. -2).');
                return;
              }
              const nextOnHand = inventory.onHand + delta;
              if (nextOnHand < 0) {
                setMutationError('Adjustment would cause negative physical stock.');
                return;
              }
              if (nextOnHand < inventory.reserved) {
                setMutationError(
                  `Adjustment cannot reduce on-hand stock below active reserved count (${inventory.reserved}).`,
                );
                return;
              }
              if (adjustReason.trim().length < 3) {
                setMutationError('Provide a clear operational reason (at least 3 characters).');
                return;
              }
              setPendingConfirm({
                kind: 'adjust',
                title: `Confirm ${adjustType.replace('_', ' ')}`,
                summaryLines: [
                  `Product: ${product.name} (${product.sku})`,
                  `Movement type: ${adjustType}`,
                  `Quantity delta: ${delta > 0 ? `+${delta}` : delta} unit(s)`,
                  `On hand: ${inventory.onHand} → ${nextOnHand}`,
                  `Reserved: ${inventory.reserved} (unchanged)`,
                  `Available: ${inventory.available} → ${nextOnHand - inventory.reserved}`,
                  `Reason: ${adjustReason.trim()}`,
                ],
                payload: {
                  movementType: adjustType,
                  quantityDelta: delta,
                  reason: adjustReason.trim(),
                  referenceType:
                    adjustType === 'DAMAGE_REMOVAL' ? 'damage_report' : adjustRefType,
                  referenceId: adjustRef.trim() || null,
                },
              });
            }}
            className="border border-[#E2DDD3] bg-white p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Controlled Adjustment
              </h2>
              <p className="mt-1 text-xs text-[#5B6066]">
                Reconcile physical counts, damage removals, or corrections. Cannot drop below
                reserved stock ({inventory.reserved}).
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">Adjustment Type *</label>
                <select
                  value={adjustType}
                  onChange={(e) =>
                    setAdjustType(
                      e.target.value as 'STOCK_ADJUSTMENT' | 'DAMAGE_REMOVAL' | 'CORRECTION',
                    )
                  }
                  className="mt-1 h-10 w-full border border-[#CCC4B6] bg-white px-2.5 text-xs text-[#172B3A]"
                >
                  <option value="STOCK_ADJUSTMENT">Stock Adjustment (+/-)</option>
                  <option value="DAMAGE_REMOVAL">Damage Removal (-)</option>
                  <option value="CORRECTION">Count Correction (+/-)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">
                  Quantity Delta *
                </label>
                <input
                  type="number"
                  step={1}
                  required
                  placeholder={adjustType === 'DAMAGE_REMOVAL' ? 'e.g. -2' : 'e.g. -1 or 5'}
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 font-mono-tabular text-sm"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">Reference Type</label>
                <select
                  value={adjustType === 'DAMAGE_REMOVAL' ? 'damage_report' : adjustRefType}
                  disabled={adjustType === 'DAMAGE_REMOVAL'}
                  onChange={(e) =>
                    setAdjustRefType(
                      e.target.value as 'manual' | 'physical_count' | 'damage_report',
                    )
                  }
                  className="mt-1 h-10 w-full border border-[#CCC4B6] bg-white px-2.5 text-xs text-[#172B3A] disabled:opacity-60"
                >
                  <option value="manual">Manual</option>
                  <option value="physical_count">Physical Count</option>
                  <option value="damage_report">Damage Report</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">
                  Reference ID (Optional)
                </label>
                <input
                  type="text"
                  maxLength={128}
                  placeholder="Audit or incident ID"
                  value={adjustRef}
                  onChange={(e) => setAdjustRef(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]">Reason *</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={300}
                placeholder="Required explanation for audit ledger"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
              />
            </div>
            <Button type="submit" variant="outline" size="sm" disabled={submitting}>
              Review Stock Adjustment
            </Button>
          </form>

          {/* Form 3: Tracking & Low-Stock Threshold Configuration */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMutationError(null);
              const parsedThreshold =
                thresholdInput.trim() === '' ? null : Number(thresholdInput);
              if (
                parsedThreshold !== null &&
                (!Number.isInteger(parsedThreshold) || parsedThreshold < 0)
              ) {
                setMutationError(
                  'Low-stock threshold must be a whole number (0 or greater) or blank.',
                );
                return;
              }
              if (!trackingEnabledInput && inventory.reserved > 0) {
                setMutationError(
                  `Cannot disable stock tracking while ${inventory.reserved} unit(s) are reserved for active orders.`,
                );
                return;
              }
              if (trackingReason.trim().length < 3) {
                setMutationError('Provide a reason for changing tracking or threshold policy.');
                return;
              }
              setPendingConfirm({
                kind: 'tracking',
                title: 'Confirm Tracking & Threshold Policy Update',
                summaryLines: [
                  `Product: ${product.name} (${product.sku})`,
                  `Tracking enabled: ${inventory.trackingEnabled ? 'Yes' : 'No'} → ${trackingEnabledInput ? 'Yes' : 'No'}`,
                  `Low-stock threshold: ${inventory.lowStockThreshold ?? 'Not set'} → ${parsedThreshold ?? 'Not set'}`,
                  `Reason: ${trackingReason.trim()}`,
                ],
                payload: {
                  trackingEnabled: trackingEnabledInput,
                  lowStockThreshold: parsedThreshold,
                  reason: trackingReason.trim(),
                },
              });
            }}
            className="border border-[#E2DDD3] bg-white p-6 space-y-4 lg:col-span-2"
          >
            <div>
              <h2 className="font-display text-2xl font-medium text-[#172B3A]">
                Tracking & Low-Stock Threshold Policy
              </h2>
              <p className="mt-1 text-xs text-[#5B6066]">
                Configure whether stock tracking is active and define an explicit low-stock
                threshold. Tracking cannot be disabled while reserved units exist.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex items-center">
                <label className="flex items-center gap-2.5 text-xs text-[#172B3A]">
                  <input
                    type="checkbox"
                    checked={trackingEnabledInput}
                    disabled={inventory.reserved > 0 && trackingEnabledInput}
                    onChange={(e) => setTrackingEnabledInput(e.target.checked)}
                    className="h-4 w-4 accent-[#172B3A]"
                  />
                  <span>
                    Inventory tracking enabled
                    {inventory.reserved > 0 && ' (locked while reserved > 0)'}
                  </span>
                </label>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">
                  Low-Stock Threshold (blank = unset)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Unset"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]">Reason *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={300}
                  placeholder="Policy update reason"
                  value={trackingReason}
                  onChange={(e) => setTrackingReason(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#CCC4B6] px-3 text-sm"
                />
              </div>
            </div>
            <Button type="submit" variant="outline" size="sm" disabled={submitting}>
              Review Policy Update
            </Button>
          </form>
        </div>
      )}

      {/* Product Movement History */}
      <div className="border border-[#E2DDD3] bg-white">
        <div className="border-b border-[#E2DDD3] px-5 py-4">
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            Product Movement History
          </h2>
          <p className="mt-0.5 text-xs text-[#5B6066]">
            Immutable append-only audit log for {product.sku}.
          </p>
        </div>

        {movements.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-[#5B6066]">
            No movements recorded for this product yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD3] bg-[#F6F4EF] text-[11px] font-semibold text-[#5B6066]">
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Delta</th>
                  <th className="px-4 py-2.5 text-right">On Hand</th>
                  <th className="px-4 py-2.5 text-right">Reserved</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD3]">
                {movements.map((mov: InventoryMovementRecord) => (
                  <tr key={mov.movementId}>
                    <td className="whitespace-nowrap px-4 py-3 text-[#5B6066]">
                      {formatDateTime(mov.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#172B3A]">
                      {mov.movementType}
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
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono-tabular">
                      {mov.onHandBefore} → {mov.onHandAfter}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono-tabular text-[#5B6066]">
                      {mov.reservedBefore} → {mov.reservedAfter}
                    </td>
                    <td className="px-4 py-3 text-[#202326]">
                      {mov.reason}
                      {mov.referenceId && (
                        <span className="ml-1.5 font-mono-tabular text-[11px] text-[#5B6066]">
                          ({mov.referenceId})
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-[11px] text-[#5B6066]">
                      {mov.actorUid.slice(0, 12)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-inventory-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/60 p-4"
        >
          <div className="w-full max-w-md border border-[#E2DDD3] bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7C4C]" aria-hidden="true" />
              <div>
                <h3
                  id="confirm-inventory-modal-title"
                  className="font-display text-2xl font-medium text-[#172B3A]"
                >
                  {pendingConfirm.title}
                </h3>
                <p className="mt-1 text-xs text-[#5B6066]">
                  This change updates authoritative stock and appends an immutable ledger entry.
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-1.5 border border-[#E2DDD3] bg-[#F6F4EF] p-3.5 text-xs text-[#172B3A]">
              {pendingConfirm.summaryLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => setPendingConfirm(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={submitting}
                onClick={() => void executeConfirmedMutation()}
              >
                {submitting ? 'Committing...' : 'Confirm & Commit'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
