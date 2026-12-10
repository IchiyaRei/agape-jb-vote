// Vercel serverless function: POST /api/results
// Organiser dashboard data. The password is checked here on the server
// (DASHBOARD_PASSWORD), never in the browser code.
//
// Required Vercel environment variables:
//   APPS_SCRIPT_URL, VOTE_SECRET  – same as /api/vote
//   DASHBOARD_PASSWORD           – e.g. Agape (case-sensitive)

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method not allowed.' });
  }

  const { APPS_SCRIPT_URL, VOTE_SECRET, DASHBOARD_PASSWORD } = process.env;
  if (!APPS_SCRIPT_URL || !VOTE_SECRET || !DASHBOARD_PASSWORD) {
    return res.status(500).json({ ok: false, message: 'The dashboard is not configured yet.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || body.password !== DASHBOARD_PASSWORD) {
    await new Promise((r) => setTimeout(r, 500)); // slow down guessing
    return res.status(401).json({ ok: false, message: 'Wrong password.' });
  }

  let upstream;
  let text = '';
  try {
    upstream = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'results', secret: VOTE_SECRET }),
      redirect: 'follow',
    });
    text = await upstream.text();
  } catch (err) {
    return res.status(502).json({ ok: false, message: `Could not reach the vote sheet (${err?.message || 'network error'}).` });
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    // Apps Script sent back a page instead of JSON (usually a script error). Show a short clue.
    const clue = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    return res.status(502).json({ ok: false, message: `Vote sheet error (HTTP ${upstream.status}): ${clue || 'empty response'}` });
  }

  if (!data.ok) {
    return res.status(502).json({ ok: false, message: `Vote sheet said: ${data.message || data.code || 'unknown error'}` });
  }
  return res.status(200).json({ ok: true, votes: data.votes || [], votingOpen: data.votingOpen !== false });
}
