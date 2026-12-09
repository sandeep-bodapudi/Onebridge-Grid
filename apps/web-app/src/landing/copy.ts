export type Lang = 'en' | 'hi';

export interface LandingCopy {
  htmlLang: string;
  skip: string;
  brand: string;
  nav: { how: string; promises: string; pricing: string };
  signIn: string;
  start: string;
  switchTo: { label: string; short: string };
  badge: string;
  title: string;
  lead: string;
  seeHow: string;
  reassure: string;
  invited: string;
  card: { company: string; verified: string; role: string; save: string; call: string; whatsapp: string; directions: string; share: string; person: string };
  leadNote: { when: string; who: string; need: string; sent: string };
  how: { title: string; intro: string; steps: Array<{ title: string; body: string }> };
  promises: { title: string; items: Array<{ title: string; body: string }> };
  pricing: { title: string; intro: string; soon: string; plans: Array<{ name: string; body: string }>; enterprise: string };
  footer: { terms: string; privacy: string; contact: string; made: string };
  seoTitle: string;
  seoDescription: string;
}

export const COPY: Record<Lang, LandingCopy> = {
  en: {
    htmlLang: 'en',
    skip: 'Skip to content',
    brand: 'OneBridge',
    nav: { how: 'How it works', promises: 'Why companies use it', pricing: 'Pricing' },
    signIn: 'Sign in',
    start: 'Set up your company',
    switchTo: { label: 'हिन्दी में देखें', short: 'हिन्दी' },
    badge: 'For Indian companies that meet customers face to face',
    title: 'Every employee gets a verified card. Every lead stays with your company.',
    lead: 'Customers scan a QR code and see your person’s card and your company website. When they share their details, your salesperson gets it on WhatsApp in under a minute.',
    seeHow: 'See how it works',
    reassure: 'Your first card is live in about 10 minutes. No app needed for your customers.',
    invited: 'Invited by your company? Open the link in your invite email to claim your card.',
    card: { company: 'Sahyadri Steel Works', verified: 'Verified', role: 'Head of sales, Pune', save: 'Save contact', call: 'Call', whatsapp: 'WhatsApp', directions: 'Directions', share: 'Share your details with Meera', person: 'Meera Iyer' },
    leadNote: { when: 'New lead for Meera, 40 seconds ago', who: 'Ravi Kumar, Hinjewadi Builders', need: 'Needs a rate for 12 MT TMT bars, delivered.', sent: 'Sent to WhatsApp and email' },
    how: {
      title: 'How it works, in three steps',
      intro: 'You do this once. After that, cards work for your team every day.',
      steps: [
        { title: 'Set up your company', body: 'Add your logo and colours. We verify your business with your GST number, so customers see the verified badge.' },
        { title: 'Give everyone a card', body: 'Add your team one by one or from a spreadsheet. Each person gets a card, a QR code and a short link to share.' },
        { title: 'Get leads on WhatsApp', body: 'When a customer shares their details, the right person gets them in under a minute, with a reminder to follow up.' },
      ],
    },
    promises: {
      title: 'What your company gets',
      items: [
        { title: 'Look professional and trusted', body: 'Cards in your brand colours with a verified badge, and a company website with your products, branches and team.' },
        { title: 'Never miss a lead', body: 'Leads arrive on WhatsApp and email. Mark them contacted, won or lost, add notes, and get reminders for follow-ups.' },
        { title: 'Keep leads when people leave', body: 'Cards and leads belong to the company. When someone leaves, their card points to the replacement and every lead stays.' },
      ],
    },
    pricing: {
      title: 'Simple plans, priced per company',
      intro: 'Prices include GST invoices. Pay by UPI, card or net banking.',
      soon: 'Prices coming soon',
      plans: [
        { name: 'Starter', body: 'For small teams getting started.' },
        { name: 'Business', body: 'For growing sales teams with branches.' },
      ],
      enterprise: 'Talk to us',
    },
    footer: { terms: 'Terms', privacy: 'Privacy', contact: 'Contact', made: 'Made in India' },
    seoTitle: 'OneBridge | Verified business cards your company owns',
    seoDescription: 'Every employee gets a verified digital card. Customers scan a QR code, share their details, and the lead reaches your salesperson on WhatsApp and stays with your company.',
  },
  hi: {
    htmlLang: 'hi',
    skip: 'सीधे मुख्य सामग्री पर जाएँ',
    brand: 'OneBridge',
    nav: { how: 'यह कैसे काम करता है', promises: 'कंपनियाँ इसे क्यों चुनती हैं', pricing: 'कीमत' },
    signIn: 'साइन इन करें',
    start: 'अपनी कंपनी सेट करें',
    switchTo: { label: 'View in English', short: 'English' },
    badge: 'उन भारतीय कंपनियों के लिए जो ग्राहकों से आमने-सामने मिलती हैं',
    title: 'हर कर्मचारी को एक सत्यापित कार्ड। हर लीड आपकी कंपनी के पास।',
    lead: 'ग्राहक QR कोड स्कैन करके आपके व्यक्ति का कार्ड और आपकी कंपनी की वेबसाइट देखते हैं। जब वे अपनी जानकारी भेजते हैं, तो आपके सेल्सपर्सन को एक मिनट के भीतर WhatsApp पर मिल जाती है।',
    seeHow: 'देखें यह कैसे काम करता है',
    reassure: 'आपका पहला कार्ड लगभग 10 मिनट में चालू हो जाता है। ग्राहकों को कोई ऐप नहीं चाहिए।',
    invited: 'आपकी कंपनी ने आमंत्रित किया है? अपना कार्ड पाने के लिए आमंत्रण ईमेल का लिंक खोलें।',
    card: { company: 'सह्याद्रि स्टील वर्क्स', verified: 'सत्यापित', role: 'सेल्स हेड, पुणे', save: 'संपर्क सेव करें', call: 'कॉल', whatsapp: 'WhatsApp', directions: 'रास्ता', share: 'मीरा को अपनी जानकारी भेजें', person: 'मीरा अय्यर' },
    leadNote: { when: 'मीरा के लिए नई लीड, 40 सेकंड पहले', who: 'रवि कुमार, हिंजेवाड़ी बिल्डर्स', need: '12 MT TMT सरिया का रेट चाहिए, डिलीवरी सहित।', sent: 'WhatsApp और ईमेल पर भेजी गई' },
    how: {
      title: 'तीन आसान चरणों में',
      intro: 'यह आप एक बार करते हैं। इसके बाद कार्ड हर दिन आपकी टीम के लिए काम करते हैं।',
      steps: [
        { title: 'अपनी कंपनी सेट करें', body: 'अपना लोगो और रंग जोड़ें। हम आपके GST नंबर से आपका व्यवसाय सत्यापित करते हैं, ताकि ग्राहकों को सत्यापित बैज दिखे।' },
        { title: 'सबको एक कार्ड दें', body: 'अपनी टीम को एक-एक करके या स्प्रेडशीट से जोड़ें। हर व्यक्ति को एक कार्ड, QR कोड और साझा करने के लिए छोटा लिंक मिलता है।' },
        { title: 'WhatsApp पर लीड पाएँ', body: 'जब कोई ग्राहक अपनी जानकारी भेजता है, तो सही व्यक्ति को एक मिनट के भीतर मिल जाती है, फ़ॉलो-अप की याद दिलाने के साथ।' },
      ],
    },
    promises: {
      title: 'आपकी कंपनी को क्या मिलता है',
      items: [
        { title: 'पेशेवर और भरोसेमंद दिखें', body: 'आपके ब्रांड के रंगों में सत्यापित बैज वाले कार्ड, और आपके उत्पादों, शाखाओं और टीम के साथ कंपनी की वेबसाइट।' },
        { title: 'कोई लीड न छूटे', body: 'लीड WhatsApp और ईमेल पर आती हैं। उन्हें संपर्क किया, जीती या खोई चिह्नित करें, नोट जोड़ें और फ़ॉलो-अप की याद पाएँ।' },
        { title: 'लोग जाएँ तो भी लीड रहें', body: 'कार्ड और लीड कंपनी के हैं। जब कोई कंपनी छोड़ता है, उसका कार्ड उसके उत्तराधिकारी को दिखाता है और हर लीड बनी रहती है।' },
      ],
    },
    pricing: {
      title: 'सरल प्लान, कंपनी के हिसाब से कीमत',
      intro: 'कीमत में GST बिल शामिल है। UPI, कार्ड या नेट बैंकिंग से भुगतान करें।',
      soon: 'कीमतें जल्द आ रही हैं',
      plans: [
        { name: 'स्टार्टर', body: 'शुरुआत करती छोटी टीमों के लिए।' },
        { name: 'बिज़नेस', body: 'शाखाओं वाली बढ़ती सेल्स टीमों के लिए।' },
      ],
      enterprise: 'हमसे बात करें',
    },
    footer: { terms: 'शर्तें', privacy: 'गोपनीयता', contact: 'संपर्क', made: 'भारत में बना' },
    seoTitle: 'OneBridge | सत्यापित बिज़नेस कार्ड जो आपकी कंपनी के हैं',
    seoDescription: 'हर कर्मचारी को एक सत्यापित डिजिटल कार्ड। ग्राहक QR कोड स्कैन करके जानकारी भेजते हैं, लीड WhatsApp पर आपके सेल्सपर्सन तक पहुँचती है और कंपनी के पास रहती है।',
  },
};
