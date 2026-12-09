export type NotificationTemplateType =
  | 'lead_created'
  | 'invite_created'
  | 'access_request_created'
  | 'follow_created'
  | 'message_received'
  | 'conversation_assigned'
  | 'kyb_status_changed'
  | 'seat_offboarded_admin'
  | 'seat_offboarded_person'
  | 'card_saved_milestone'
  | 'nfc_order_status'
  | 'billing_invoice'
  | 'security_alert'
  | 'lead_untouched_24h'
  | 'lead_follow_up_due'
  | 'lead_daily_summary'
  | 'leads_handed_over';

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
  seat_offboarded_admin: (p) => ({
    title: `Offboarding completed for ${p.seatTitle || 'employee'}`,
    body: 'Access has been revoked, company leads and analytics retained, and visitor routing updated.',
  }),
  seat_offboarded_person: (p) => ({
    title: `Your seat with ${p.companyName || 'the organization'} has ended`,
    body: 'Your access has been revoked. You retain strictly your personal public card details under our privacy policy.',
  }),
  card_saved_milestone: (p) => ({
    title: `Milestone: ${p.milestoneCount || 50} contacts saved!`,
    body: `Your digital business card has been saved by ${p.milestoneCount || 50} visitors.`,
  }),
  nfc_order_status: (p) => ({
    title: `NFC Order ${p.orderNumber || ''} Update`,
    body: `Your card order status is now ${p.orderStatus || 'updated'}.`,
  }),
  billing_invoice: (p) => ({
    title: `Invoice ${p.invoiceNumber || ''} Ready`,
    body: `Your invoice for ₹${p.amountRupees || '0'} has been issued.`,
  }),
  security_alert: (p) => ({
    title: 'Security Alert: New Login',
    body: `A new login was detected from ${p.deviceOrLocation || 'an unusual device'}. If this wasn't you, revoke access immediately.`,
  }),
  lead_untouched_24h: (_p) => ({
    title: 'Follow-up Reminder: Untouched Lead',
    body: 'A lead received over 24 hours ago has had no follow-up yet.',
  }),
  lead_follow_up_due: (_p) => ({
    title: 'Time to follow up',
    body: 'A follow-up you set on a lead is due now.',
  }),
  lead_daily_summary: (p) => ({
    title: 'Your leads this morning',
    body: [
      p.newLeads ? `${p.newLeads} new ${p.newLeads === 1 ? 'lead' : 'leads'} yesterday` : '',
      p.dueToday ? `${p.dueToday} ${p.dueToday === 1 ? 'follow-up' : 'follow-ups'} due today` : '',
    ]
      .filter(Boolean)
      .join(', '),
  }),
  leads_handed_over: (p) => ({
    title: 'Leads handed over to you',
    body: `${p.leadCount} ${p.leadCount === 1 ? 'lead' : 'leads'} handed over to you${p.openFollowUps ? `, ${p.openFollowUps} with a follow-up to do` : ''}`,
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
  seat_offboarded_admin: (p) => ({
    title: `${p.seatTitle || 'कर्मचारी'} का ऑफबोर्डिंग पूरा हुआ`,
    body: 'एक्सेस रद्द कर दी गई है, कंपनी के लीड्स सुरक्षित हैं और विज़िटर रूटिंग अपडेट कर दी गई है।',
  }),
  seat_offboarded_person: (p) => ({
    title: `${p.companyName || 'संगठन'} के साथ आपकी सीट समाप्त हो गई है`,
    body: 'आपकी पहुंच समाप्त कर दी गई है। गोपनीयता नीति के तहत आप केवल अपने सार्वजनिक कार्ड विवरण रख सकते हैं।',
  }),
  card_saved_milestone: (p) => ({
    title: `मील का पत्थर: ${p.milestoneCount || 50} संपर्क सहेजे गए!`,
    body: `आपके डिजिटल बिज़नेस कार्ड को ${p.milestoneCount || 50} आगंतुकों द्वारा सहेजा गया है।`,
  }),
  nfc_order_status: (p) => ({
    title: `NFC कार्ड ऑर्डर ${p.orderNumber || ''} अपडेट`,
    body: `आपके कार्ड ऑर्डर की स्थिति अब ${p.orderStatus || 'अपडेट'} है।`,
  }),
  billing_invoice: (p) => ({
    title: `चालान ${p.invoiceNumber || ''} तैयार है`,
    body: `₹${p.amountRupees || '0'} का आपका चालान जारी कर दिया गया है।`,
  }),
  security_alert: (p) => ({
    title: 'सुरक्षा चेतावनी: नया लॉगिन',
    body: `${p.deviceOrLocation || 'एक असामान्य उपकरण'} से नया लॉगिन दर्ज किया गया। यदि यह आप नहीं हैं, तो तुरंत पहुंच रद्द करें।`,
  }),
  lead_untouched_24h: (_p) => ({
    title: 'फ़ॉलो-अप रिमाइंडर: अनिर्धारित लीड',
    body: '24 घंटे से अधिक समय पहले प्राप्त लीड पर अभी तक कोई कार्रवाई नहीं हुई है।',
  }),
  lead_follow_up_due: (_p) => ({
    title: 'बात करने का समय',
    body: 'किसी लीड पर आपने जो फ़ॉलो-अप तय किया था, उसका समय हो गया है।',
  }),
  lead_daily_summary: (p) => ({
    title: 'आज सुबह आपकी लीड',
    body: [p.newLeads ? `कल ${p.newLeads} नई लीड` : '', p.dueToday ? `आज ${p.dueToday} फ़ॉलो-अप बाकी` : ''].filter(Boolean).join(', '),
  }),
  leads_handed_over: (p) => ({
    title: 'लीड आपको सौंपी गईं',
    body: `${p.leadCount} लीड आपको सौंपी गईं${p.openFollowUps ? `, ${p.openFollowUps} में फ़ॉलो-अप बाकी है` : ''}`,
  }),
};

export function renderNotification(
  type: NotificationTemplateType,
  locale: 'en' | 'hi',
  params: TemplateParams = {}
): RenderedNotification {
  const dictionary = locale === 'hi' ? hiTemplates : enTemplates;
  const renderer = dictionary[type] || enTemplates[type];
  if (!renderer) {
    return {
      title: 'Notification',
      body: 'You have a new update.',
    };
  }
  return renderer(params);
}
