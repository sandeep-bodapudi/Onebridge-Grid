import { serviceKeyMatches } from '@onebridge/shared';
import {
  Controller,
  Post,
  Get,
  Query,
  Param,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { CardsService } from '../application/cards.service.js';
import { LeadManagementService } from '../application/lead-management.service.js';
import { NotFoundException } from '@nestjs/common';

@Controller('internal/cards')
export class InternalCardsController {
  constructor(
    private readonly cardsService: CardsService,
    private readonly leads: LeadManagementService,
    @Inject('INTERNAL_SERVICE_KEY') private readonly expectedKey: string
  ) {}

  private checkServiceKey(serviceKey?: string): void {
    if (!serviceKeyMatches(serviceKey, this.expectedKey)) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Service key required',
      });
    }
  }

  /** Who each card belongs to, for the analytics service. */
  @Get('directory')
  async cardDirectory(
    @Query('tenantId') tenantId?: string,
    @Headers('x-service-key') serviceKey?: string
  ) {
    this.checkServiceKey(serviceKey);
    if (!tenantId) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'tenantId is required',
      });
    }
    return { cards: await this.cardsService.listCardDirectory(String(tenantId)) };
  }

  /** Who a new lead should reach and what they may see (name, company, short note). Used by notifications. */
  @Get('leads/:leadId/delivery-info')
  async leadDeliveryInfo(
    @Param('leadId') leadId: string,
    @Query('tenantId') tenantId?: string,
    @Headers('x-service-key') serviceKey?: string
  ) {
    this.checkServiceKey(serviceKey);
    if (!tenantId) {
      throw new BadRequestException({ type: 'https://tools.ietf.org/html/rfc7807', title: 'Bad Request', status: 400, detail: 'tenantId is required' });
    }
    const info = await this.leads.deliveryInfo(String(tenantId), leadId);
    if (!info) throw new NotFoundException({ type: 'https://tools.ietf.org/html/rfc7807', title: 'Not Found', status: 404, detail: 'No such lead' });
    return info;
  }

  @Post('repoint')
  @HttpCode(HttpStatus.OK)
  async repointOffboardedCard(
    @Body()
    body: {
      tenantId: string;
      cardId: string;
      visitorAction: 'deactivated_message' | 'redirect_successor' | 'redirect_company';
      redirectUrl?: string;
      customMessage?: string;
    },
    @Headers('x-service-key') serviceKey?: string
  ): Promise<{ cardId: string; newDestinationUrl?: string }> {
    this.checkServiceKey(serviceKey);
    if (!body || !body.tenantId || !body.cardId || !body.visitorAction) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'tenantId, cardId, and visitorAction are required fields',
      });
    }

    return this.cardsService.repointOffboardedCard(body.tenantId, body.cardId, body);
  }

  @Post('handover-leads')
  @HttpCode(HttpStatus.OK)
  async handoverCardLeads(
    @Body()
    body: {
      tenantId: string;
      cardId: string;
      transferToSeatId?: string;
    },
    @Headers('x-service-key') serviceKey?: string
  ): Promise<{ leadCount: number; openFollowUpCount: number; viewsCount: number; savesCount: number; sharesCount: number }> {
    this.checkServiceKey(serviceKey);
    if (!body || !body.tenantId || !body.cardId) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'tenantId and cardId are required fields',
      });
    }

    return this.cardsService.getCardLeadStatsAndTransfer(
      body.tenantId,
      body.cardId,
      body.transferToSeatId
    );
  }
}
