import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Mail, Github, Linkedin, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useReveal } from '@/hooks/useReveal';
import { profile } from '@/data/portfolio';

type Status = 'idle' | 'submitting' | 'success' | 'successNoNotification' | 'error';
type TurnstileState = 'loading' | 'ready' | 'error';
type TurnstileWidget = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: string;
    callback: (token: string) => void;
    'expired-callback': () => void;
    'error-callback': () => void;
  }) => string;
  remove: (widgetId: string) => void;
  reset: (widgetId: string) => void;
};
declare global {
  interface Window { turnstile?: TurnstileWidget }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTHS = { name: 100, email: 254, subject: 150, message: 5000 };
const TURNSTILE_ACTION = 'portfolio_contact';
const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? '';

export function Contact() {
  const ref = useReveal<HTMLDivElement>();
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileState, setTurnstileState] = useState<TurnstileState>('loading');
  const [turnstileRetry, setTurnstileRetry] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!turnstileSiteKey || !turnstileContainer.current) return;
    let cancelled = false;
    let widgetId: string | null = null;
    let script: HTMLScriptElement | null = null;
    let loadTimeout: number | undefined;

    const clearLoadTimeout = () => {
      if (loadTimeout !== undefined) window.clearTimeout(loadTimeout);
      loadTimeout = undefined;
    };

    const fail = () => {
      if (cancelled) return;
      clearLoadTimeout();
      setTurnstileToken('');
      setTurnstileState('error');
    };

    const renderWidget = () => {
      if (cancelled || widgetId || !window.turnstile || !turnstileContainer.current) return;
      try {
        widgetId = window.turnstile.render(turnstileContainer.current, {
          sitekey: turnstileSiteKey,
          action: TURNSTILE_ACTION,
          callback: (token) => {
            setTurnstileToken(token);
            setTurnstileState('ready');
          },
          'expired-callback': () => setTurnstileToken(''),
          'error-callback': fail,
        });
        turnstileWidgetId.current = widgetId;
        setTurnstileState('ready');
        clearLoadTimeout();
      } catch {
        fail();
      }
    };

    setTurnstileState('loading');
    if (window.turnstile) {
      renderWidget();
    } else {
      script = document.querySelector<HTMLScriptElement>('script[data-portfolio-turnstile]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.portfolioTurnstile = 'true';
      }
      script.addEventListener('load', renderWidget);
      script.addEventListener('error', fail, { once: true });
      if (!document.head.contains(script)) document.head.appendChild(script);
      loadTimeout = window.setTimeout(fail, 15_000);
    }

    return () => {
      cancelled = true;
      clearLoadTimeout();
      script?.removeEventListener('load', renderWidget);
      script?.removeEventListener('error', fail);
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
      turnstileWidgetId.current = null;
    };
  }, [turnstileRetry]);

  const retryTurnstile = () => {
    setTurnstileToken('');
    setStatus('idle');
    document.querySelector('script[data-portfolio-turnstile]')?.remove();
    setTurnstileRetry((attempt) => attempt + 1);
  };

  const validate = (data: Record<string, string>) => {
    const next: Record<string, string> = {};
    if (!data.name || data.name.trim().length < 2) next.name = 'Please enter your name.';
    else if (data.name.length > MAX_LENGTHS.name) next.name = 'Name must be 100 characters or fewer.';
    if (!data.email || !EMAIL_RE.test(data.email)) next.email = 'Please enter a valid email address.';
    else if (data.email.length > MAX_LENGTHS.email) next.email = 'Email must be 254 characters or fewer.';
    if (!data.subject || data.subject.trim().length < 3) next.subject = 'Please add a subject.';
    else if (data.subject.length > MAX_LENGTHS.subject) next.subject = 'Subject must be 150 characters or fewer.';
    if (!data.message || data.message.trim().length < 10) next.message = 'Message must be at least 10 characters.';
    else if (data.message.length > MAX_LENGTHS.message) next.message = 'Message must be 5,000 characters or fewer.';
    return next;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    setStatus('idle');

    if (String(formData.get('website') ?? '').trim()) {
      form.reset();
      setStatus('idle');
      return;
    }

    const data = {
      name: String(formData.get('name') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      subject: String(formData.get('subject') ?? '').trim(),
      message: String(formData.get('message') ?? '').trim(),
      turnstileToken,
    };

    const validation = validate(data);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    if (!turnstileSiteKey || !turnstileToken) {
      setStatus('error');
      return;
    }
    setStatus('submitting');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await response.json() as { success?: boolean; notificationSent?: boolean };
      if (!response.ok || !result.success) throw new Error('The contact request was not accepted.');
      setStatus(result.notificationSent === false ? 'successNoNotification' : 'success');
      setErrors({});
      form.reset();
    } catch {
      setStatus('error');
    } finally {
      setTurnstileToken('');
      if (turnstileWidgetId.current && window.turnstile) {
        window.turnstile.reset(turnstileWidgetId.current);
      }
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
          <div className="space-y-4">
            <a href={`mailto:${profile.email}`} className="card-surface card-surface-hover flex items-center gap-4 p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                <Mail className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">Email</p>
                <p className="text-sm font-medium text-navy-700 dark:text-navy-200">{profile.email}</p>
              </div>
            </a>

            <a href={profile.github} target="_blank" rel="noopener noreferrer" className="card-surface card-surface-hover flex items-center gap-4 p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                <Github className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">GitHub</p>
                <p className="text-sm font-medium text-navy-700 dark:text-navy-200">@{profile.githubHandle}</p>
              </div>
            </a>

            {profile.linkedin ? (
              <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="card-surface card-surface-hover flex items-center gap-4 p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600 dark:text-accent-400">
                  <Linkedin className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">LinkedIn</p>
                  <p className="text-sm font-medium text-navy-700 dark:text-navy-200">View profile</p>
                </div>
              </a>
            ) : (
              <div className="card-surface flex items-center gap-4 p-5 opacity-70">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-200/60 text-navy-400 dark:bg-navy-800 dark:text-navy-500">
                  <Linkedin className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy-400 dark:text-navy-500">LinkedIn</p>
                  <p className="text-sm font-medium text-navy-500 dark:text-navy-400">Link will be added once verified</p>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8" noValidate>
            {(status === 'success' || status === 'successNoNotification') && (
              <div role="status" aria-live="polite" className="mb-5 flex items-start gap-3 rounded-lg border border-success-500/30 bg-success-500/10 p-4 text-sm text-success-600 dark:text-success-400">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">{status === 'success' ? 'Message submitted successfully.' : 'Your message was saved, but the email alert could not be sent.'}</p>
                  <p className="mt-0.5 text-success-600/80 dark:text-success-400/80">{status === 'success' ? "Thank you — I'll get back to you soon." : `Please also email me directly at ${profile.email} so I see your message promptly.`}</p>
                </div>
              </div>
            )}
            {status === 'error' && (
              <div role="alert" aria-live="assertive" className="mb-5 flex items-start gap-3 rounded-lg border border-error-500/30 bg-error-500/10 p-4 text-sm text-error-600 dark:text-error-400">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">
                    {!turnstileSiteKey
                      ? 'The contact form verification is not configured yet.'
                      : 'Something went wrong.'}
                  </p>
                  <p className="mt-0.5 text-error-600/80 dark:text-error-400/80">
                    Please try again, or email me directly at {profile.email}.
                  </p>
                </div>
              </div>
            )}

            {!turnstileSiteKey && (
              <p className="mb-5 rounded-lg border border-navy-200 bg-navy-50 p-3 text-sm text-navy-600 dark:border-navy-700 dark:bg-navy-900 dark:text-navy-300">
                The secure form is awaiting verification setup. Please email me directly at {profile.email}.
              </p>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Name" name="name" error={errors.name} placeholder="Your name" maxLength={MAX_LENGTHS.name} autoComplete="name" />
              <Field label="Email" name="email" type="email" error={errors.email} placeholder="you@example.com" maxLength={MAX_LENGTHS.email} autoComplete="email" />
            </div>
            <div className="mt-5">
              <Field label="Subject" name="subject" error={errors.subject} placeholder="What's this about?" maxLength={MAX_LENGTHS.subject} />
            </div>
            <div className="mt-5">
              <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-navy-700 dark:text-navy-200">
                Message
              </label>
              <textarea
                id="message"
                name="message"
                rows={5}
                maxLength={MAX_LENGTHS.message}
                required
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'message-error' : undefined}
                placeholder="Tell me about your project or opportunity..."
                className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/40 dark:bg-navy-950 dark:text-navy-100 dark:placeholder:text-navy-600 ${errors.message ? 'border-error-500' : 'border-navy-200 dark:border-navy-700'}`}
              />
              {errors.message && <p id="message-error" className="mt-1.5 text-xs text-error-500">{errors.message}</p>}
              <p className="mt-1 text-right text-xs text-navy-400">Maximum 5,000 characters</p>
            </div>

            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <div ref={turnstileContainer} className="mt-5 min-h-16" aria-label="Bot verification" />
            {turnstileSiteKey && turnstileState === 'loading' && (
              <p role="status" className="mt-2 text-sm text-navy-500 dark:text-navy-400">
                Loading secure bot verification…
              </p>
            )}
            {turnstileSiteKey && turnstileState === 'error' && (
              <div role="alert" aria-live="assertive" className="mt-3 rounded-lg border border-error-500/30 bg-error-500/10 p-4 text-sm text-error-600 dark:text-error-400">
                <p className="font-semibold">Secure verification could not load.</p>
                <p className="mt-1">
                  Check your connection and allow challenges.cloudflare.com, then retry. You can also email me directly at {profile.email}.
                </p>
                <button type="button" onClick={retryTurnstile} className="mt-3 rounded-md border border-current px-3 py-1.5 font-semibold">
                  Retry verification
                </button>
              </div>
            )}

            <button type="submit" disabled={status === 'submitting' || !turnstileSiteKey || !turnstileToken} className="btn-primary mt-6 w-full justify-center sm:w-auto">
              {status === 'submitting' ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</>
              ) : (
                <><Send className="h-4 w-4" /> Send Message</>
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
  maxLength: number;
  autoComplete?: string;
};

function Field({ label, name, type = 'text', placeholder, error, maxLength, autoComplete }: FieldProps) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-navy-700 dark:text-navy-200">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete={autoComplete}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-navy-900 placeholder:text-navy-400 transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/40 dark:bg-navy-950 dark:text-navy-100 dark:placeholder:text-navy-600 ${error ? 'border-error-500' : 'border-navy-200 dark:border-navy-700'}`}
      />
      {error && <p id={`${name}-error`} className="mt-1.5 text-xs text-error-500">{error}</p>}
    </div>
  );
}
