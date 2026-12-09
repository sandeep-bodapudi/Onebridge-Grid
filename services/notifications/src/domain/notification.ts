export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';

export type NotificationCategory =
  | 'lead'
  | 'invite'
  | 'message'
  | 'access_request'
  | 'follow'
  | 'assignment'
  | 'kyb'
  | 'system'
  | 'security'
  | 'billing'
  | 'nfc'
  | 'milestone'
  | 'legal'
  | 'lead_reminder'
  | 'lead_summary';

export type NotificationStatus = 'unread' | 'read' | 'archived';

export interface NotificationProps {
  id: string;
  tenantId: string;
  recipientPersonId: string;
  category: NotificationCategory;
  channels: NotificationChannel[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
  actionUrl?: string;
  status: NotificationStatus;
  readAt?: string;
  createdAt: string;
}

export interface ChannelPreferences {
  in_app: boolean;
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  push: boolean;
}

export interface QuietHoursConfig {
  enabled: boolean;
  start: string; // "22:00"
  end: string; // "07:00"
  timezone: string; // "Asia/Kolkata"
}

export interface NotificationPreferencesProps {
  id: string; // = `${tenantId}:${recipientPersonId}`
  tenantId: string;
  recipientPersonId: string;
  channels: Record<NotificationCategory, ChannelPreferences>;
  quietHours: QuietHoursConfig;
  locale: 'en' | 'hi';
  updatedAt: string;
}

export function defaultChannelPreferences(): ChannelPreferences {
  return {
    in_app: true,
    email: true,
    sms: true,
    whatsapp: true,
    push: true,
  };
}

/** The morning leads summary is off until a person turns it on. */
export function summaryOffChannelPreferences(): ChannelPreferences {
  return { in_app: false, email: false, sms: false, whatsapp: false, push: false };
}

/** What to use for a category a person's saved settings do not have yet (older records). */
export function channelsForMissingCategory(category: NotificationCategory, prefs: Partial<Record<NotificationCategory, ChannelPreferences>>): ChannelPreferences {
  if (category === 'lead_summary') return summaryOffChannelPreferences();
  if (category === 'lead_reminder') return prefs.lead ?? defaultChannelPreferences();
  return prefs.system ?? defaultChannelPreferences();
}

export function defaultNotificationPreferences(
  tenantId: string,
  recipientPersonId: string
): NotificationPreferencesProps {
  return {
    id: `${tenantId}:${recipientPersonId}`,
    tenantId,
    recipientPersonId,
    channels: {
      lead: defaultChannelPreferences(),
      invite: defaultChannelPreferences(),
      message: defaultChannelPreferences(),
      access_request: defaultChannelPreferences(),
      follow: defaultChannelPreferences(),
      assignment: defaultChannelPreferences(),
      kyb: defaultChannelPreferences(),
      system: defaultChannelPreferences(),
      security: defaultChannelPreferences(),
      billing: defaultChannelPreferences(),
      nfc: defaultChannelPreferences(),
      milestone: defaultChannelPreferences(),
      legal: defaultChannelPreferences(),
      lead_reminder: defaultChannelPreferences(),
      lead_summary: summaryOffChannelPreferences(),
    },
    quietHours: {
      enabled: true,
      start: '22:00',
      end: '07:00',
      timezone: 'Asia/Kolkata',
    },
    locale: 'en',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Checks if a given Date is within the quiet hours period for the configured timezone.
 * Defaults to Asia/Kolkata (IST, UTC+5:30).
 */
export function isWithinQuietHours(date: Date, config: QuietHoursConfig): boolean {
  if (!config.enabled) return false;

  const timezone = config.timezone || 'Asia/Kolkata';
  let hours = 0;
  let minutes = 0;

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    for (const part of parts) {
      if (part.type === 'hour') hours = parseInt(part.value, 10);
      if (part.type === 'minute') minutes = parseInt(part.value, 10);
    }
  } catch {
    // Fallback: IST offset UTC+5:30
    const utc = date.getTime() + date.getTimezoneOffset() * 60000;
    const ist = new Date(utc + 5.5 * 3600000);
    hours = ist.getHours();
    minutes = ist.getMinutes();
  }

  const currentMinutes = hours * 60 + minutes;

  const [startH, startM] = config.start.split(':').map((s) => parseInt(s, 10));
  const [endH, endM] = config.end.split(':').map((s) => parseInt(s, 10));

  const startMinutes = (startH || 0) * 60 + (startM || 0);
  const endMinutes = (endH || 0) * 60 + (endM || 0);

  if (startMinutes <= endMinutes) {
    // Normal range e.g. 01:00 to 06:00
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  } else {
    // Overnight range e.g. 22:00 to 07:00
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }
}
