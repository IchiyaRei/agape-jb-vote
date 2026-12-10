// GET /api/health – connection check. Open it in a browser after deploying.
// Reports whether each piece is set up, without revealing any secret.

import { callSheet, sheetUrl, voteSecret } from './_sheet.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const url = sheetUrl();
  const checks = {
    appsScriptUrl: `…${url.slice(-14)}`,
    urlLooksRight: /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url),
    voteSecretSet: !!voteSecret(),
    dashboardPassword: process.env.DASHBOARD_PASSWORD ? 'custom (DASHBOARD_PASSWORD)' : 'default (Agape)',
  };

  let sheet = 'not checked';
  let fix = '';
  if (checks.voteSecretSet) {
    const result = await callSheet({ action: 'ping' });
    if (!result.ok) {
      sheet = result.message;
      fix = result.kind === 'page'
        ? 'Apps Script: Deploy > Manage deployments > pencil > Version: New version > Deploy. Who has access must be "Anyone".'
        : 'Network problem reaching Google. Try again in a minute.';
    } else if (result.data.ok && result.data.version === 4) {
      sheet = 'connected';
    } else if (result.data.ok) {
      sheet = 'reached, but the Apps Script is an older version (before the 4-vote update)';
      fix = 'Paste the latest Code.gs, then Deploy > Manage deployments > pencil > Version: New version > Deploy.';
    } else if (result.data.code === 'UNAUTHORISED') {
      sheet = 'reached, but VOTE_SECRET does not match';
      fix = 'Make VOTE_SECRET in Vercel exactly equal to the VOTE_SECRET script property in Apps Script, then redeploy Vercel.';
    } else {
      sheet = `reached, but old script version (${result.data.message || result.data.code})`;
      fix = 'Paste the latest Code.gs, then Deploy > Manage deployments > pencil > Version: New version > Deploy.';
    }
  } else {
    fix = 'Add VOTE_SECRET in Vercel > Settings > Environment Variables, then redeploy.';
  }

  const allGood = sheet === 'connected';
  res.status(allGood ? 200 : 500).json({ allGood, sheet, fix: fix || undefined, ...checks });
}
