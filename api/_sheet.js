// Shared helper for talking to the Google Apps Script web app.
// Files starting with "_" in /api are helpers, not endpoints.
//
// The Apps Script URL is built in here on purpose, so a wrong or stale Vercel
// setting can't break the site. It is not a secret: nothing can be read or
// written without VOTE_SECRET, which stays in Vercel's environment variables.
//
// If you ever make a NEW Apps Script deployment (new URL), paste it below,
// or set APPS_SCRIPT_URL_OVERRIDE in Vercel.

const DEFAULT_URL =
  'https://script.google.com/macros/s/AKfycbxzkpvUpJg0tTGJ_ma5s4HA2K0Fll5ANSOn9JAWtUF5_kJf1xMlNFTlfxFX0_0LOyaW/exec';

export function sheetUrl() {
  return (process.env.APPS_SCRIPT_URL_OVERRIDE || DEFAULT_URL).trim();
}

export function voteSecret() {
  return (process.env.VOTE_SECRET || '').trim();
}

// Sends { ...payload, secret } as GET ?payload=<json>. Google answers with a
// 302 redirect to the result, which fetch follows.
// Returns { ok: true, data } or { ok: false, kind, status, message }.
export async function callSheet(payload) {
  const secret = voteSecret();
  if (!secret) {
    return { ok: false, kind: 'config', message: 'VOTE_SECRET is not set in Vercel.' };
  }

  const url = `${sheetUrl()}?payload=${encodeURIComponent(JSON.stringify({ ...payload, secret }))}`;

  let upstream;
  let text = '';
  try {
    upstream = await fetch(url, { method: 'GET', redirect: 'follow' });
    text = await upstream.text();
  } catch (err) {
    return { ok: false, kind: 'network', message: `Could not reach the vote sheet (${err?.message || 'network error'}).` };
  }

  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    const title = ((text.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '').trim();
    const body = text
      .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);
    console.error('Apps Script returned non-JSON', upstream.status, title, body);
    return {
      ok: false,
      kind: 'page',
      status: upstream.status,
      message: `The vote sheet sent back a page instead of data (HTTP ${upstream.status}${title ? `: ${title}` : ''}).`,
      detail: body,
    };
  }
}

export function parseBody(req) {
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  return body;
}

// Organiser password for the dashboard and for removing/restoring votes.
export function dashboardPasswordOk(body) {
  const expected = (process.env.DASHBOARD_PASSWORD || 'Agape').trim();
  return !!body && typeof body.password === 'string' && body.password.trim() === expected;
}
