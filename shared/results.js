// Turns the raw vote list into everything the dashboard shows.
// Same rules as the Results tab in the Google Sheet.
import { ACTIVITY_VOTES, LUNCH, LUNCH_PICKS } from './options.js';

export const LUNCH_POINTS = [3, 2, 1];

function groupResult(group, votes) {
  const total = votes.length;
  const options = group.options.map((o) => {
    const names = votes.filter((v) => v[group.key] === o.id).map((v) => v.name);
    return { ...o, count: names.length, pct: total ? Math.round((names.length / total) * 100) : 0, names };
  });
  const min = group.minGroup;
  const short = min ? options.filter((o) => o.count < min) : [];
  return { ...group, options, valid: total > 0 && short.length === 0, short };
}

function lunchResult(votes) {
  const options = LUNCH.options
    .map((o) => {
      let points = 0;
      const ranks = [0, 0, 0];
      const pickers = [];
      votes.forEach((v) => {
        const i = (v.lunch || []).indexOf(o.id);
        if (i >= 0 && i < LUNCH_PICKS) {
          points += LUNCH_POINTS[i];
          ranks[i] += 1;
          pickers.push(`${v.name} (#${i + 1})`);
        }
      });
      return { ...o, points, ranks, pickers };
    })
    .sort((a, b) => b.points - a.points || b.ranks[0] - a.ranks[0] || a.name.localeCompare(b.name));

  const top = options[0]?.points ?? 0;
  const leaders = votes.length ? options.filter((o) => o.points === top) : [];
  return { ...LUNCH, options, status: !votes.length ? 'none' : leaders.length > 1 ? 'tie' : 'winner', leaders };
}

export function computeResults(votes) {
  const list = Array.isArray(votes) ? votes : [];
  return {
    total: list.length,
    activities: ACTIVITY_VOTES.map((g) => groupResult(g, list)),
    lunch: lunchResult(list),
  };
}

export function votesToCsv(votes) {
  const label = (group, id) => group.options.find((o) => o.id === id)?.name || id || '';
  const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const head = [
    'Submitted at',
    'Name',
    ...ACTIVITY_VOTES.map((g) => `Vote ${g.number} – ${g.title}`),
    'Lunch 1st (3 pts)',
    'Lunch 2nd (2 pts)',
    'Lunch 3rd (1 pt)',
  ];
  const rows = votes.map((v) => [
    v.at,
    v.name,
    ...ACTIVITY_VOTES.map((g) => label(g, v[g.key])),
    ...[0, 1, 2].map((i) => label(LUNCH, v.lunch?.[i])),
  ]);
  return [head, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}
