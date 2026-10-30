import { ulid } from 'ulid';
import type { EventBus } from '@onebridge/shared';
import { calculateNfcOrderPricing, getNfcCatalogueItem } from '@onebridge/shared';
import type { NfcMaterial, NfcDesignFamily, NfcOrderStatus } from '@onebridge/api-contracts';
import type { PaymentGateway } from '../domain/payment-gateway.interface.js';
import { MongoNfcOrderRepository } from '../infrastructure/mongo-nfc-order.repository.js';
import { MongoInvoiceCounterRepository } from '../infrastructure/mongo-invoice-counter.repository.js';
import type { NfcOrderDoc, NfcOrderItemDoc, ShippingAddress, CourierTracking } from '../domain/nfc-order.js';

export interface CreateNfcOrderItemInput {
  seatId: string;
  cardId: string;
  material: NfcMaterial;
  family: NfcDesignFamily;
  proofId: string;
  proofHash: string;
  isReplacement?: boolean;
}

export interface CreateNfcOrderInput {
  items: CreateNfcOrderItemInput[];
  shippingAddress: ShippingAddress;
}

export class NfcOrderService {
  constructor(
    private readonly orderRepo: MongoNfcOrderRepository,
    private readonly counterRepo: MongoInvoiceCounterRepository,
    private readonly eventBus: EventBus,
    private readonly seatValidator?: (tenantId: string, seatId: string) => Promise<boolean>,
    private readonly paymentGateway?: PaymentGateway
  ) {}

  async createOrder(tenantId: string, input: CreateNfcOrderInput): Promise<NfcOrderDoc> {
    if (!input.items || input.items.length === 0) {
      throw new Error('Order must contain at least one card item');
    }

    // Validate seat status if validator provided
    if (this.seatValidator) {
      for (const item of input.items) {
        const isValid = await this.seatValidator(tenantId, item.seatId);
        if (!isValid) {
          throw new Error(`Seat "${item.seatId}" is vacant or employee is offboarded`);
        }
      }
    }

    // Calculate line item pricing and order totals
    const pricing = calculateNfcOrderPricing(input.items);

    const items: NfcOrderItemDoc[] = input.items.map((item) => {
      const cat = getNfcCatalogueItem(item.material);
      const unitPricePaise = item.isReplacement ? cat.replacementPricePaise : cat.unitPricePaise;
      return {
        seatId: item.seatId,
        cardId: item.cardId,
        material: item.material,
        family: item.family,
        proofId: item.proofId,
        proofHash: item.proofHash,
        unitPricePaise,
        isReplacement: item.isReplacement,
      };
    });

    const now = new Date();
    const orderNumber = await this.counterRepo.getNextInvoiceNumber('OB-NFC', now);
    const orderId = ulid();

    const orderDoc: NfcOrderDoc = {
      id: orderId,
      tenantId,
      orderNumber,
      items,
      subtotalPaise: pricing.subtotalPaise,
      discountPaise: pricing.discountPaise,
      taxPaise: pricing.taxPaise,
      totalPaise: pricing.totalPaise,
      shippingAddress: input.shippingAddress,
      status: 'placed',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    await this.orderRepo.create(orderDoc);

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'nfc.order_status_changed',
      version: 1,
      tenantId,
      occurredAt: now.toISOString(),
      correlationId: ulid(),
      payload: {
        orderId,
        orderNumber,
        status: 'placed',
        previousStatus: 'none',
        occurredAt: now.toISOString(),
      },
      aggregateVersion: 1,
    });

