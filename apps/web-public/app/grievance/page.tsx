'use client';

import React, { useState } from 'react';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

const PROFILES_API_URL = process.env.NEXT_PUBLIC_PROFILES_API_URL || 'http://localhost:4004';

export default function PublicGrievancePage() {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [category, setCategory] = useState<'privacy' | 'data_correction' | 'content' | 'account' | 'other'>('privacy');
  const [text, setText] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ack, setAck] = useState<{ id: string; acknowledgedBy: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) {
      setError(lang === 'en' ? 'Please provide details of your grievance.' : 'कृपया अपनी शिकायत का विवरण दें।');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const res = await fetch(`${PROFILES_API_URL}/grievances`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          text: email ? `[Contact Email: ${email.trim()}]\n\n${text.trim()}` : text.trim(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || data.title || 'Could not record grievance');
      }

      const data = await res.json();
      setAck(data);
      setText('');
      setEmail('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full min-h-screen flex flex-col bg-warm-paper text-charcoal dark:bg-charcoal-deep dark:text-warm-paper">
      <PublicHeader />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <header className="mb-10 pb-8 border-b border-sand-border dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand/60 dark:bg-white/10 text-xs font-semibold text-charcoal/80 dark:text-warm-paper/80 mb-3">
              <span>DPDP Act 2023</span>
              <span aria-hidden="true">•</span>
              <span>IT Rules 2021 Redressal</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-charcoal dark:text-warm-paper">
              {lang === 'en' ? 'Grievance Redressal' : 'शिकायत निवारण'}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-charcoal/70 dark:text-warm-paper/70 max-w-2xl">
              {lang === 'en'
                ? 'Statutory redressal mechanism for Indian data principals under the Digital Personal Data Protection Act, 2023 and Information Technology Rules, 2021.'
                : 'डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 और आईटी नियम, 2021 के तहत भारतीय नागरिकों के लिए वैधानिक शिकायत निवारण प्रणाली।'}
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

        {/* Grievance Officer Details */}
        <section className="mb-10 p-6 rounded-2xl bg-sand/40 dark:bg-white/5 border border-sand-border dark:border-white/10 space-y-3">
          <h2 className="text-base font-bold text-charcoal dark:text-warm-paper">
            {lang === 'en' ? 'Statutory Grievance Officer' : 'वैधानिक शिकायत अधिकारी'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-charcoal/80 dark:text-warm-paper/80">
            <div>
              <p className="font-semibold text-charcoal dark:text-warm-paper">Grievance Officer & DPO</p>
              <p>OneBridge Technologies Private Limited</p>
              <p>Bengaluru, Karnataka, India</p>
            </div>
            <div>
              <p className="font-semibold text-charcoal dark:text-warm-paper">Contact Channels</p>
              <p>Email: grievance@onebridge.in</p>
              <p>Statutory SLA: Acknowledgment within 24 hours</p>
            </div>
          </div>
        </section>

        {/* Submission Form */}
        <section className="p-6 sm:p-8 rounded-2xl bg-sand/20 dark:bg-white/[0.03] border border-sand-border dark:border-white/10">
          <h2 className="text-xl font-bold mb-4 text-charcoal dark:text-warm-paper">
            {lang === 'en' ? 'Lodge a Formal Grievance' : 'औपचारिक शिकायत दर्ज करें'}
          </h2>

          {ack && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-300 text-sm space-y-2">
              <p className="font-bold">
                {lang === 'en' ? 'Statutory Acknowledgment Issued' : 'वैधानिक पावती जारी की गई'}
              </p>
              <p>
                {lang === 'en' ? 'Ticket Reference: ' : 'शिकायत संदर्भ संख्या: '}
                <span className="font-mono font-bold text-emerald-200">{ack.id}</span>
              </p>
              <p>
                {lang === 'en'
                  ? `Acknowledgment recorded. Expected initial response by ${new Date(ack.acknowledgedBy).toLocaleString()}.`
                  : `पावती दर्ज की गई। प्रारंभिक उत्तर की अपेक्षित समय-सीमा: ${new Date(ack.acknowledgedBy).toLocaleString()}।`}
              </p>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-charcoal/80 dark:text-warm-paper/80">
                {lang === 'en' ? 'Category of Grievance' : 'शिकायत की श्रेणी'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'privacy' | 'data_correction' | 'content' | 'account' | 'other')}
                className="w-full rounded-xl border border-sand-border dark:border-white/15 bg-white dark:bg-charcoal px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#f37021]"
              >
                <option value="privacy">
                  {lang === 'en' ? 'Privacy & Unauthorized Processing' : 'गोपनीयता और अनधिकृत डेटा उपयोग'}
                </option>
                <option value="data_correction">
                  {lang === 'en' ? 'Data Rectification & Erasure' : 'डेटा सुधार एवं मिटाने का अनुरोध'}
                </option>
                <option value="content">
                  {lang === 'en' ? 'Objectionable or Harmful Content' : 'आपत्तिजनक या हानिकारक सामग्री'}
                </option>
                <option value="account">
                  {lang === 'en' ? 'Account Access & Security' : 'खाता पहुंच और सुरक्षा'}
                </option>
                <option value="other">
                  {lang === 'en' ? 'Other Statutory Grievance' : 'अन्य वैधानिक शिकायत'}
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-charcoal/80 dark:text-warm-paper/80">
                {lang === 'en' ? 'Your Contact Email (for updates)' : 'आपका संपर्क ईमेल (अपडेट के लिए)'}
              </label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-sand-border dark:border-white/15 bg-white dark:bg-charcoal px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#f37021]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-charcoal/80 dark:text-warm-paper/80">
                {lang === 'en' ? 'Grievance Description' : 'शिकायत का विवरण'}
              </label>
              <textarea
                rows={5}
                maxLength={3000}
                required
                placeholder={
                  lang === 'en'
                    ? 'State the facts, URLs or handles involved, specific dates, and desired redressal...'
                    : 'तथ्य, संबंधित यूआरएल या हैंडल, तारीखें और अपेक्षित समाधान दर्ज करें...'
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full rounded-xl border border-sand-border dark:border-white/15 bg-white dark:bg-charcoal p-3.5 text-sm focus:outline-none focus:border-[#f37021]"
              />
              <p className="text-right text-xs text-charcoal/50 dark:text-warm-paper/50">
                {text.length} / 3000
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-[#f37021] text-[#131213] font-bold text-sm hover:bg-[#e06316] transition disabled:opacity-50 min-h-[44px]"
              >
                {submitting
                  ? (lang === 'en' ? 'Submitting...' : 'दर्ज किया जा रहा है...')
                  : (lang === 'en' ? 'Submit Formal Grievance' : 'शिकायत दर्ज करें')}
              </button>
            </div>
          </form>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
