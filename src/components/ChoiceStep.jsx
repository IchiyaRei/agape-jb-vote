import Photo from './Photo.jsx';

// Vote 1 and Vote 2: pick exactly one of two activities (radio-style cards).
export default function ChoiceStep({ group, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={group.title} className="choice-list">
      {group.options.map((o) => {
        const selected = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`option ${selected ? 'is-selected' : ''}`}
            onClick={() => onChange(o.id)}
          >
            <Photo id={o.id} emoji={o.emoji} alt={o.name} />
            <div className="option-body">
              <div className="option-top">
                <h3>{o.name}</h3>
                <span className={`radio ${selected ? 'on' : ''}`} aria-hidden="true" />
              </div>
              <p className="option-where">{o.where}</p>
              <p className="option-blurb">{o.blurb}</p>
              {o.price && <p className="option-price">{o.price}</p>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
