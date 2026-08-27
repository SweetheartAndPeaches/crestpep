/**
 * GET /api/leads?key=LEADS_DOWNLOAD_KEY&format=csv|json
 */

import { fetchLeadJson, leadsToCsv, listLeadBlobs } from './_leads.js';

function unauthorized() {
  return new Response(JSON.stringify({ success: false, data: { message: 'Unauthorized' } }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });
}

export default async function handler(request) {
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ success: false, data: { message: 'Method not allowed' } }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(request.url);
  const key = url.searchParams.get('key') || request.headers.get('x-leads-key') || '';
  const expected = process.env.LEADS_DOWNLOAD_KEY || '';

  if (!expected || key !== expected) {
    return unauthorized();
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return new Response(
      JSON.stringify({ success: false, data: { message: 'BLOB_READ_WRITE_TOKEN not configured' } }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const format = (url.searchParams.get('format') || 'csv').toLowerCase();

  try {
    const blobs = await listLeadBlobs();
    blobs.sort((a, b) => String(b.pathname || '').localeCompare(String(a.pathname || '')));

    const leads = [];
    for (const b of blobs) {
      const item = await fetchLeadJson(b.url);
      if (item) leads.push(item);
    }

    if (format === 'json') {
      return new Response(JSON.stringify({ success: true, count: leads.length, leads }, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="leads.json"',
          'Cache-Control': 'no-store',
        },
      });
    }

    return new Response(leadsToCsv(leads), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="leads.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, data: { message: err.message || 'Download failed' } }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
