import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const allowedOrigins = new Set(['https://onoja-dev-portfolio.pages.dev', 'https://onoja.is-a.dev', 'http://localhost:5173']);
const recipient = 'onojamondayojonugba@gmail.com';
const sender = 'Onoja.dev Portfolio <portfolio@careercarecenter.com.ng>';
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
function cors(origin: string | null) { return origin && allowedOrigins.has(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}; }
function respond(status: number, body: Record<string, unknown>, origin: string | null) { return new Response(JSON.stringify(body), { status, headers: { ...headers, ...cors(origin) } }); }
function normalize(value: unknown, max: number): string | null { if (typeof value !== 'string') return null; const result = value.trim().replace(/\r\n?/g, '\n'); return result.length > 0 && result.length <= max ? result : null; }
function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch); }
function validEmail(value: string) { return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('origin');
  if (request.method === 'OPTIONS') {
    if (!origin || !allowedOrigins.has(origin)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: { ...cors(origin), 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' } });
  }
  if (request.method !== 'POST') return respond(405, { error: 'Method not allowed' }, origin);
  if (!origin || !allowedOrigins.has(origin)) return respond(403, { error: 'Origin not allowed' }, origin);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return respond(415, { error: 'Content-Type must be application/json' }, origin);
  const length = Number(request.headers.get('content-length') ?? '0');
  if (!Number.isFinite(length) || length > 8192) return respond(413, { error: 'Request body too large' }, origin);
  let input: Record<string, unknown>;
  try { const parsed = await request.json(); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return respond(400, { error: 'Invalid request' }, origin); input = parsed as Record<string, unknown>; }
  catch { return respond(400, { error: 'Invalid JSON' }, origin); }
  if (typeof input.website === 'string' && input.website.trim()) return respond(200, { success: true, notificationSent: true }, origin);
  const name = normalize(input.name, 100);
  const email = normalize(input.email, 254)?.toLowerCase() ?? null;
  const subject = normalize(input.subject, 150);
  const message = normalize(input.message, 5000);
  if (!name || name.length < 2 || !email || !validEmail(email) || !subject || subject.length < 3 || !message || message.length < 10) return respond(400, { error: 'Please check the name, email, subject, and message fields.' }, origin);
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!url || !serviceKey || !resendKey) { console.error('Contact notification is missing server configuration'); return respond(503, { error: 'Contact service is not fully configured yet.' }, origin); }
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { count, error: countError } = await db.from('contact_messages').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', new Date(Date.now() - 15 * 60 * 1000).toISOString());
  if (countError) { console.error('Contact rate-limit query failed', { code: countError.code }); return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin); }
  if ((count ?? 0) >= 3) return respond(429, { error: 'Too many messages. Please try again later.' }, origin);
  const { error: insertError } = await db.from('contact_messages').insert({ name, email, subject, message });
  if (insertError) { console.error('Contact message insert failed', { code: insertError.code }); return respond(503, { error: 'Your message could not be saved. Please try again.' }, origin); }
  const textBody = ['New message from your Onoja.dev portfolio', '', 'Name: ' + name, 'Email: ' + email, 'Subject: ' + subject, '', message].join('\n');
  const html = '<h2>New message from your Onoja.dev portfolio</h2><p><strong>Name:</strong> ' + escapeHtml(name) + '</p><p><strong>Email:</strong> ' + escapeHtml(email) + '</p><p><strong>Subject:</strong> ' + escapeHtml(subject) + '</p><hr><p>' + escapeHtml(message).replace(/\n/g, '<br>') + '</p>';
  try {
    const mail = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: sender, to: [recipient], reply_to: email, subject: 'Portfolio message: ' + subject, text: textBody, html }) });
    if (!mail.ok) { console.error('Resend email failed', { status: mail.status }); return respond(200, { success: true, notificationSent: false }, origin); }
  } catch (error) { console.error('Resend request failed', error instanceof Error ? error.message : 'unknown error'); return respond(200, { success: true, notificationSent: false }, origin); }
  return respond(200, { success: true, notificationSent: true }, origin);
});
