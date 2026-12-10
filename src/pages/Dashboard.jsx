import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchResults, manageVote } from '../api.js';
import { computeResults, votesToCsv, MIN_GROUP } from '../../shared/results.js';
import { MORNING, AFTERNOON, LUNCH, findOption } from '../../shared/options.js';

const PW_KEY = 'agape-jb-dash'; // sessionStorage: cleared when the tab closes
const REFRESH_MS = 30000;

function savedPassword() {
  try { return sessionStorage.getItem(PW_KEY) || ''; } catch { return ''; }
}
function setSavedPassword(pw) {
  try { pw ? sessionStorage.setItem(PW_KEY, pw) : sessionStorage.removeItem(PW_KEY); } catch { /* ignore */ }
}

export default function Dashboard({ onHome }) {
  const [password, setPassword] = useState(savedPassword);
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [busyKey, setBusyKey] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (pw) => {
    setLoading(true);
    const res = await fetchResults(pw);
    setLoading(false);
    if (res.ok) {
      setAuthed(true);
      setSavedPassword(pw);
      setData(res);
      setError('');
      setUpdatedAt(new Date());
    } else if (res.status === 401) {
      setAuthed(false);
      setSavedPassword('');
      setError('Wrong password.');
    } else {
      setError(res.message || 'Could not load results.');
    }
  }, []);

  // Auto-login if this tab already unlocked the dashboard.
  useEffect(() => {
    const pw = savedPassword();
    if (pw) load(pw);
  }, [load]);

  // Refresh every 30 seconds while unlocked and visible.
  useEffect(() => {
    if (!authed) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load(savedPassword());
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [authed, load]);

  const results = useMemo(() => computeResults(data?.votes), [data]);

  if (!authed) {
    return (
      <main className="dash-login">
        <form
          className="card login-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) load(password);
          }}
        >
          <p className="eyebrow">Organisers only</p>
          <h1>Vote dashboard</h1>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              autoComplete="current-password"
              autoFocus
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" type="submit" disabled={!password || loading}>
            {loading ? 'Checking…' : 'Unlock'}
          </button>
          <button type="button" className="link-btn center" onClick={onHome}>← Back to home</button>
        </form>
      </main>
    );
  }

  const votes = data?.votes || [];
  const removed = data?.removed || [];

  const act = async (action, v) => {
    const question = action === 'remove'
      ? `Remove ${v.name}'s vote?\n\nIt moves to the "Removed" tab in the sheet and stops counting. You can restore it here later.`
      : `Restore ${v.name}'s vote so it counts again?`;
    if (!window.confirm(question)) return;
    setBusyKey(v.key);
    setNotice('');
    const res = await manageVote(savedPassword(), action, v.key, v.removedAt || '');
    if (res.ok) {
      setNotice(action === 'remove' ? `Removed ${v.name}'s vote.` : `Restored ${v.name}'s vote.`);
      setError('');
    } else {
      setError(res.message || 'Could not update the sheet.');
    }
    await load(savedPassword());
    setBusyKey('');
  };
  const exportCsv = () => {
    const blob = new Blob(['﻿' + votesToCsv(votes)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agape-jb-votes.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="dash">
      <header className="dash-head">
        <div>
          <p className="eyebrow">Agape CG JB Retreat</p>
          <h1>Vote dashboard</h1>
          <p className="dash-sub">
            {data?.votingOpen === false ? 'Voting closed' : 'Voting open'} · updated{' '}
            {updatedAt ? updatedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'} · refreshes every 30s
          </p>
        </div>
        <div className="dash-actions">
          <button className="chip-btn" onClick={() => load(savedPassword())} disabled={loading}>
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
          <button className="chip-btn" onClick={exportCsv} disabled={!votes.length}>⬇ CSV</button>
          <button
            className="chip-btn ghost"
            onClick={() => { setSavedPassword(''); setAuthed(false); setPassword(''); setData(null); }}
          >
            Lock
          </button>
        </div>
      </header>

      {error && <p className="error" role="alert">{error}</p>}
      {notice && !error && <p className="notice" role="status">{notice}</p>}

      <section className="stat-row">
        <Stat label="Voters" value={results.total} />
        <Stat label="Morning groups" value={statusText(results.morning, results.total)} tone={tone(results.morning, results.total)} />
        <Stat label="Afternoon groups" value={statusText(results.afternoon, results.total)} tone={tone(results.afternoon, results.total)} />
        <Stat
          label="Lunch"
          value={results.lunch.status === 'winner' ? results.lunch.leaders[0].name : results.lunch.status === 'tie' ? 'Tie' : '—'}
          tone={results.lunch.status === 'tie' ? 'warn' : results.lunch.status === 'winner' ? 'ok' : ''}
        />
      </section>

      <div className="dash-grid">
        <GroupCard result={results.morning} total={results.total} label="Vote 1" />
        <GroupCard result={results.afternoon} total={results.total} label="Vote 2" />
        <LunchCard result={results.lunch} total={results.total} />
        <VoterTable votes={votes} busyKey={busyKey} onRemove={(v) => act('remove', v)} />
        {removed.length > 0 && (
          <RemovedCard removed={removed} busyKey={busyKey} onRestore={(v) => act('restore', v)} />
        )}
      </div>
    </main>
  );
}

function statusText(r, total) {
  if (!total) return '—';
  return r.valid ? 'Valid' : 'Below 3';
}
function tone(r, total) {
  if (!total) return '';
  return r.valid ? 'ok' : 'warn';
}

function Stat({ label, value, tone: t = '' }) {
  return (
    <div className={`stat card ${t}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

function GroupCard({ result, total, label }) {
  return (
    <section className="card dash-card">
      <div className="dash-card-head">
        <div>
          <p className="eyebrow">{label} · {result.time}</p>
          <h2>{result.title}</h2>
        </div>
        {total > 0 && (
          <span className={`badge ${result.valid ? 'ok' : 'warn'}`}>{result.valid ? 'Valid' : 'Warning'}</span>
        )}
      </div>

      {result.options.map((o) => (
        <div key={o.id} className="bar-row">
          <div className="bar-top">
            <span className="bar-name">{o.name}</span>
            <span className={`bar-count ${o.count < MIN_GROUP && total ? 'short' : ''}`}>
              {o.count} · {o.pct}%
            </span>
          </div>
          <div className="bar"><span style={{ width: `${o.pct}%` }} /></div>
          <p className="names">{o.names.length ? o.names.join(', ') : 'No one yet'}</p>
        </div>
      ))}

      {total > 0 && !result.valid && (
        <p className="note warn">
          Needs at least {MIN_GROUP} in each group: {result.short.map((o) => `${o.name} has ${o.count}`).join(', ')}.
        </p>
      )}
    </section>
  );
}

function LunchCard({ result, total }) {
  const top = result.options[0]?.points || 1;
  return (
    <section className="card dash-card">
      <div className="dash-card-head">
        <div>
          <p className="eyebrow">Vote 3 · {result.time}</p>
          <h2>Lunch restaurant</h2>
        </div>
        {result.status !== 'none' && (
          <span className={`badge ${result.status === 'tie' ? 'warn' : 'ok'}`}>
            {result.status === 'tie' ? 'Tie' : 'Winner'}
          </span>
        )}
      </div>
      <p className="note">1st choice = 3 pts · 2nd = 2 pts · 3rd = 1 pt</p>

      {result.status === 'winner' && (
        <p className="note ok">
          {result.leaders[0].name} leads with {result.leaders[0].points} pts. Check it can seat the whole group before booking.
        </p>
      )}
      {result.status === 'tie' && (
        <p className="note warn">
          Tied on {result.leaders[0].points} pts: {result.leaders.map((o) => `${o.name} (${o.ranks[0]} first choices)`).join(', ')}. Organiser to decide.
        </p>
      )}

      {result.options.map((o, i) => (
        <div key={o.id} className="bar-row">
          <div className="bar-top">
            <span className="bar-name">
              <span className="rank-no">{i + 1}</span>
              {o.name}
            </span>
            <span className="bar-count">{o.points} pts</span>
          </div>
          <div className="bar lunch"><span style={{ width: `${total ? (o.points / top) * 100 : 0}%` }} /></div>
          <p className="names">
            1st ×{o.ranks[0]} · 2nd ×{o.ranks[1]} · 3rd ×{o.ranks[2]}
          </p>
        </div>
      ))}
    </section>
  );
}

function VoterTable({ votes, busyKey, onRemove }) {
  const sorted = [...votes].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const short = (group, id) => findOption(group, id)?.name || id;
  return (
    <section className="card dash-card wide">
      <div className="dash-card-head">
        <div>
          <p className="eyebrow">Everyone</p>
          <h2>Voters ({votes.length})</h2>
        </div>
      </div>
      {!votes.length ? (
        <p className="note">No votes yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Morning</th>
                <th>Afternoon</th>
                <th>Lunch top 3</th>
                <th>When</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((v) => (
                <tr key={v.name + v.at}>
                  <td className="strong">{v.name}</td>
                  <td>{short(MORNING, v.morning)}</td>
                  <td>{short(AFTERNOON, v.afternoon)}</td>
                  <td>{(v.lunch || []).map((id, i) => `${i + 1}. ${short(LUNCH, id)}`).join('  ')}</td>
                  <td className="muted">
                    {v.at ? new Date(v.at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''}
                  </td>
                  <td className="actions">
                    <button className="mini-btn danger" disabled={!!busyKey} onClick={() => onRemove(v)}>
                      {busyKey === v.key ? 'Removing…' : 'Remove'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function RemovedCard({ removed, busyKey, onRestore }) {
  const sorted = [...removed].sort((a, b) => String(b.removedAt).localeCompare(String(a.removedAt)));
  return (
    <section className="card dash-card wide removed-card">
      <div className="dash-card-head">
        <div>
          <p className="eyebrow">Not counted</p>
          <h2>Removed votes ({removed.length})</h2>
        </div>
      </div>
      <p className="note">These are kept in the sheet's "Removed" tab and don't count. Restore one if it was removed by mistake.</p>
      <ul className="removed-list">
        {sorted.map((v) => (
          <li key={v.key + v.removedAt}>
            <div>
              <span className="strong">{v.name}</span>
              <span className="muted">
                {' '}· removed{' '}
                {v.removedAt ? new Date(v.removedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''}
              </span>
            </div>
            <button className="mini-btn" disabled={!!busyKey} onClick={() => onRestore(v)}>
              {busyKey === v.key ? 'Working…' : 'Restore'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
