import { cardsServiceUrl } from '../../../lib/cards-service';
import { NextRequest } from 'next/server';
import { isBotUserAgent } from '@onebridge/shared';


export async function POST(request: NextRequest) {
  const userAgent = request.headers.get('user-agent');

  if (isBotUserAgent(userAgent)) {
    return Response.json(
      { ignored: true, reason: 'bot_filtered' },
      { status: 200 }
    );
  }

  try {
    const raw = await request.json();
    const rawEvents = Array.isArray(raw) ? raw : [raw];
    const events = rawEvents.map((e: Record<string, unknown>) => ({
      eventType: (e.eventType || e.type || 'card_viewed') as string,
      cardId: (e.cardId as string) || '',
      tenantId: (e.tenantId as string) || undefined,
      sourceTag: ((e.metadata as Record<string, unknown>)?.sourceTag || e.sourceTag || 'direct') as string,
      occurredAt: (e.timestamp || e.occurredAt || new Date().toISOString()) as string,
    }));

    const clientIp =
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      '127.0.0.1';

    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL || 'http://localhost:4011';

    await fetch(`${analyticsUrl.replace(/\/+$/, '')}/analytics/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': clientIp,
        'User-Agent': userAgent || '',
      },
      body: JSON.stringify({ events }),
    });

    return Response.json({ success: true }, { status: 202 });
  } catch {
    return Response.json(
      {
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid analytics event payload',
      },
      {
        status: 400,
        headers: { 'Content-Type': 'application/problem+json' },
      }
    );
  }
}
