import Photo from './Photo.jsx';
import { LUNCH_PICKS } from '../../shared/options.js';

const LABELS = ['1st', '2nd', '3rd'];
const POINTS = [3, 2, 1];

// Vote 4 (lunch): tap restaurants in order of preference. Tap a ranked one to remove it.
export default function RankStep({ group, value, onChange }) {
  const toggle = (id) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else if (value.length < LUNCH_PICKS) onChange([...value, id]);
  };
  const full = value.length >= LUNCH_PICKS;

  return (
    <>
      <div className="rank-slots" aria-live="polite">
        {LABELS.map((label, i) => {
          const o = group.options.find((x) => x.id === value[i]);
          return (
            <div key={label} className={`slot ${o ? 'filled' : ''}`}>
              <span className="slot-label">
                {label} · {POINTS[i]} pt{POINTS[i] > 1 ? 's' : ''}
              </span>
              <span className="slot-name">{o ? o.name : 'Tap a restaurant'}</span>
            </div>
          );
        })}
      </div>

      <div className="rank-list">
        {group.options.map((o) => {
          const rank = value.indexOf(o.id);
          const picked = rank !== -1;
          const disabled = !picked && full;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={picked}
              disabled={disabled}
              className={`rank-item ${picked ? 'is-selected' : ''}`}
              onClick={() => toggle(o.id)}
            >
              <Photo id={o.id} emoji={o.emoji} alt={o.name} small />
              <div className="rank-text">
                <h3>{o.name}</h3>
                <p>{o.where ? `${o.blurb} · ${o.where}` : o.blurb}</p>
              </div>
              <span className={`rank-badge ${picked ? 'on' : ''}`} aria-hidden="true">
                {picked ? LABELS[rank] : '+'}
              </span>
            </button>
          );
        })}
      </div>
      {full && <p className="hint">Tap a picked restaurant to remove it and choose again.</p>}
    </>
  );
}
