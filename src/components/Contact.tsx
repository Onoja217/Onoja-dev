import { useState } from 'react';
import type { FormEvent } from 'react';
import { Mail, Github, Linkedin, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { profile } from '@/data/portfolio';
import { supabase } from '@/lib/supabase';

type Status = 'idle' | 'submitting' | 'success' | 'error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Contact() {
  const ref = useReveal<HTMLDivElement>();
  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (data: Record<string, string>) => {
    const next: Record<string, string> = {};
    if (!data.name || data.name.trim().length < 2) next.name = 'Please enter your name.';
    if (!data.email || !EMAIL_RE.test(data.email)) next.email = 'Please enter a valid email address.';
    if (!data.subject || data.subject.trim().length < 3) next.subject = 'Please add a subject.';
    if (!data.message || data.message.trim().length < 10) next.message = 'Message must be at least 10 characters.';
    return next;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const data = {
      name: String(formData.get('name') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      subject: String(formData.get('subject') ?? '').trim(),
      message: String(formData.get('message') ?? '').trim(),
    };

    const validation = validate(data);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setStatus('submitting');
    try {
      const { error } = await supabase.from('contact_messages').insert({
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
      });
      if (error) throw error;
      setStatus('success');
      form.reset();
    } catch {
      setStatus('error');
    }
  };

  return (
    <section id="contact" className="section-pad scroll-mt-20 bg-white dark:bg-navy-900/40">
      <div ref={ref} className="reveal container-content">
        <div className="max-w-2xl">
          <p className="heading-eyebrow">Contact</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 dark:text-navy-50 sm:text-4xl">
            Let's build something together.
          </h2>
          <p className="mt-4 text-navy-600 dark:text-navy-300">
            Open to job opportunities, internships, collaborations, and professional networking. Send
            a message and I'll get back to you.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.3fr]">
          {/* Contact details */}
          <div className="space-y-4">
            <a
              href={`mailto:${profile.email}`}
              className="card-surface card-surface-hover flex items-center gap-4 p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                <Mail className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">
                  Email
                </p>
                <p className="text-sm font-medium text-navy-700 dark:text-navy-200">{profile.email}</p>
              </div>
            </a>

            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="card-surface card-surface-hover flex items-center gap-4 p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                <Github className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">
                  GitHub
                </p>
                <p className="text-sm font-medium text-navy-700 dark:text-navy-200">
                  @{profile.githubHandle}
                </p>
              </div>
            </a>

            {profile.linkedin ? (
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="card-surface card-surface-hover flex items-center gap-4 p-5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                  <Linkedin className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">
                    LinkedIn
                  </p>
                  <p className="text-sm font-medium text-navy-700 dark:text-navy-200">View profile</p>
                </div>
              </a>
            ) : (
              <div className="card-surface flex items-center gap-4 p-5 opacity-70">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-200/60 text-navy-400 dark:bg-navy-800 dark:text-navy-500">
                  <Linkedin className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">
                    LinkedIn
                  </p>
                  <p className="text-sm font-medium text-navy-500 dark:text-navy-400">
                    Link will be added once verified
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8" noValidate>
            {status === 'success' && (
              <div className="mb-5 flex items-start gap-3 rounded-lg border border-success-500/30 bg-success-500/10 p-4 text-sm text-success-600 dark:text-success-400">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Message sent successfully.</p>
                  <p className="mt-0.5 text-success-600/80 dark:text-success-400/80">
                    Thank you — I'll get back to you soon.
                  </p>
                </div>
              </div>
            )}
            {status === 'error' && (
              <div className="mb-5 flex items-start gap-3 rounded-lg border border-error-500/30 bg-error-500/10 p-4 text-sm text-error-600 dark:text-error-400">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Something went wrong.</p>
                  <p className="mt-0.5 text-error-600/80 dark:text-error-400/80">
                    Please try again, or email me directly at {profile.email}.
                  </p>
                </div>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Name"
                name="name"
                error={errors.name}
                placeholder="Your name"
              />
              <Field
                label="Email"
                name="email"
                type="email"
                error={errors.email}
                placeholder="you@example.com"
              />
            </div>
            <div className="mt-5">
              <Field
                label="Subject"
                name="subject"
                error={errors.subject}
                placeholder="What's this about?"
              />
            </div>
            <div className="mt-5">
              <label
                htmlFor="message"
                className="mb-1.5 block text-sm font-medium text-navy-700 dark:text-navy-200"
              >
                Message
              </label>
              <textarea
                id="message"
                name="message"
                rows={5}
                placeholder="Tell me about your project or opportunity..."
                className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/40 dark:bg-navy-950 dark:text-navy-100 dark:placeholder:text-navy-600 ${
                  errors.message
                    ? 'border-error-500'
                    : 'border-navy-200 dark:border-navy-700'
                }`}
              />
              {errors.message && (
                <p className="mt-1.5 text-xs text-error-500">{errors.message}</p>
              )}
            </div>

            {/* Honeypot anti-spam field (hidden from users) */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />

            <button
              type="submit"
              disabled={status === 'submitting'}
              className="btn-primary mt-6 w-full justify-center sm:w-auto"
            >
              {status === 'submitting' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" /> Send Message
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

type FieldProps = {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  error?: string;
};

function Field({ label, name, type = 'text', placeholder, error }: FieldProps) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-sm font-medium text-navy-700 dark:text-navy-200"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/40 dark:bg-navy-950 dark:text-navy-100 dark:placeholder:text-navy-600 ${
          error ? 'border-error-500' : 'border-navy-200 dark:border-navy-700'
        }`}
      />
      {error && <p className="mt-1.5 text-xs text-error-500">{error}</p>}
    </div>
  );
}
