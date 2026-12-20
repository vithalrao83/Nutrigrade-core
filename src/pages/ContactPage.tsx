import React, { useState } from 'react';
import { CheckCircle2, Loader2, Mail, MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

const TOPICS = [
  { value: 'general', label: 'General Question' },
  { value: 'label_feedback', label: 'Label / Scoring Feedback' },
  { value: 'bug_report', label: 'Report a Bug' },
  { value: 'research', label: 'Scientific / Research Inquiry' },
  { value: 'partnership', label: 'Partnership' },
] as const;

export function ContactPage() {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [topic, setTopic] = useState<(typeof TOPICS)[number]['value']>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please include a message of at least 10 characters.');
      return;
    }

    if (!supabase) {
      setError('Backend connection is not configured yet.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: dbError } = await supabase.from('contact_messages').insert({
        name: name.trim(),
        email: email.trim(),
        topic,
        message: message.trim(),
        user_id: user?.id ?? null,
        status: 'new',
      });
      if (dbError) {
        setError('Could not submit your message right now. Please try again in a moment.');
      } else {
        setSubmitted(true);
        setName('');
        setMessage('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="max-w-2xl">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--brand-soft)',
            borderColor: 'var(--brand-soft-border)',
            color: 'var(--brand-text)',
          }}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Get in Touch
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
          Contact Nutrigrade
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Spotted a label extraction mistake, missing Indian brand, or scoring edge case? Share it with us — real
          product feedback directly improves accuracy.
        </p>
      </div>

      <div className="mt-9 grid gap-6 md:grid-cols-12">
        <div className="md:col-span-8">
          <div className="surface-card-elevated rounded-3xl p-6 sm:p-8">
            {submitted ? (
              <div className="py-8 text-center animate-fade-up">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                  <CheckCircle2 className="h-8 w-8" />
                </span>
                <h2 className="mt-4 font-display text-xl font-bold text-[var(--text-primary)]">
                  Message saved — thank you!
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  We&apos;ve recorded your feedback in our database and will review it shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="btn-secondary mt-6 rounded-full px-6 py-2.5 text-xs font-semibold"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-topic" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Topic
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as (typeof TOPICS)[number]['value'])}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    {TOPICS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about the product, barcode, issue, or suggestion..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-brand inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {submitting ? 'Sending…' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>

        <aside className="md:col-span-4 space-y-4">
          <div className="surface-card rounded-2xl p-5">
            <Mail className="h-5 w-5 text-[var(--brand)]" />
            <h2 className="mt-3 font-display text-sm font-bold text-[var(--text-primary)]">What helps us fastest</h2>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4">
              <li>Product brand, name &amp; pack size</li>
              <li>Barcode number (if printed)</li>
              <li>Which field looked incorrect or unclear</li>
            </ul>
          </div>
          <div className="surface-card rounded-2xl p-5">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">Privacy Note</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Messages submitted here are stored privately in Supabase with write-only access rules — other users can
              never read your contact details.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
