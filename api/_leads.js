/**
 * Shared lead helpers.
 * Storage: Vercel Blob under leads/
 */

import { list, put } from '@vercel/blob';

export function refId() {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CP-${t}-${r}`;
}

export function pick(obj, keys) {
  const out = {};
  for (const k of keys) {
    if (obj[k] != null && String(obj[k]).trim() !== '') out[k] = String(obj[k]).trim();
  }
  return out;
}

export async function parseBody(request) {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    const data = await request.json();
    return data && typeof data === 'object' ? data : {};
  }
  try {
    const fd = await request.formData();
    const data = {};
    fd.forEach((v, k) => {
      data[k] = typeof v === 'string' ? v : v.name || '';
    });
    return data;
  } catch {
    return {};
  }
}

export async function saveLeadToBlob(lead) {
  const safeRef = String(lead.ref || refId()).replace(/[^A-Za-z0-9_-]/g, '');
  const stamp = (lead.received_at || new Date().toISOString()).replace(/[:.]/g, '-');
  const pathname = `leads/${stamp}-${safeRef}.json`;

  return put(pathname, JSON.stringify(lead, null, 2), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
}

export async function listLeadBlobs() {
  const all = [];
  let cursor;
  do {
    const res = await list({
      prefix: 'leads/',
      limit: 1000,
      cursor,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    all.push(...res.blobs);
    cursor = res.hasMore ? res.cursor : undefined;
  } while (cursor);
  return all;
}

export async function fetchLeadJson(url) {
  const res = await fetch(url);
  if (!res.ok) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export function leadsToCsv(leads) {
  const cols = [
    'received_at',
    'ref',
    'name',
    'email',
    'phone',
    'country',
    'company',
    'product',
    'quantity',
    'size',
    'source',
    'message',
    'page_url',
    'referrer',
  ];
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [cols.join(',')];
  for (const lead of leads) {
    lines.push(cols.map((c) => esc(lead[c])).join(','));
  }
  return lines.join('\n');
}
