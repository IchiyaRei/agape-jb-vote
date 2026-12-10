// POST /api/results – organiser dashboard data.
// The password is checked here on the server, never in the browser code.
// Needs Vercel environment variables:
//   VOTE_SECRET         – same as the Apps Script property
//   DASHBOARD_PASSWORD  – optional, defaults to "Agape" (case-sensitive)

import { callSheet, parseBody } from './_sheet.js';

function dashboardPassword() {
  return (process.env.DASHBOARD_PASSWORD || 'Agape').trim();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method not allowed.' });
  }

  const body = parseBody(req);
  if (!body || typeof body.password !== 'string' || body.password.trim() !== dashboardPassword()) {
    await new Promise((r) => setTimeout(r, 500)); // slow down guessing
    return res.status(401).json({ ok: false, message: 'Wrong password.' });
  }

  const result = await callSheet({ action: 'results' });
  if (!result.ok) return res.status(502).json({ ok: false, message: result.message });

  const data = result.data;
  if (!data.ok) {
    return res.status(502).json({ ok: false, message: `Vote sheet said: ${data.message || data.code || 'unknown error'}` });
  }
  return res.status(200).json({ ok: true, votes: data.votes || [], votingOpen: data.votingOpen !== false });
}
