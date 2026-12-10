import { RETREAT, ITINERARY, MALL_MAP, STEPS } from '../../shared/options.js';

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
        <p className="hero-hint">{STEPS.length} quick votes · about 1 minute</p>
      </section>

      <section className="day card">
        <h2>Our day</h2>
        <ol className="timeline">
          {ITINERARY.map((item) => (
            <li key={item.time + item.title} className={item.vote ? 'is-vote' : ''}>
              <span className="day-time">{item.time}</span>
              <div className="day-body">
                <span className="day-label">
                  {item.title}
                  {item.vote && <em className="tag">Vote {item.vote}</em>}
                </span>
                <span className="day-detail">{item.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="day card mall">
        <h2>Paradigm Mall guide</h2>
        <dl>
          {MALL_MAP.map(([level, places]) => (
            <div key={level} className="mall-row">
              <dt>{level}</dt>
              <dd>{places}</dd>
            </div>
          ))}
        </dl>
        <p className="mall-note">Dinner is at 5:30 PM at Grand Bayview Seafood Restaurant, Danga Bay. See you in JB!</p>
      </section>
    </main>
  );
}
