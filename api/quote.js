/**
 * Vercel Serverless (Edge): receive quote / contact form submissions.
 *
 * Env (Vercel → Project → Settings → Environment Variables):
 *   NOTIFY_EMAIL      - where leads are sent (required)
 *   RESEND_API_KEY    - https://resend.com (required for email)
 *   RESEND_FROM       - e.g. "Crest Pep <onboarding@resend.dev>" or your verified domain
 *   TELEGRAM_BOT_TOKEN (optional)
 *   TELEGRAM_CHAT_ID   (optional)
 *   WEBHOOK_URL        (optional) POST JSON copy to Sheets/Make/n8n/etc.
 *   INTAKE_SECRET      (optional) if set, require header x-intake-secret
 */

export const config = { runtime: 'edge' };

const HONEYPOT_KEYS = ['inn_hp_field', 'website', 'url_hp'];

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-intake-secret',
  };
}

function json(body, status = 200, origin = '*') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

function refId() {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CP-${t}-${r}`;
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) {
    if (obj[k] != null && String(obj[k]).trim() !== '') out[k] = String(obj[k]).trim();
  }
  return out;
}

async function parseBody(request) {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    const data = await request.json();
    return data && typeof data === 'object' ? data : {};
  }
  if (ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const fd = await request.formData();
    const data = {};
    fd.forEach((v, k) => {
      data[k] = typeof v === 'string' ? v : v.name || '';
    });
    return data;
  }
  // fallback try formData
  try {
    const fd = await request.formData();
    const data = {};
    fd.forEach((v, k) => {
      data[k] = typeof v === 'string' ? v : '';
    });
    return data;
  } catch {
    return {};
  }
}

function isHoneypot(data) {
  return HONEYPOT_KEYS.some((k) => data[k] && String(data[k]).trim() !== '');
}

function formatEmailHtml(lead, ref) {
  const rows = Object.entries(lead)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee;color:#64748b;font-size:13px;width:140px">${escapeHtml(
          k
        )}</td><td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:14px;color:#0f172a;white-space:pre-wrap">${escapeHtml(
          v
        )}</td></tr>`
    )
    .join('');
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#f8fafc;padding:24px">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
    <div style="background:#235497;color:#fff;padding:16px 20px;font-weight:700;font-size:16px">New inquiry · ${escapeHtml(ref)}</div>
    <table style="width:100%;border-collapse:collapse">${rows}</table>
  </div></body></html>`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendResend({ to, from, subject, html, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is not configured');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.message || `Resend error ${res.status}`);
  }
  return body;
}

async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  });
}

async function sendWebhook(payload) {
  const url = process.env.WEBHOOK_URL;
  if (!url) return;
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export default async function handler(request) {
  const origin = request.headers.get('origin') || '*';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (request.method !== 'POST') {
    return json({ success: false, data: { message: 'Method not allowed' } }, 405, origin);
  }

  const secret = process.env.INTAKE_SECRET;
  if (secret && request.headers.get('x-intake-secret') !== secret) {
    return json({ success: false, data: { message: 'Unauthorized' } }, 401, origin);
  }

  let data;
  try {
    data = await parseBody(request);
  } catch {
    return json({ success: false, data: { message: 'Invalid body' } }, 400, origin);
  }

  // Silent success for bots (honeypot filled)
  if (isHoneypot(data)) {
    return json({ success: true, data: { ref: refId() } }, 200, origin);
  }

  const name = (data.name || '').trim();
  const email = (data.email || '').trim();
  const message = (data.message || '').trim();

  if (!name || !email || !email.includes('@')) {
    return json(
      { success: false, data: { message: 'Name and a valid email are required.' } },
      400,
      origin
    );
  }

  const notifyTo = process.env.NOTIFY_EMAIL;
  if (!notifyTo) {
    return json(
      { success: false, data: { message: 'Server is not configured (NOTIFY_EMAIL).' } },
      500,
      origin
    );
  }

  const ref = refId();
  const lead = pick(data, [
    'name',
    'email',
    'phone',
    'company',
    'country',
    'product',
    'product_id',
    'size',
    'quantity',
    'message',
    'source',
    'page_url',
    'referrer',
    'buyer_type',
  ]);
  lead.ref = ref;
  lead.received_at = new Date().toISOString();

  const from = process.env.RESEND_FROM || 'Crest Peptide <onboarding@resend.dev>';
  const subject = `[Crest] ${lead.source || 'inquiry'} · ${name} · ${ref}`;
  const text = Object.entries(lead)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

  try {
    await sendResend({
      to: notifyTo,
      from,
      subject,
      html: formatEmailHtml(lead, ref),
      text,
    });
  } catch (err) {
    return json(
      { success: false, data: { message: err.message || 'Failed to deliver inquiry.' } },
      502,
      origin
    );
  }

  // Non-blocking side channels
  try {
    await sendTelegram(`🆕 ${subject}\n\n${text}`);
  } catch (_) {}
  try {
    await sendWebhook({ success: true, lead });
  } catch (_) {}

  return json({ success: true, data: { ref } }, 200, origin);
}
