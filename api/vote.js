// POST /api/vote – validates a ballot and saves it to the Google Sheet.
// Needs the Vercel environment variable VOTE_SECRET (same value as the
// VOTE_SECRET script property in Apps Script).

import { validateBallot } from '../shared/options.js';
import { callSheet, parseBody } from './_sheet.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method not allowed.' });
  }

  const body = parseBody(req);
  const error = validateBallot(body);
  if (error) return res.status(400).json({ ok: false, message: error });

  const ballot = {
    name: body.name.trim().replace(/\s+/g, ' '),
    morning: body.morning,
    afternoon: body.afternoon,
    lunch: body.lunch,
  };

  const result = await callSheet(ballot);
  if (!result.ok) {
    return res.status(result.kind === 'config' ? 500 : 502).json({
      ok: false,
      message: `${result.message} Please try again, or tell the organiser.`,
    });
  }

  const data = result.data;
  if (data.ok) return res.status(200).json({ ok: true, updated: !!data.updated });

  const status = { DUPLICATE: 409, CLOSED: 403, INVALID: 400, UNAUTHORISED: 500, BUSY: 503 }[data.code] || 500;
  return res.status(status).json({ ok: false, code: data.code, message: data.message || 'Could not save your vote.' });
}
