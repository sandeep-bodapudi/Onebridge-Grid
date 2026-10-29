'use client';

import React, { useState } from 'react';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

export default function CommunityRulesPage() {
  const [lang, setLang] = useState<'en' | 'hi'>('en');

  return (
    <div className="w-full min-h-screen flex flex-col bg-warm-paper text-charcoal dark:bg-charcoal-deep dark:text-warm-paper">
      <PublicHeader />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <header className="mb-10 pb-8 border-b border-sand-border dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand/60 dark:bg-white/10 text-xs font-semibold text-charcoal/80 dark:text-warm-paper/80 mb-3">
              <span>Safety & Trust Standard</span>
              <span aria-hidden="true">•</span>
              <span>DPDP Compliant</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-charcoal dark:text-warm-paper">
              {lang === 'en' ? 'Community & Safety Rules' : 'समुदाय और सुरक्षा नियम'}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-charcoal/70 dark:text-warm-paper/70 max-w-2xl">
              {lang === 'en'
                ? 'Standards for verified business identities, safe communication, and transparent commerce across OneBridge Grid.'
                : 'वनब्रिज ग्रिड पर सत्यापित व्यावसायिक पहचान, सुरक्षित संचार और पारदर्शी व्यापार के नियम।'}
            </p>
          </div>

          <div className="flex bg-sand/60 dark:bg-white/10 p-1 rounded-xl self-start sm:self-center">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                lang === 'en'
                  ? 'bg-[#f37021] text-[#131213] shadow-sm'
                  : 'text-charcoal/70 dark:text-warm-paper/70'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                lang === 'hi'
                  ? 'bg-[#f37021] text-[#131213] shadow-sm'
                  : 'text-charcoal/70 dark:text-warm-paper/70'
              }`}
            >
              हिंदी
            </button>
          </div>
        </header>

        {lang === 'en' ? (
          <article className="space-y-10 text-sm sm:text-base leading-relaxed text-charcoal/90 dark:text-warm-paper/90">
            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>1.</span> Authentic Business Identity & Representation
              </h2>
              <p>
                OneBridge Grid identities belong to verified Indian commercial entities. Employees act as custodians of designated seats. You must never impersonate another business, forge government registration credentials (GSTIN, PAN, CIN, UDYAM), or misrepresent your official role.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>2.</span> Zero Tolerance for Fraud & Financial Deception
              </h2>
              <p>
                Any attempt to conduct advance-fee fraud, unauthorized investment solicitation, pyramid schemes, or deceitful commercial claims will result in immediate suspension and notification to law enforcement authorities.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>3.</span> Contact Privacy & Anti-Harassment (D-CONTACT)
              </h2>
              <p>
                Telephone numbers and visitor contacts shared via digital cards or callback scheduling are strictly confidential and encrypted at rest with AES-256-GCM. Harvesting contact details for bulk cold messaging or telemarketing spam violates our policies.
              </p>
              <p>
                When a user exercises their right to block an account, bilateral blocking is enforced instantly across calls, messages, social discovery, and profiles. Attempting to bypass blocks via secondary accounts is grounds for permanent exclusion.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>4.</span> Anonymous Reporting & Fair Appeals
              </h2>
              <p>
                Any member or visitor may report suspicious behavior anonymously across digital cards, callback requests, messages, and profiles. Reports involving suspected fraud, impersonation, or harassment receive expedited review.
              </p>
              <p>
                To guarantee fairness, any appeal against an administrative action is reviewed by an independent operations reviewer who was not involved in the initial determination.
              </p>
            </section>
          </article>
        ) : (
          <article className="space-y-10 text-sm sm:text-base leading-relaxed text-charcoal/90 dark:text-warm-paper/90">
            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>1.</span> प्रामाणिक व्यावसायिक पहचान और प्रतिनिधित्व
              </h2>
              <p>
                वनब्रिज ग्रिड की पहचान सत्यापित भारतीय व्यावसायिक संस्थाओं की संपत्ति है। कर्मचारी केवल आवंटित सीट के कस्टोडियन होते हैं। किसी अन्य व्यवसाय का रूप धारण करना, जाली दस्तावेज (GSTIN, PAN, CIN, UDYAM) प्रस्तुत करना या अपने पद की गलत जानकारी देना सख्त वर्जित है।
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>2.</span> धोखाधड़ी और वित्तीय छल के प्रति शून्य सहनशीलता
              </h2>
              <p>
                अग्रिम शुल्क धोखाधड़ी, अनधिकृत निवेश योजनाएं, या भ्रामक व्यावसायिक दावों का प्रयास करने पर खाता तत्काल निलंबित किया जाएगा और कानूनी अधिकारियों को सूचित किया जाएगा।
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>3.</span> संपर्क गोपनीयता और उत्पीड़न रोकथाम (D-CONTACT)
              </h2>
              <p>
                डिजिटल कार्ड या कॉलबैक शेड्यूलिंग के माध्यम से साझा किए गए फोन नंबर और आगंतुक संपर्क अत्यंत गोपनीय हैं और AES-256-GCM द्वारा एन्क्रिप्टेड हैं। बल्क मार्केटिंग या स्पैम के लिए संपर्कों का दुरुपयोग करना प्रतिबंधित है।
              </p>
              <p>
                यदि कोई सदस्य किसी खाते को ब्लॉक करता है, तो कॉल, संदेश और खोज में द्विपक्षीय प्रतिबंध तुरंत लागू होता है।
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper flex items-center gap-2">
                <span>4.</span> अनाम रिपोर्टिंग और निष्पक्ष अपील
              </h2>
              <p>
                कोई भी सदस्य या आगंतुक संदिग्ध गतिविधियों की अनाम रूप से रिपोर्ट कर सकता है। धोखाधड़ी और उत्पीड़न से संबंधित रिपोर्टों की प्राथमिकता के आधार पर समीक्षा की जाती है।
              </p>
              <p>
                निष्पक्षता सुनिश्चित करने के लिए, किसी भी प्रशासनिक कार्रवाई के खिलाफ अपील की समीक्षा एक स्वतंत्र अधिकारी द्वारा की जाती है जो प्रारंभिक निर्णय में शामिल नहीं था।
              </p>
            </section>
          </article>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
