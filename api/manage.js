// POST /api/manage – organiser actions from the dashboard.
// { password, action: 'remove' | 'restore', key: '<voter name in lowercase>' }
// Remove moves the vote to the sheet's "Removed" tab (nothing is lost);
// restore moves it back. Results are recalculated either way.

import { callSheet, parseBody, dashboardPasswordOk } from './_sheet.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, message: 'Method not allowed.' });
  }

  const body = parseBody(req);
  if (!dashboardPasswordOk(body)) {
    await new Promise((r) => setTimeout(r, 500));
    return res.status(401).json({ ok: false, message: 'Wrong password.' });
  }
  if (!['remove', 'restore'].includes(body.action) || typeof body.key !== 'string' || !body.key.trim()) {
    return res.status(400).json({ ok: false, message: 'Bad request.' });
  }

  const result = await callSheet({
    action: body.action,
    key: body.key.trim().toLowerCase(),
    removedAt: typeof body.removedAt === 'string' ? body.removedAt : '',
  });
  if (!result.ok) return res.status(502).json({ ok: false, message: result.message });

  const data = result.data;
  if (data.ok) return res.status(200).json({ ok: true });
  const status = { NOT_FOUND: 404, CONFLICT: 409, INVALID: 400 }[data.code] || 502;
  return res.status(status).json({ ok: false, code: data.code, message: data.message || 'Could not update the sheet.' });
}