    return orderDoc;
  }

  async getOrderById(tenantId: string, orderId: string): Promise<NfcOrderDoc> {
    const order = await this.orderRepo.findById(tenantId, orderId);
    if (!order) {
      throw new Error(`NFC order "${orderId}" not found`);
    }
    return order;
  }

  async listOrders(tenantId: string): Promise<NfcOrderDoc[]> {
    return this.orderRepo.listByTenant(tenantId);
  }

  async approveOrderProofs(tenantId: string, orderId: string): Promise<NfcOrderDoc> {
    const order = await this.getOrderById(tenantId, orderId);

    // Verify all items have approved proof references
    for (const item of order.items) {
      if (!item.proofId || !item.proofHash) {
        throw new Error(`Item for seat ${item.seatId} is missing an approved proof reference.`);
      }
    }

    const now = new Date().toISOString();
    const updated = await this.orderRepo.update(tenantId, orderId, {
      status: 'proof_approved',
    });

    if (!updated) {
      throw new Error(`Failed to update order "${orderId}"`);
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'nfc.order_status_changed',
      version: 1,
      tenantId,
      occurredAt: now,
      correlationId: ulid(),
      payload: {
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        status: 'proof_approved',
        previousStatus: order.status,
        occurredAt: now,
      },
      aggregateVersion: 1,
    });

    return updated;
  }

  async checkoutOrder(
    tenantId: string,
    orderId: string
  ): Promise<{ order: NfcOrderDoc; razorpayOrderId: string }> {
    const order = await this.getOrderById(tenantId, orderId);

    if (order.status !== 'proof_approved') {
      throw new Error(
        `Order cannot be paid before proof approval. Current status: ${order.status}`
      );
    }

    let razorpayOrderId = order.razorpayOrderId;
    if (!razorpayOrderId) {
      if (this.paymentGateway && typeof this.paymentGateway.createOrder === 'function') {
        const pgOrder = await this.paymentGateway.createOrder({
          amount: order.totalPaise,
          currency: 'INR',
          receipt: order.orderNumber,
          notes: { tenantId, orderId: order.id, type: 'nfc_order' },
        });
        razorpayOrderId = pgOrder.id;
      } else {
        razorpayOrderId = `order_${ulid()}`;
      }

      await this.orderRepo.update(tenantId, orderId, { razorpayOrderId });
    }

    return {
      order,
      razorpayOrderId: razorpayOrderId as string,
    };
  }

  async handlePaymentSuccess(
    orderId: string,
    razorpayPaymentId: string,
    invoiceService?: {
      createInvoice: (params: any) => Promise<any>;
    }
  ): Promise<NfcOrderDoc> {
    const order = await this.orderRepo.findByIdGlobal(orderId);
    if (!order) {
      throw new Error(`Order "${orderId}" not found for payment capture`);
    }

    if (order.status === 'printing') {
      return order; // Idempotent
    }

    let invoiceId = order.invoiceId;
    if (!invoiceId && invoiceService) {
      const invoice = await invoiceService.createInvoice({
        tenantId: order.tenantId,
        customerName: order.shippingAddress.recipientName || 'OneBridge Customer',
        customerAddress: `${order.shippingAddress.line1}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.postalCode}`,
        items: [
          {
            description: `Printed NFC Cards - Order ${order.orderNumber} (${order.items.length} units)`,
            hsnSac: '852352', // HSN code for smart cards / NFC RFID
            quantity: order.items.length,
            unitPricePaise: Math.round(order.subtotalPaise / order.items.length),
            amountPaise: order.subtotalPaise - order.discountPaise,
          },
        ],
        status: 'paid',
      });
      invoiceId = invoice.id;
    }

    const now = new Date().toISOString();
    const updated = await this.orderRepo.updateGlobal(orderId, {
      status: 'printing',
      razorpayPaymentId,
      invoiceId,
    });

    if (!updated) {
      throw new Error(`Failed to transition order "${orderId}" to printing`);
    }

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'nfc.order_status_changed',
      version: 1,
      tenantId: updated.tenantId,
      occurredAt: now,
      correlationId: ulid(),
      payload: {
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        status: 'printing',
        previousStatus: order.status,
        occurredAt: now,
      },
      aggregateVersion: 1,
    });

    return updated;
  }
}
