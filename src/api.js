// Data layer. The front end only talks to /api/vote (the Vercel function),
// which forwards to Google Sheets. Set VITE_MOCK=true in .env.local to test
// the UI with plain `npm run dev` (votes are kept in this browser only).

const MOCK = import.meta.env.VITE_MOCK === 'true';

export async function submitBallot(ballot) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: true };
  }

  let res;
  try {
    res = await fetch('/api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ballot),
    });
  } catch {
    return { ok: false, message: 'No connection. Check your internet and try again.' };
  }

  try {
    const data = await res.json();
    return res.ok ? { ok: true, ...data } : { ok: false, ...data };
  } catch {
    return { ok: false, message: 'Something went wrong. Please try again.' };
  }
}

const MOCK_VOTES = [
  ['Johan', 'blue-ice', 'stars-archery', 'shopping', ['sopoong', 'rusim-thai', 'kinsahi']],
  ['Grace', 'blue-ice', 'aurora-games', 'bangkok-thai', ['kinsahi', 'sopoong', 'rusim-thai']],
  ['Daniel', 'chroma-vr', 'stars-archery', 'singcube-ktv', ['pepper-lunch', 'sopoong', 'tokyo-japanese']],
  ['Hannah', 'blue-ice', 'aurora-games', 'bangkok-thai', ['sopoong', 'rusim-thai', 'kinsahi']],
  ['Samuel', 'chroma-vr', 'stars-archery', 'singcube-ktv', ['rusim-thai', 'pepper-lunch', 'sopoong']],
  ['Ruth', 'blue-ice', 'aurora-games', 'shopping', ['rusim-thai', 'nasi-kukus', 'sopoong']],
  ['Joel', 'chroma-vr', 'stars-archery', 'singcube-ktv', ['kinsahi', 'tokyo-japanese', 'sopoong']],
].map(([name, morning, midday, late, lunch], i) => ({
  at: new Date(Date.UTC(2026, 11, 10, 12, i * 7)).toISOString(),
  name, key: name.toLowerCase(), morning, midday, late, lunch,
}));
const MOCK_REMOVED = [];

export async function fetchResults(password) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 400));
    return password === 'Agape'
      ? { ok: true, votes: [...MOCK_VOTES], removed: [...MOCK_REMOVED], votingOpen: true }
      : { ok: false, status: 401, message: 'Wrong password.' };
  }
  try {
    const res = await fetch('/api/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    return { status: res.status, ...data };
  } catch {
    return { ok: false, message: 'Could not load results. Check your connection.' };
  }
}

// Organiser actions: action is 'remove' or 'restore', key is the voter's name in lowercase.
export async function manageVote(password, action, key, removedAt = '') {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 300));
    const [from, to] = action === 'remove' ? [MOCK_VOTES, MOCK_REMOVED] : [MOCK_REMOVED, MOCK_VOTES];
    const i = action === 'restore' && removedAt
      ? from.findIndex((v) => v.key === key && v.removedAt === removedAt)
      : from.findIndex((v) => v.key === key);
    if (i === -1) return { ok: false, message: 'Not found.' };
    if (action === 'restore' && MOCK_VOTES.some((v) => v.key === key)) {
      return { ok: false, message: 'This person has a current vote. Remove that one first if you want to restore the old one.' };
    }
    const [v] = from.splice(i, 1);
    to.push(action === 'remove' ? { ...v, removedAt: new Date().toISOString() } : v);
    return { ok: true };
  }
  try {
    const res = await fetch('/api/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, action, key, removedAt }),
    });
    const data = await res.json();
    return { status: res.status, ...data };
  } catch {
    return { ok: false, message: 'Could not reach the server. Check your connection.' };
  }
}

// Small, failure-tolerant localStorage helpers (private browsing can throw).
export const store = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  },
};
