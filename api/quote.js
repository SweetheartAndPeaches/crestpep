/**
 * POST /api/quote — store visitor inquiries in Vercel Blob (downloadable).
 * Optional: Resend email / Telegram / webhook.
 *
 * Required for storage:
 *   BLOB_READ_WRITE_TOKEN  (Vercel → Storage → Blob → Create)
 *   LEADS_DOWNLOAD_KEY     (password for /admin download)
 *
 * Optional email:
 *   NOTIFY_EMAIL, RESEND_API_KEY, RESEND_FROM
 */

import { parseBody, pick, refId, saveLeadToBlob } from './_leads.js';

const HONEYPOT_KEYS = ['inn_hp_field', 'website', 'url_hp'];

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function json(body, status = 200, origin = '*') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

function isHoneypot(data) {
  return HONEYPOT_KEYS.some((k) => data[k] && String(data[k]).trim() !== '');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

async function sendResend({ to, from, subject, html, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Resend error ${res.status}`);
  }
  return true;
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

  let data;
  try {
    data = await parseBody(request);
  } catch {
    return json({ success: false, data: { message: 'Invalid body' } }, 400, origin);
  }

  if (isHoneypot(data)) {
    return json({ success: true, data: { ref: refId() } }, 200, origin);
  }

  const name = (data.name || '').trim();
  const email = (data.email || '').trim();

  if (!name || !email || !email.includes('@')) {
    return json(
      { success: false, data: { message: 'Name and a valid email are required.' } },
      400,
      origin
    );
  }

  const hasBlob = !!process.env.BLOB_READ_WRITE_TOKEN;
  const hasEmail = !!(process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL);

  if (!hasBlob && !hasEmail) {
    return json(
      {
        success: false,
        data: {
          message:
            'Server not configured. Create a Vercel Blob store (BLOB_READ_WRITE_TOKEN) or set Resend email vars.',
        },
      },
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

  let saved = false;
  let emailed = false;
  const errors = [];

  if (hasBlob) {
    try {
      await saveLeadToBlob(lead);
      saved = true;
    } catch (err) {
      errors.push(err.message || 'Blob save failed');
    }
  }

  if (hasEmail) {
    try {
      const from = process.env.RESEND_FROM || 'Crest Peptide <onboarding@resend.dev>';
      const subject = `[Crest] ${lead.source || 'inquiry'} · ${name} · ${ref}`;
      const text = Object.entries(lead)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
      await sendResend({
        to: process.env.NOTIFY_EMAIL,
        from,
        subject,
        html: formatEmailHtml(lead, ref),
        text,
      });
      emailed = true;
    } catch (err) {
      errors.push(err.message || 'Email failed');
    }
  }

  if (!saved && !emailed) {
    return json(
      { success: false, data: { message: errors.join(' | ') || 'Failed to save inquiry.' } },
      502,
      origin
    );
  }

  try {
    await sendTelegram(
      `🆕 New inquiry ${ref}\n${name} <${email}>\n${lead.phone || ''}\n${lead.message || ''}`
    );
  } catch (_) {}
  try {
    await sendWebhook({ success: true, lead });
  } catch (_) {}

  return json({ success: true, data: { ref, stored: saved, emailed } }, 200, origin);
}
