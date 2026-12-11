import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Lock, ShieldCheck, Sparkles, CreditCard, FileSpreadsheet } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { SafeImage } from '../../components/SafeImage';

const FAQS = [
  {
    q: 'Are accounts, cards, and INR transfers in NexaBank real money?',
    a: 'No. NexaBank operates strictly as a simulated digital banking sandbox for software demonstration and testing. No real bank accounts are opened and no external financial networks are debited.',
  },
  {
    q: 'How does NexaBank ensure balance accuracy during transfers?',
    a: 'All monetary amounts are stored as integer paise (minor INR units) to prevent floating-point drift. Transfers are validated on the Express server with idempotency keys and executed atomically inside Cloud Firestore transactions.',
  },
  {
    q: 'What can the Nexa AI assistant help me with?',
    a: 'Nexa AI analyzes only your authenticated account summary, monthly income vs. expense ratios, and spending categories via the server-side Gemini API. It never requests PINs, passwords, or CVVs and cannot execute transfers automatically.',
  },
  {
    q: 'How are debit and virtual cards secured in the sandbox?',
    a: 'Cards display only masked numbers and non-sensitive demo metadata. CVVs and full primary account numbers are never generated or stored. You can freeze, disable, adjust limits, or permanently block a card in one click.',
  },
];

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="py-14 lg:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4] mb-3">
                NexaBank Digital Platform · Simulated INR Sandbox
              </p>
              <h1
                className="font-display font-extrabold tracking-tight text-[#102A43] dark:text-white leading-[1.08] [text-wrap:balance]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}
              >
                Banking Made Smarter. Simpler. Safer.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Manage multi-account INR balances, execute atomic simulated transfers, control virtual cards, download PDF statements, and review spending with Nexa AI in one unified workspace.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-6 py-3 text-sm font-semibold text-[#172B4D] dark:text-slate-100 transition-colors whitespace-nowrap"
                >
                  Login
                </Link>
              </div>
              <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
                Simulated banking sandbox · Role-based security rules · No real funds involved
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <SafeImage
                  src="/src/assets/images/hero_nexabank_fintech_1796976765357.jpg"
                  alt="NexaBank modern digital banking workspace"
                  className="w-full h-full object-cover"
                  fallbackTitle="NexaBank Digital Workspace"
                />
              </div>
            </div>
          </div>

          {/* 4-column Strip Below Hero Split */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-10 border-t border-slate-200 dark:border-slate-800">
            {[
              { label: 'Atomic Ledger', value: 'Paise-Precision INR', detail: 'Zero floating-point rounding drift' },
              { label: 'Card Controls', value: 'Debit & Virtual', detail: 'Instant freeze, limits, and block' },
              { label: 'Nexa AI Analyst', value: 'Gemini Powered', detail: 'Scoped spending & savings insights' },
              { label: 'Audit & RBAC', value: 'Server Verified', detail: 'Strict ownership and admin trail' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-900/70 p-5"
              >
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[#102A43] dark:text-white">
                  {item.value}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {item.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Highlights - Asymmetric Bento */}
      <section id="features" className="py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">
              Core Capabilities
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#102A43] dark:text-white [text-wrap:balance]">
              Built for complete everyday banking workflows
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 md:grid-cols-2">
              <div className="p-8 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">01. Accounts &amp; Transfers</span>
                  <h3 className="mt-3 font-display text-2xl font-bold text-[#102A43] dark:text-white">
                    Multi-account INR management with atomic settlement
                  </h3>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Open simulated Savings, Current, Salary, and Fixed Deposit accounts. Move funds between your own accounts, internal NexaBank accounts, or saved beneficiaries with idempotency safeguards and instant ledger receipts.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>Unique NXB Account Numbers</span>
                  <span aria-hidden="true">·</span>
                  <span>PDF &amp; CSV Statements</span>
                </div>
              </div>
              <div className="min-h-[240px]">
                <SafeImage
                  src="/src/assets/images/nexabank_card_showcase_1796976764029.jpg"
                  alt="Minimalist matte navy payment card"
                  className="w-full h-full object-cover"
                  fallbackTitle="Simulated Debit & Virtual Cards"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col justify-between">
              <div>
                <CreditCard className="h-6 w-6 text-[#2563EB]" />
                <span className="mt-4 block text-xs font-mono text-slate-500 dark:text-slate-400">
                  02. Card Controls
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-[#102A43] dark:text-white">
                  Instant virtual cards without credential exposure
                </h3>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Issue simulated debit or virtual cards with masked digits, adjust monthly spending limits, freeze on demand, or permanently block lost cards.
                </p>
              </div>
              <Link
                to="/register"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline"
              >
                Explore card controls <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
              <FileSpreadsheet className="h-6 w-6 text-[#06B6D4]" />
              <span className="mt-4 block text-xs font-mono text-slate-500 dark:text-slate-400">
                03. Utility &amp; Bill Hub
              </span>
              <h3 className="mt-2 font-display text-xl font-bold text-[#102A43] dark:text-white">
                Eight biller categories with instant receipts
              </h3>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Pay simulated Electricity, Water, Broadband, Mobile Recharge, Gas, Insurance, and Credit Card bills directly from active accounts with verifiable ledger entries.
              </p>
            </div>

            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-xl">
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  04. Statements &amp; Governance
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-[#102A43] dark:text-white">
                  Complete transaction filters, PDF statements, and admin oversight
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Filter transactions by category, status, or date range, export CSV ledgers, download PDF statements with opening and closing balances, and manage disputes via an audited Admin Console.
                </p>
              </div>
              <Link
                to="/login"
                className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-[#102A43] dark:bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                View Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section id="security" className="py-16 lg:py-24 bg-white dark:bg-[#0F172A] border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <SafeImage
                src="/src/assets/images/nexabank_vault_security_1796976764382.jpg"
                alt="Precision titanium security vault architecture"
                className="w-full h-full object-cover"
                fallbackTitle="Zero-Trust Security Architecture"
              />
            </div>
          </div>
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">
              Defense-in-Depth Architecture
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#102A43] dark:text-white [text-wrap:balance]">
              Engineered to prevent tampering and negative balances
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Every financial mutation passes through authenticated server validation, rate limiting, and atomic Firestore security rules that bind balance adjustments directly to immutable ledger entries.
            </p>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                { title: 'Token-Verified APIs', desc: 'Firebase ID tokens verified on Express before every financial validation or AI call.' },
                { title: 'Immutable Ledger', desc: 'Transactions cannot be edited or deleted once committed, preserving full auditability.' },
                { title: 'Cooling-Off Guard', desc: 'Newly added beneficiaries trigger clear confirmation and cooling-off protection.' },
                { title: 'Lockout & Activity Trail', desc: 'Failed login tracking, 30-minute session timeout, and per-device login history.' },
              ].map((sec) => (
                <div key={sec.title} className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#102A43] dark:text-white">
                    <Lock className="h-4 w-4 text-[#2563EB]" />
                    {sec.title}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {sec.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Nexa AI Showcase */}
      <section className="py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">
              Nexa AI Financial Assistant
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#102A43] dark:text-white [text-wrap:balance]">
              Plain-language answers grounded in your own ledger
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Ask Nexa AI to break down monthly expenses, identify your highest spending category, compare income against outflows, or suggest practical savings habits—powered securely on our backend.
            </p>
            <div className="mt-6 space-y-3">
              {[
                'How much did I spend on utility bills this month?',
                'Compare my monthly income and expenses in INR.',
                'Summarize my last 5 transactions and top category.',
              ].map((prompt) => (
                <div
                  key={prompt}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-[#172B4D] dark:text-slate-200"
                >
                  <Sparkles className="h-4 w-4 text-[#06B6D4] shrink-0" />
                  <span>&ldquo;{prompt}&rdquo;</span>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <SafeImage
                src="/src/assets/images/nexabank_ai_studio_1796976765321.jpg"
                alt="Financial advisor analyzing workspace metrics"
                className="w-full h-full object-cover"
                fallbackTitle="Nexa AI Advisory Studio"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 bg-white dark:bg-[#0F172A] border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">How It Works</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#102A43] dark:text-white">
              From sign-up to full digital banking in three steps
            </h2>
          </div>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01. Create & Verify Account',
                desc: 'Sign in with Google or register via email verification to provision your simulated INR Savings account and starter debit card.',
              },
              {
                step: '02. Transact & Pay Bills',
                desc: 'Add beneficiaries, transfer funds atomically between NexaBank accounts, pay simulated utility bills, and manage card limits.',
              },
              {
                step: '03. Track & Export Insights',
                desc: 'Review Income vs Expense charts, ask Nexa AI for monthly summaries, and download PDF statements or CSV ledgers anytime.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-900 p-6"
              >
                <h3 className="font-display text-lg font-bold text-[#102A43] dark:text-white">
                  {item.step}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 lg:py-24">
        <div className="max-w-[900px] mx-auto px-6">
          <div className="text-center">
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">Questions &amp; Answers</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#102A43] dark:text-white">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="mt-10 divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="p-6">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left"
                  >
                    <span className="font-display text-base font-semibold text-[#172B4D] dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom CTA */}
          <div className="mt-14 rounded-xl bg-[#102A43] dark:bg-slate-900 border border-slate-800 p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-white">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#06B6D4]">
                <ShieldCheck className="h-4 w-4" />
                Ready to explore the simulated workspace
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold">
                Start banking with NexaBank today
              </h3>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              Create Free Sandbox Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
