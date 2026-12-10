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
  ['Johan', 'blue-ice', 'shopping', ['sopoong', 'manzanita', 'kinsahi']],
  ['Grace', 'blue-ice', 'aura-kasih', ['kinsahi', 'sopoong', 'rusim-thai']],
  ['Daniel', 'chroma-vr', 'shopping', ['pepper-lunch', 'sopoong', 'tokyo-japanese']],
  ['Hannah', 'blue-ice', 'aura-kasih', ['sopoong', 'rusim-thai', 'kinsahi']],
  ['Samuel', 'chroma-vr', 'shopping', ['manzanita', 'pepper-lunch', 'sopoong']],
  ['Ruth', 'blue-ice', 'shopping', ['rusim-thai', 'nasi-kukus', 'sopoong']],
  ['Joel', 'blue-ice', 'aura-kasih', ['kinsahi', 'tokyo-japanese', 'sopoong']],
].map(([name, morning, afternoon, lunch], i) => ({
  at: new Date(Date.UTC(2026, 11, 10, 12, i * 7)).toISOString(), name, morning, afternoon, lunch,
}));

export async function fetchResults(password) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 400));
    return password === 'Agape'
      ? { ok: true, votes: MOCK_VOTES, votingOpen: true }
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
