import { ulid } from 'ulid';
import { EventBus, getPlanLimits } from '@onebridge/shared';
import type { PaymentGateway } from '../domain/payment-gateway.interface.js';
import { MongoSubscriptionRepository } from '../infrastructure/mongo-subscription.repository.js';
import { MongoTransactionRepository } from '../infrastructure/mongo-transaction.repository.js';
import type { SubscriptionStatus, PaymentTransactionDoc } from '../domain/subscription.js';
import type { NfcOrderService } from './nfc-order.service.js';
import type { InvoiceService } from './invoice.service.js';

export interface WebhookResult {
  status: 'processed' | 'duplicate' | 'ignored_out_of_order' | 'ignored_unrecognized';
  eventId?: string;
  subscriptionId?: string;
}

export class WebhookService {
  constructor(
    private readonly subRepo: MongoSubscriptionRepository,
    private readonly txRepo: MongoTransactionRepository,
    private readonly gateway: PaymentGateway,
    private readonly eventBus: EventBus,
    private readonly webhookSecret: string,
    private readonly nfcOrderService?: NfcOrderService,
    private readonly invoiceService?: InvoiceService
  ) {}

  async handleWebhook(
    rawBody: string,
    signature: string,
    providedEventId?: string
  ): Promise<WebhookResult> {
    const isValid = this.gateway.verifyWebhookSignature(rawBody, signature, this.webhookSecret);
    if (!isValid) {
      throw new Error('Invalid webhook signature');
    }

    const payload = JSON.parse(rawBody);
    const eventId = providedEventId || payload.id || `evt_${ulid()}`;
    const eventType: string = payload.event || '';

    // 1. Idempotency check via payment_transactions collection
    const existingTx = await this.txRepo.findByEventId(eventId);
    if (existingTx) {
      return { status: 'duplicate', eventId };
    }

    // Check if this is an NFC card order payment event
    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const nfcOrderId = paymentEntity?.notes?.orderId || orderEntity?.notes?.orderId;
    const nfcType = paymentEntity?.notes?.type || orderEntity?.notes?.type;

    if (nfcType === 'nfc_order' && nfcOrderId && this.nfcOrderService) {
      const paymentId = paymentEntity?.id || `pay_${ulid()}`;
      const tenantId = paymentEntity?.notes?.tenantId || orderEntity?.notes?.tenantId || 'unknown';

      await this.nfcOrderService.handlePaymentSuccess(
        nfcOrderId,
        paymentId,
        this.invoiceService
      );

      const txDoc: PaymentTransactionDoc = {
        id: `tx_${ulid()}`,
        tenantId,
        gatewayPaymentId: paymentId,
        gatewayOrderId: orderEntity?.id || paymentEntity?.order_id,
        eventId,
        eventType,
        amountPaise: paymentEntity?.amount || 0,
        status: 'captured',
        rawPayload: payload,
        createdAt: new Date(),
        processedAt: new Date(),
      };
      await this.txRepo.save(txDoc);

      return { status: 'processed', eventId };
    }

    const subEntity = payload.payload?.subscription?.entity;
    const gatewaySubId: string | undefined = subEntity?.id;

    if (!gatewaySubId) {
      return { status: 'ignored_unrecognized', eventId };
    }

    const sub = await this.subRepo.findByGatewaySubscriptionId(gatewaySubId);
    if (!sub) {
      return { status: 'ignored_unrecognized', eventId };
    }

    // 2. Out-of-order rejection
    const eventCreatedSec: number = payload.created_at || Math.floor(Date.now() / 1000);
    const eventCreatedMs = eventCreatedSec * 1000;
    if (eventCreatedMs < sub.updatedAt.getTime() - 1000) {
      return { status: 'ignored_out_of_order', eventId, subscriptionId: sub.id };
    }

    // 3. Status mapping
    let newStatus: SubscriptionStatus = sub.status;
    if (eventType === 'subscription.authenticated') {
      newStatus = 'authenticated';
    } else if (eventType === 'subscription.activated') {
      newStatus = 'active';
    } else if (eventType === 'subscription.charged') {
      newStatus = 'active';
      if (subEntity.current_end) {
        sub.currentPeriodEnd = new Date(subEntity.current_end * 1000);
      }
    } else if (eventType === 'subscription.halted') {
      newStatus = 'past_due';
    } else if (eventType === 'subscription.cancelled') {
      newStatus = 'cancelled';
      sub.cancelledAt = new Date();
    }

    const previousStatus = sub.status;
    sub.status = newStatus;
    sub.updatedAt = new Date();
    await this.subRepo.save(sub);

    // 4. Record transaction for deduplication and audit
    const txDoc: PaymentTransactionDoc = {
      id: `tx_${ulid()}`,
      tenantId: sub.tenantId,
      gatewaySubscriptionId: gatewaySubId,
      gatewayPaymentId: payload.payload?.payment?.entity?.id,
      gatewayOrderId: payload.payload?.order?.entity?.id,
      eventId,
      eventType,
      amountPaise: payload.payload?.payment?.entity?.amount || sub.seats * sub.pricePerSeatPaise,
      status: 'captured',
      rawPayload: payload,
      createdAt: new Date(),
      processedAt: new Date(),
    };
    await this.txRepo.save(txDoc);

    // 5. Emit domain events
    await this.eventBus.publish({
      type: 'subscription.status_changed',
      tenantId: sub.tenantId,
      subscriptionId: sub.id,
      plan: sub.plan,
      status: newStatus,
      previousStatus,
      seats: sub.seats,
      occurredAt: new Date().toISOString(),
    });

    if (newStatus === 'active') {
      await this.eventBus.publish({
        type: 'plan_limits.changed',
        tenantId: sub.tenantId,
        plan: sub.plan,
        limits: getPlanLimits(sub.plan),
        seats: sub.seats,
        effectiveAt: new Date().toISOString(),
      });
    }

    return { status: 'processed', eventId, subscriptionId: sub.id };
  }
}
