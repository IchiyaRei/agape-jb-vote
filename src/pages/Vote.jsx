import { useEffect, useState } from 'react';
import ChoiceStep from '../components/ChoiceStep.jsx';
import RankStep from '../components/RankStep.jsx';
import {
  STEPS, ACTIVITY_VOTES, LUNCH, LUNCH_PICKS, VALID_IDS, findOption, validateBallot, pickBallot,
} from '../../shared/options.js';
import { submitBallot, store } from '../api.js';

// "v4" keys so drafts/answers saved by the older 3-vote version are ignored.
const DRAFT_KEY = 'agape-jb-draft-v4';
const DONE_KEY = 'agape-jb-voted-v4';
const REVIEW = STEPS.length; // step index of the review screen

function emptyBallot() {
  const b = { lunch: [] };
  ACTIVITY_VOTES.forEach((g) => { b[g.key] = null; });
  return b;
}

function restoreDraft() {
  const d = store.get(DRAFT_KEY) || {};
  const b = emptyBallot();
  ACTIVITY_VOTES.forEach((g) => { if (VALID_IDS[g.key].includes(d[g.key])) b[g.key] = d[g.key]; });
  if (Array.isArray(d.lunch)) b.lunch = d.lunch.filter((id) => VALID_IDS.lunch.includes(id)).slice(0, LUNCH_PICKS);
  return b;
}

function isAnswered(group, ballot) {
  return group === LUNCH ? ballot.lunch.length === LUNCH_PICKS : !!ballot[group.key];
}

export default function Vote({ onHome }) {
  const [step, setStep] = useState(0);
  const [ballot, setBallot] = useState(restoreDraft);
  const [name, setName] = useState(() => store.get(DRAFT_KEY)?.name || '');
  const [status, setStatus] = useState({ sending: false, error: '' });
  const [done, setDone] = useState(() => store.get(DONE_KEY));

  useEffect(() => {
    if (!done) store.set(DRAFT_KEY, { ...ballot, name });
  }, [ballot, name, done]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const startOver = () => {
    store.remove(DONE_KEY);
    store.remove(DRAFT_KEY);
    setBallot(emptyBallot());
    setName('');
    setStatus({ sending: false, error: '' });
    setStep(0);
    setDone(null);
  };

  if (done) return <Done ballot={done} onHome={onHome} onRevote={startOver} />;

  const group = STEPS[step];
  const canNext = step < REVIEW && isAnswered(group, ballot);

  const submit = async () => {
    const payload = pickBallot({ ...ballot, name });
    const problem = validateBallot(payload);
    if (problem) return setStatus({ sending: false, error: problem });

    setStatus({ sending: true, error: '' });
    const res = await submitBallot(payload);
    if (res.ok) {
      store.set(DONE_KEY, payload);
      store.remove(DRAFT_KEY);
      setDone(payload);
    } else {
      setStatus({ sending: false, error: res.message || 'Could not save your vote. Please try again.' });
    }
  };

  return (
    <main className="vote">
      <header className="vote-head">
        <button className="link-btn" onClick={step === 0 ? onHome : () => setStep(step - 1)}>
          ← {step === 0 ? 'Home' : 'Back'}
        </button>
        <span className="step-count">{step < REVIEW ? `Vote ${step + 1} of ${STEPS.length}` : 'Review'}</span>
      </header>

      <div className="progress" aria-hidden="true">
        {STEPS.map((g, i) => (
          <span key={g.key} className={i < step ? 'done' : i === step ? 'active' : ''} />
        ))}
      </div>

      {step < REVIEW ? (
        <section key={step} className="step">
          <p className="eyebrow">Vote {group.number} · {group.time}</p>
          <h1>{group.title}</h1>
          <p className="step-note">{group.note}</p>

          {group === LUNCH ? (
            <RankStep group={LUNCH} value={ballot.lunch} onChange={(lunch) => setBallot({ ...ballot, lunch })} />
          ) : (
            <ChoiceStep
              group={group}
              value={ballot[group.key]}
              onChange={(id) => setBallot({ ...ballot, [group.key]: id })}
            />
          )}
        </section>
      ) : (
        <section className="step">
          <p className="eyebrow">Almost done</p>
          <h1>Check your votes</h1>
          <Summary ballot={ballot} onEdit={setStep} />

          <label className="field">
            <span>Your name</span>
            <input
              type="text"
              value={name}
              autoComplete="name"
              maxLength={60}
              placeholder="As the group knows you"
              onChange={(e) => setName(e.target.value)}
            />
            <small>Used so the organisers can form groups. One vote per person.</small>
          </label>

          {status.error && <p className="error" role="alert">{status.error}</p>}
        </section>
      )}

      <footer className="sticky-bar">
        {step < REVIEW ? (
          <button className="btn" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === REVIEW - 1 ? 'Review my votes' : 'Next'} →
          </button>
        ) : (
          <button className="btn" disabled={status.sending || name.trim().length < 2} onClick={submit}>
            {status.sending ? 'Sending…' : 'Submit my votes'}
          </button>
        )}
      </footer>
    </main>
  );
}

function Summary({ ballot, onEdit }) {
  return (
    <div className="summary card">
      {STEPS.map((g, i) => {
        const value = g === LUNCH
          ? (ballot.lunch || []).map((id, n) => `${n + 1}. ${findOption(LUNCH, id)?.name || id}`).join('\n')
          : findOption(g, ballot[g.key])?.name;
        return (
          <div key={g.key} className="summary-row">
            <div>
              <p className="summary-label">
                {g === LUNCH ? 'Lunch top 3' : g.short} <span>· {g.time}</span>
              </p>
              <p className="summary-value">{value || '—'}</p>
            </div>
            {onEdit && (
              <button className="link-btn" onClick={() => onEdit(i)}>
                Edit
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Done({ ballot, onHome, onRevote }) {
  return (
    <main className="vote vote-done">
      <section className="step">
        <div className="done-mark" aria-hidden="true">✓</div>
        <p className="eyebrow">Votes recorded</p>
        <h1>Thanks, {ballot.name}!</h1>
        <p className="step-note">
          Your votes are in. The organisers will confirm the groups and the lunch spot before Saturday.
        </p>
        <Summary ballot={ballot} />
        <button className="btn" onClick={onHome}>Back to home</button>
        <button className="link-btn center" onClick={onRevote}>Someone else voting on this phone?</button>
      </section>
    </main>
  );
}
