import type { InventoryStatus } from '../../src/schemas/inventory.schema.ts';

export interface LowStockNotificationEvent {
  productId: string;
  sku: string;
  productName: string;
  status: Extract<InventoryStatus, 'low_stock' | 'out_of_stock'>;
  available: number;
  lowStockThreshold: number | null;
  occurredAt: string;
}

export interface LowStockNotificationDispatchResult {
  enabled: false;
  channel: 'none';
  dispatched: false;
  statusMessage: string;
}

export interface LowStockNotificationService {
  getStatus(): {
    enabled: boolean;
    channels: string[];
    statusMessage: string;
  };
  notify(event: LowStockNotificationEvent): Promise<LowStockNotificationDispatchResult>;
}

/**
 * Phase 07 inactive future notification abstraction.
 * Intentionally sends NO email, SMS, WhatsApp, or push alerts until an authorized
 * future notifications phase is explicitly activated.
 */
export class DisabledLowStockNotificationService implements LowStockNotificationService {
  getStatus() {
    return {
      enabled: false,
      channels: [] as string[],
      statusMessage:
        'Automated low-stock alerts (email, SMS, WhatsApp, push) are inactive in Phase 07. Monitor low-stock products directly in the Admin Inventory dashboard.',
    };
  }

  async notify(_event: LowStockNotificationEvent): Promise<LowStockNotificationDispatchResult> {
    return {
      enabled: false,
      channel: 'none',
      dispatched: false,
      statusMessage: 'Low-stock notification dispatch is disabled in Phase 07.',
    };
  }
}
