import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Layers, Cpu, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';

export function AboutPage() {
  return (
    <PublicLayout>
      <section className="py-16 max-w-[1080px] mx-auto px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">About NexaBank</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#102A43] dark:text-white [text-wrap:balance]">
            Modern digital banking architecture built with precision and transparency
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            NexaBank is a full-stack simulated online banking system engineered to demonstrate real-world ledger discipline, role-based access governance, and responsible AI-assisted financial clarity.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: ShieldCheck,
              title: 'Security First',
              desc: 'Token-verified REST validation, Firestore security rules enforcing atomic balance changes, and immutable audit logs.',
            },
            {
              icon: Layers,
              title: 'Paise-Precision Ledger',
              desc: 'Every INR calculation uses integer minor units (paise) to eliminate floating-point rounding discrepancies across statements.',
            },
            {
              icon: Cpu,
              title: 'Responsible Nexa AI',
              desc: 'Server-side Gemini integration scoped strictly to the authenticated customer’s non-sensitive summary without autonomous execution.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
              >
                <Icon className="h-6 w-6 text-[#2563EB]" />
                <h2 className="mt-4 font-display text-lg font-bold text-[#102A43] dark:text-white">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
          <h2 className="font-display text-xl font-bold text-[#102A43] dark:text-white">
            Sandbox &amp; Compliance Notice
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span>All accounts, balances, transfers, cards, and bill payments are simulated records stored in Cloud Firestore.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span>No real payment networks, CVVs, or live banking credentials are created or stored.</span>
            </li>
          </ul>
          <div className="mt-6">
            <Link
              to="/register"
              className="inline-flex items-center rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              Open Sandbox Workspace
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
