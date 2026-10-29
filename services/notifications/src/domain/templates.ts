export type NotificationTemplateType =
  | 'lead_created'
  | 'invite_created'
  | 'access_request_created'
  | 'follow_created'
  | 'message_received'
  | 'conversation_assigned'
  | 'kyb_status_changed';

export interface RenderedNotification {
  title: string;
  body: string;
}

export type TemplateParams = Record<string, string | number | undefined>;

const enTemplates: Record<NotificationTemplateType, (p: TemplateParams) => RenderedNotification> = {
  lead_created: (p) => ({
    title: 'New lead received',
    body: p.sourceTag
      ? `Someone shared contact details via card (source: ${p.sourceTag}).`
      : 'Someone shared contact details from your digital business card.',
  }),
  invite_created: (p) => ({
    title: `${p.companyName || 'OneBridge'} invitation`,
    body: `You have been invited to claim your digital business card as ${p.seatTitle || 'Team Member'}.`,
  }),
  access_request_created: (p) => ({
    title: 'Access request',
    body: `${p.requesterName || 'A user'} requested access to ${p.resource || 'your company resources'}.`,
  }),
  follow_created: (p) => ({
    title: 'New follower',
    body: `${p.followerName || 'A member'} started following your profile.`,
  }),
  message_received: (p) => ({
    title: `New message from ${p.senderName || 'a member'}`,
    body: 'You have received a new message.',
  }),
  conversation_assigned: (_p) => ({
    title: 'Enquiry assigned',
    body: 'A customer enquiry conversation has been assigned to you.',
  }),
  kyb_status_changed: (p) => ({
    title: 'Business verification update',
    body: `Your company verification status is now ${p.status || 'updated'}.`,
  }),
};

const hiTemplates: Record<NotificationTemplateType, (p: TemplateParams) => RenderedNotification> = {
  lead_created: (p) => ({
    title: 'नया लीड प्राप्त हुआ',
    body: p.sourceTag
      ? `किसी ने कार्ड के माध्यम से संपर्क विवरण साझा किया (स्रोत: ${p.sourceTag})।`
      : 'किसी ने आपके डिजिटल बिज़नेस कार्ड से अपना संपर्क विवरण साझा किया है।',
  }),
  invite_created: (p) => ({
    title: `${p.companyName || 'OneBridge'} निमंत्रण`,
    body: `आपको ${p.seatTitle || 'टीम सदस्य'} के रूप में अपना डिजिटल बिज़नेस कार्ड प्राप्त करने के लिए आमंत्रित किया गया है।`,
  }),
  access_request_created: (p) => ({
    title: 'एक्सेस अनुरोध',
    body: `${p.requesterName || 'एक उपयोगकर्ता'} ने ${p.resource || 'कंपनी संसाधनों'} तक पहुंच का अनुरोध किया।`,
  }),
  follow_created: (p) => ({
    title: 'नया फॉलोअर',
    body: `${p.followerName || 'एक सदस्य'} ने आपकी प्रोफ़ाइल को फ़ॉलो करना शुरू किया।`,
  }),
  message_received: (p) => ({
    title: `${p.senderName || 'सदस्य'} से नया संदेश`,
    body: 'आपको एक नया संदेश मिला है।',
  }),
  conversation_assigned: (_p) => ({
    title: 'पूछताछ सौंपी गई',
    body: 'एक ग्राहक पूछताछ बातचीत आपको सौंपी गई है।',
  }),
  kyb_status_changed: (p) => ({
    title: 'व्यवसाय सत्यापन अपडेट',
    body: `आपकी कंपनी सत्यापन स्थिति अब ${p.status || 'अपडेट'} है।`,
  }),
};

export function renderNotification(
  type: NotificationTemplateType,
  locale: 'en' | 'hi',
  params: TemplateParams = {}
): RenderedNotification {
  const dictionary = locale === 'hi' ? hiTemplates : enTemplates;
  const renderer = dictionary[type] || enTemplates[type];
  return renderer(params);
}
