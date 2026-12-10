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
