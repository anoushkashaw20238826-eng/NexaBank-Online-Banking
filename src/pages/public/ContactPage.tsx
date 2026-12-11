import React, { useState } from 'react';
import { Mail, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { useToast } from '../../contexts/ToastContext';

export function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit inquiry.');
      setTicketRef(data.ticketReference);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Inquiry submitted', 'success', `Reference: ${data.ticketReference}`);
    } catch (err) {
      showToast('Submission failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="py-16 max-w-[1080px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">Contact Us</p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#102A43] dark:text-white">
              Reach NexaBank Digital Support
            </h1>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Have questions about the simulated banking workspace, account setup, or admin controls? Send us a message and receive an instant inquiry reference.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                <Mail className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Support Email</div>
                  <div className="text-slate-500 dark:text-slate-400">support@sandbox.nexabank.in</div>
                </div>
              </div>
              <div className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                <Phone className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Helpdesk Line</div>
                  <div className="text-slate-500 dark:text-slate-400">+91 22 4000 8800 (Sandbox Demo)</div>
                </div>
              </div>
              <div className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                <MapPin className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Operations Hub</div>
                  <div className="text-slate-500 dark:text-slate-400">Bandra Kurla Complex, Mumbai 400051</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
              {ticketRef ? (
                <div className="py-6 text-center">
                  <CheckCircle2 className="h-12 w-12 text-[#16A34A] mx-auto" />
                  <h2 className="mt-4 font-display text-xl font-bold text-[#102A43] dark:text-white">
                    Message Received
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Your inquiry reference is <span className="font-mono font-semibold">{ticketRef}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTicketRef(null)}
                    className="mt-6 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Aarav Mehta"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Subject
                    </label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Question about simulated accounts"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Message
                    </label>
                    <textarea
                      required
                      minLength={10}
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Describe how we can assist you..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-[#2563EB] hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
                  >
                    {submitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
