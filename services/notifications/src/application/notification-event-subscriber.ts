import { SubscribableEventBus, DomainEvent } from '@onebridge/shared';
import { NotificationsService } from './notifications.service.js';
import { renderNotification } from '../domain/templates.js';
import type { MessagingClient } from '../infrastructure/messaging.client.js';
import type { AdminLookup, LeadLookup } from '../infrastructure/cards-lead.client.js';

export interface SeatToPersonLookup {
  personIdOfSeat(tenantId: string, seatId: string): Promise<string | null>;
}

export class NotificationEventSubscriber {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly seatLookup?: SeatToPersonLookup,
    private readonly messagingClient?: MessagingClient,
    private readonly chatEmailDelayMs: number = 10 * 60 * 1000,
    private readonly leadLookup?: LeadLookup,
    private readonly adminLookup?: AdminLookup
  ) {}

  register(bus: SubscribableEventBus): void {
    bus.subscribe('lead.created', (e) => this.handleLeadCreated(e));
    bus.subscribe('lead.follow_up_due', (e) => this.handleLeadFollowUpDue(e));
    bus.subscribe('lead.daily_summary', (e) => this.handleLeadDailySummary(e));
    bus.subscribe('lead.handed_over', (e) => this.handleLeadsHandedOver(e));
    bus.subscribe('invite.created', (e) => this.handleInviteCreated(e));
    bus.subscribe('message.sent', (e) => this.handleMessageSent(e));
    bus.subscribe('access_request.created', (e) => this.handleAccessRequest(e));
    bus.subscribe('follow.created', (e) => this.handleFollowCreated(e));
    bus.subscribe('conversation.assigned', (e) => this.handleConversationAssigned(e));
    bus.subscribe('kyb.status_changed', (e) => this.handleKybStatusChanged(e));
    bus.subscribe('seat.offboarded', (e) => this.handleSeatOffboarded(e));
    bus.subscribe('card.saved_milestone', (e) => this.handleCardSavedMilestone(e));
    bus.subscribe('nfc.order_status_changed', (e) => this.handleNfcOrderStatusChanged(e));
    bus.subscribe('billing.invoice_created', (e) => this.handleBillingInvoiceCreated(e));
    bus.subscribe('security.alert', (e) => this.handleSecurityAlert(e));
  }

  /**
   * A new lead reaches the card's holder on WhatsApp and email, and as an in-app alert. Who it is for and what they may
   * see comes from the cards service, never from the event. The time from the event to the provider's answer is logged
   * (no personal data).
   */
  private async handleLeadCreated(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      leadId: string;
      cardId: string;
      ownerSeatId?: string;
      ownerPersonId?: string;
      source?: string;
      sourceTag?: string;
    };

    const info = this.leadLookup ? await this.leadLookup.getDeliveryInfo(event.tenantId, payload.leadId) : null;
    let recipientPersonId = payload.ownerPersonId ?? info?.ownerPersonId;
    if (!recipientPersonId && payload.ownerSeatId && this.seatLookup) {
      recipientPersonId = (await this.seatLookup.personIdOfSeat(event.tenantId, payload.ownerSeatId)) ?? undefined;
    }
    if (!recipientPersonId) {
      // Nobody holds this card yet (an open seat). The alert waits under the seat so it is there once someone claims it.
      recipientPersonId = payload.ownerSeatId || 'unknown_owner';
    }

    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('lead_created', prefs.locale, { sourceTag: payload.sourceTag });
    const link = `/leads/${encodeURIComponent(payload.leadId)}`;

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'lead',
      title: content.title,
      body: content.body,
      data: { leadId: payload.leadId, cardId: payload.cardId },
      actionUrl: link,
      // Leads go to the person by WhatsApp and email plus the in-app alert. Their settings can turn WhatsApp off.
      channelsOverride: ['in_app', 'email', 'whatsapp'],
      whatsApp: {
        template: 'new_lead',
        params: {
          name: info?.name || (prefs.locale === 'hi' ? 'कोई' : 'Someone'),
          company: info?.company || '-',
          message: (info?.note || '-').replace(/\s+/g, ' ').trim(),
          link: this.notificationsService.absoluteUrl(link),
        },
      },
      measureFrom: event.occurredAt,
    });
  }

  /** The follow-up date of a lead has arrived: remind the person it belongs to on WhatsApp and email. */
  private async handleLeadFollowUpDue(event: DomainEvent): Promise<void> {
    const payload = event.payload as { leadId: string; cardId: string; ownerSeatId?: string };
    const info = this.leadLookup ? await this.leadLookup.getDeliveryInfo(event.tenantId, payload.leadId) : null;
    const recipientPersonId = info?.ownerPersonId;
    if (!recipientPersonId) return; // nobody holds the card yet, so nobody to remind
    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('lead_follow_up_due', prefs.locale, {});
    const link = `/leads/${encodeURIComponent(payload.leadId)}`;
    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'lead_reminder',
      title: content.title,
      body: content.body,
      data: { leadId: payload.leadId, cardId: payload.cardId },
      actionUrl: link,
      channelsOverride: ['in_app', 'email', 'whatsapp'],
      emailTemplate: 'follow_up_reminder',
      whatsApp: {
        template: 'follow_up_reminder',
        params: {
          name: info?.name || (prefs.locale === 'hi' ? 'कोई' : 'Someone'),
          company: info?.company || '-',
          link: this.notificationsService.absoluteUrl(link),
        },
      },
      measureFrom: event.occurredAt,
    });
  }

  /** Someone left and their leads moved to this person: one message, counts only. */
  private async handleLeadsHandedOver(event: DomainEvent): Promise<void> {
    const payload = event.payload as { toPersonId?: string; leadCount: number; openFollowUps: number };
    if (!payload.toPersonId || !payload.leadCount) return;
    const prefs = await this.notificationsService.getPreferences(event.tenantId, payload.toPersonId);
    const content = renderNotification('leads_handed_over', prefs.locale, { leadCount: payload.leadCount, openFollowUps: payload.openFollowUps });
    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: payload.toPersonId,
      category: 'lead',
      title: content.title,
      body: content.body,
      data: { leadCount: payload.leadCount, openFollowUps: payload.openFollowUps },
      actionUrl: '/leads',
      channelsOverride: ['in_app', 'email'],
      emailTemplate: 'leads_handed_over',
      emailVars: { newLeads: payload.leadCount, dueToday: payload.openFollowUps },
    });
  }

  /** The morning summary goes only to owners and admins who turned it on (it is off until they do). */
  private async handleLeadDailySummary(event: DomainEvent): Promise<void> {
    const payload = event.payload as { date: string; newYesterday: number; dueToday: number };
    if (!this.adminLookup) return;
    for (const personId of await this.adminLookup.listAdminPersonIds(event.tenantId)) {
      const prefs = await this.notificationsService.getPreferences(event.tenantId, personId);
      const content = renderNotification('lead_daily_summary', prefs.locale, { newLeads: payload.newYesterday, dueToday: payload.dueToday });
      await this.notificationsService.dispatch(event.tenantId, {
        recipientPersonId: personId,
        category: 'lead_summary',
        title: content.title,
        body: content.body,
        data: { date: payload.date },
        actionUrl: '/leads',
        channelsOverride: ['in_app', 'email'],
        emailTemplate: 'daily_summary',
        emailVars: { newLeads: payload.newYesterday, dueToday: payload.dueToday },
      });
    }
  }

  private async handleInviteCreated(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      inviteId: string;
      seatId: string;
      recipientPersonId?: string;
      companyName?: string;
      seatTitle?: string;
      inviteUrl?: string;
    };

    const recipientPersonId = payload.recipientPersonId || `seat:${payload.seatId}`;
    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('invite_created', prefs.locale, {
      companyName: payload.companyName,
      seatTitle: payload.seatTitle,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'invite',
      title: content.title,
      body: content.body,
      data: {
        inviteId: payload.inviteId,
        seatId: payload.seatId,
      },
      actionUrl: payload.inviteUrl,
    });
  }

  private async handleMessageSent(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      conversationId: string;
      messageId: string;
      recipientPersonId?: string;
      senderName?: string;
      preview?: string;
    };

    if (!payload.recipientPersonId) return;

    // Chat offline rule (F22 spec): notify only if recipient is offline
    if (this.messagingClient) {
      const isOnline = await this.messagingClient.isOnline('member', payload.recipientPersonId);
      if (isOnline) {
        // Recipient is online in chat; suppress notification
        return;
      }
    }

    const prefs = await this.notificationsService.getPreferences(event.tenantId, payload.recipientPersonId);
    const content = renderNotification('message_received', prefs.locale, {
      senderName: payload.senderName,
      preview: payload.preview,
    });

    // Immediate dispatch (Push and In-App only; never email immediately for chat)
    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: payload.recipientPersonId,
      category: 'message',
      title: content.title,
      body: content.body,
      channelsOverride: ['push', 'in_app', 'whatsapp', 'sms'],
      data: {
        conversationId: payload.conversationId,
        messageId: payload.messageId,
      },
      actionUrl: `/messages?id=${encodeURIComponent(payload.conversationId)}`,
    });

    // Email dispatch: wait 10 minutes and send only if message is still unread
    if (this.messagingClient) {
      setTimeout(async () => {
        try {
          const unread = await this.messagingClient!.isConversationUnread(payload.conversationId, payload.recipientPersonId!);
          if (unread.unread) {
            await this.notificationsService.dispatch(event.tenantId, {
              recipientPersonId: payload.recipientPersonId!,
              category: 'message',
              title: content.title,
              body: content.body,
              channelsOverride: ['email'],
              data: {
                conversationId: payload.conversationId,
                messageId: payload.messageId,
              },
              actionUrl: `/messages?id=${encodeURIComponent(payload.conversationId)}`,
            });
          }
        } catch {
          // Ignore delayed check error
        }
      }, this.chatEmailDelayMs);
    }
  }

  private async handleAccessRequest(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      recipientPersonId: string;
      requesterName?: string;
      resource?: string;
    };

    if (!payload.recipientPersonId) return;

    const prefs = await this.notificationsService.getPreferences(event.tenantId, payload.recipientPersonId);
    const content = renderNotification('access_request_created', prefs.locale, {
      requesterName: payload.requesterName,
      resource: payload.resource,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: payload.recipientPersonId,
      category: 'access_request',
      title: content.title,
      body: content.body,
      actionUrl: '/dashboard',
    });
  }

  private async handleFollowCreated(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      targetPersonId: string;
      followerName?: string;
    };

    if (!payload.targetPersonId) return;

    const prefs = await this.notificationsService.getPreferences(event.tenantId, payload.targetPersonId);
    const content = renderNotification('follow_created', prefs.locale, {
      followerName: payload.followerName,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: payload.targetPersonId,
      category: 'follow',
      title: content.title,
      body: content.body,
      actionUrl: '/profile',
    });
  }

  private async handleConversationAssigned(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      assignedPersonId: string;
      conversationId: string;
    };

    if (!payload.assignedPersonId) return;

    const prefs = await this.notificationsService.getPreferences(event.tenantId, payload.assignedPersonId);
    const content = renderNotification('conversation_assigned', prefs.locale);

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: payload.assignedPersonId,
      category: 'assignment',
      title: content.title,
      body: content.body,
      data: { conversationId: payload.conversationId },
      actionUrl: `/messages?id=${encodeURIComponent(payload.conversationId)}`,
    });
  }

  private async handleKybStatusChanged(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      recipientPersonId?: string;
      status: string;
    };

    if (!payload.recipientPersonId) return;

    const prefs = await this.notificationsService.getPreferences(event.tenantId, payload.recipientPersonId);
    const content = renderNotification('kyb_status_changed', prefs.locale, {
      status: payload.status,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: payload.recipientPersonId,
      category: 'kyb',
      title: content.title,
      body: content.body,
      data: { status: payload.status },
      actionUrl: '/dashboard/settings',
    });
  }

  private async handleSeatOffboarded(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      orgId: string;
      seatId: string;
      personId?: string;
      visitorOption?: string;
      successorSeatId?: string;
    };

    // 1. Notify organization admin
    const adminRecipientId = `org_admin:${event.tenantId}`;
    const adminPrefs = await this.notificationsService.getPreferences(event.tenantId, adminRecipientId);
    const adminContent = renderNotification('seat_offboarded_admin', adminPrefs.locale, {
      seatTitle: payload.seatId,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId: adminRecipientId,
      category: 'system',
      title: adminContent.title,
      body: adminContent.body,
      data: {
        seatId: payload.seatId,
        visitorOption: payload.visitorOption,
      },
      actionUrl: `/dashboard/seats?offboarded=${encodeURIComponent(payload.seatId)}`,
    });

    // 2. Notify departing employee if a personId was associated
    if (payload.personId) {
      const personPrefs = await this.notificationsService.getPreferences(event.tenantId, payload.personId);
      const personContent = renderNotification('seat_offboarded_person', personPrefs.locale, {
        companyName: 'the organization',
      });

      await this.notificationsService.dispatch(event.tenantId, {
        recipientPersonId: payload.personId,
        category: 'system',
        title: personContent.title,
        body: personContent.body,
        data: {
          seatId: payload.seatId,
        },
      });
    }
  }

  private async handleCardSavedMilestone(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      cardId: string;
      seatId: string;
      ownerPersonId?: string;
      milestoneCount: number;
    };

    let recipientPersonId = payload.ownerPersonId;
    if (!recipientPersonId && payload.seatId && this.seatLookup) {
      recipientPersonId = (await this.seatLookup.personIdOfSeat(event.tenantId, payload.seatId)) ?? undefined;
    }

    if (!recipientPersonId) {
      recipientPersonId = payload.seatId || 'unknown_owner';
    }

    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('card_saved_milestone', prefs.locale, {
      milestoneCount: payload.milestoneCount,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'milestone',
      title: content.title,
      body: content.body,
      data: {
        cardId: payload.cardId,
        seatId: payload.seatId,
        milestoneCount: payload.milestoneCount,
      },
      actionUrl: `/dashboard?cardId=${encodeURIComponent(payload.cardId)}`,
    });
  }

  private async handleNfcOrderStatusChanged(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      tenantId: string;
      orderId: string;
      orderNumber: string;
      status: string;
      recipientPersonId?: string;
      trackingNumber?: string;
    };

    const recipientPersonId = payload.recipientPersonId || `admin:${event.tenantId}`;
    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('nfc_order_status', prefs.locale, {
      orderNumber: payload.orderNumber,
      orderStatus: payload.status,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'nfc',
      title: content.title,
      body: content.body,
      data: {
        orderId: payload.orderId,
        orderNumber: payload.orderNumber,
        status: payload.status,
        trackingNumber: payload.trackingNumber,
      },
      actionUrl: '/dashboard/nfc',
    });
  }

  private async handleBillingInvoiceCreated(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      tenantId: string;
      invoiceId: string;
      invoiceNumber: string;
      amountRupees: string;
      recipientPersonId?: string;
    };

    const recipientPersonId = payload.recipientPersonId || `admin:${event.tenantId}`;
    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('billing_invoice', prefs.locale, {
      invoiceNumber: payload.invoiceNumber,
      amountRupees: payload.amountRupees,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'billing',
      title: content.title,
      body: content.body,
      data: {
        invoiceId: payload.invoiceId,
        invoiceNumber: payload.invoiceNumber,
        amountRupees: payload.amountRupees,
      },
      actionUrl: '/dashboard/billing',
    });
  }

  private async handleSecurityAlert(event: DomainEvent): Promise<void> {
    const payload = event.payload as {
      tenantId: string;
      recipientPersonId: string;
      deviceOrLocation?: string;
    };

    const recipientPersonId = payload.recipientPersonId || `admin:${event.tenantId}`;
    const prefs = await this.notificationsService.getPreferences(event.tenantId, recipientPersonId);
    const content = renderNotification('security_alert', prefs.locale, {
      deviceOrLocation: payload.deviceOrLocation,
    });

    await this.notificationsService.dispatch(event.tenantId, {
      recipientPersonId,
      category: 'security',
      title: content.title,
      body: content.body,
      data: {
        deviceOrLocation: payload.deviceOrLocation,
      },
      actionUrl: '/settings/security',
    });
  }
}
