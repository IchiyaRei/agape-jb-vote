import { useEffect, useState } from 'react';
import ChoiceStep from '../components/ChoiceStep.jsx';
import RankStep from '../components/RankStep.jsx';
import { MORNING, AFTERNOON, LUNCH, LUNCH_PICKS, VALID_IDS, findOption, validateBallot } from '../../shared/options.js';
import { submitBallot, store } from '../api.js';

const DRAFT_KEY = 'agape-jb-draft';
const DONE_KEY = 'agape-jb-voted';
const STEPS = [MORNING, AFTERNOON, LUNCH];
const EMPTY = { morning: null, afternoon: null, lunch: [] };

export default function Vote({ onHome }) {
  const [step, setStep] = useState(0); // 0,1,2 = votes, 3 = review
  const [ballot, setBallot] = useState(() => {
    // Only restore the vote choices from the draft; the name is kept separately.
    const d = store.get(DRAFT_KEY) || {};
    return {
      morning: VALID_IDS.morning.includes(d.morning) ? d.morning : null,
      afternoon: VALID_IDS.afternoon.includes(d.afternoon) ? d.afternoon : null,
      lunch: Array.isArray(d.lunch) ? d.lunch.filter((id) => VALID_IDS.lunch.includes(id)) : [],
    };
  });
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
    setBallot(EMPTY);
    setName('');
    setStatus({ sending: false, error: '' });
    setStep(0);
    setDone(null);
  };

  if (done) return <Done ballot={done} onHome={onHome} onRevote={startOver} />;

  const canNext = [
    !!ballot.morning,
    !!ballot.afternoon,
    ballot.lunch.length === LUNCH_PICKS,
  ][step];

  const submit = async () => {
    const payload = {
      name: name.trim(),
      morning: ballot.morning,
      afternoon: ballot.afternoon,
      lunch: ballot.lunch,
    };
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

  const group = STEPS[step];

  return (
    <main className="vote">
      <header className="vote-head">
        <button className="link-btn" onClick={step === 0 ? onHome : () => setStep(step - 1)}>
          ← {step === 0 ? 'Home' : 'Back'}
        </button>
        <span className="step-count">{step < 3 ? `Vote ${step + 1} of 3` : 'Review'}</span>
      </header>

      <div className="progress" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={i < step ? 'done' : i === step ? 'active' : ''} />
        ))}
      </div>

      {step < 3 ? (
        <section key={step} className="step">
          <p className="eyebrow">{group.time}</p>
          <h1>{group.title}</h1>
          <p className="step-note">{group.note}</p>

          {step === 2 ? (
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
        {step < 3 ? (
          <button className="btn" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === 2 ? 'Review my votes' : 'Next'} →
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
  const rows = [
    { label: 'Morning', time: MORNING.time, value: findOption(MORNING, ballot.morning)?.name, step: 0 },
    { label: 'Afternoon', time: AFTERNOON.time, value: findOption(AFTERNOON, ballot.afternoon)?.name, step: 1 },
    {
      label: 'Lunch top 3',
      time: LUNCH.time,
      value: ballot.lunch.map((id, i) => `${i + 1}. ${findOption(LUNCH, id)?.name}`).join('\n'),
      step: 2,
    },
  ];
  return (
    <div className="summary card">
      {rows.map((r) => (
        <div key={r.label} className="summary-row">
          <div>
            <p className="summary-label">
              {r.label} <span>· {r.time}</span>
            </p>
            <p className="summary-value">{r.value || '—'}</p>
          </div>
          {onEdit && (
            <button className="link-btn" onClick={() => onEdit(r.step)}>
              Edit
            </button>
          )}
        </div>
      ))}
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
