import { RETREAT } from '../../shared/options.js';

const DAY = [
  ['9:45 AM', 'Meet at Paradigm Mall'],
  ['10:00 AM', 'Morning activity', true],
  ['12:00 PM', 'Lunch together', true],
  ['1:45 PM', 'FunMax arcade'],
  ['3:00 PM', 'Toy World Drift go-kart'],
  ['4:30 PM', 'Afternoon activity', true],
  ['6:30 PM', 'Seafood dinner at Danga Bay'],
];

export default function Home({ onStart }) {
  return (
    <main className="home">
      <div className="home-glow" aria-hidden="true" />
      <section className="hero">
        <p className="eyebrow">{RETREAT.name}</p>
        <h1>
          Welcome to
          <br />
          <span>Fellowship @ JB</span>
        </h1>
        <p className="hero-meta">
          {RETREAT.date}
          <br />
          {RETREAT.place}
        </p>

        <button className="btn btn-big" onClick={onStart}>
          The Big Vote <span aria-hidden="true">→</span>
        </button>
        <p className="hero-hint">3 quick votes · about 1 minute</p>
      </section>

      <section className="day card">
        <h2>Our day</h2>
        <ol>
          {DAY.map(([time, label, voting]) => (
            <li key={time}>
              <span className="day-time">{time}</span>
              <span className="day-label">
                {label}
                {voting && <em className="tag">you vote</em>}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
