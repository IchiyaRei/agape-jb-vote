// Vercel serverless function: POST /api/vote
// Validates the ballot, then forwards it to the Google Apps Script web app
// that writes to the Google Sheet. The shared secret never reaches the browser.
//
// Required Vercel environment variables:
//   APPS_SCRIPT_URL  – the Apps Script web app URL ending in /exec
//   VOTE_SECRET      – same value as the VOTE_SECRET script property

import { validateBallot } from '../shared/options.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method not allowed.' });
  }

  const { APPS_SCRIPT_URL, VOTE_SECRET } = process.env;
  if (!APPS_SCRIPT_URL || !VOTE_SECRET) {
    return res.status(500).json({ ok: false, message: 'Voting is not configured yet.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }

  const error = validateBallot(body);
  if (error) return res.status(400).json({ ok: false, message: error });

  const ballot = {
    name: body.name.trim().replace(/\s+/g, ' '),
    morning: body.morning,
    afternoon: body.afternoon,
    lunch: body.lunch,
  };

  try {
    // Apps Script answers a POST with a 302 redirect to the result;
    // fetch follows it automatically.
    const upstream = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...ballot, secret: VOTE_SECRET }),
      redirect: 'follow',
    });
    const text = await upstream.text();

    let data;
    try { data = JSON.parse(text); } catch {
      return res.status(502).json({ ok: false, message: 'The vote sheet did not respond properly. Please try again.' });
    }

    if (data.ok) return res.status(200).json({ ok: true, updated: !!data.updated });

    const status = { DUPLICATE: 409, CLOSED: 403, INVALID: 400, UNAUTHORISED: 500 }[data.code] || 500;
    return res.status(status).json({ ok: false, code: data.code, message: data.message || 'Could not save your vote.' });
  } catch {
    return res.status(502).json({ ok: false, message: 'Could not reach the vote sheet. Please try again.' });
  }
}
