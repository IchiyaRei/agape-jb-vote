// Single source of truth for every vote and option.
// Used by the React front end AND the Vercel API (/api/*.js).
// If you change an id here, change the same id in apps-script/Code.gs too.
//
// Images: public/images/<id>.jpg (a coloured emoji tile shows if missing).

export const RETREAT = {
  name: 'Agape CG JB Retreat',
  date: 'Saturday, 12 December 2026',
  place: 'Paradigm Mall → Danga Bay, Johor Bahru',
};

// Vote 1 – split into two groups (each group needs at least 3 people).
export const MORNING = {
  key: 'morning',
  number: 1,
  title: 'Morning activity',
  short: 'Morning',
  time: '10:00 – 11:45 AM',
  note: 'We split into two groups. Each group needs at least 3 people.',
  minGroup: 3,
  options: [
    {
      id: 'blue-ice',
      name: 'Blue Ice Skating',
      where: 'Level 3, Lot 3F-30',
      blurb: 'Glide, wobble and laugh together. Wear long pants. Socks and gloves are compulsory (about RM15 if you need to buy both).',
      price: '~RM45 + socks/gloves',
      emoji: '⛸️',
    },
    {
      id: 'chroma-vr',
      name: 'Chroma VR',
      where: 'Level 4, Lot K-29, near McDonald’s',
      blurb: 'Escape-room style games and VR rides. Opens at 10 AM.',
      price: '~RM40',
      emoji: '🥽',
    },
  ],
};

// Vote 2 – single choice.
export const MIDDAY = {
  key: 'midday',
  number: 2,
  title: 'Archery or arcade',
  short: 'Early afternoon',
  time: '1:30 – 2:15 PM',
  note: 'Pick one. Go-kart at Toy World Drift follows for everyone at 2:25 PM.',
  minGroup: null,
  options: [
    {
      id: 'stars-archery',
      name: 'Stars Archery',
      where: 'Level 3, Lot 3F-28',
      blurb: 'Have a go at archery with friendly instructors on hand.',
      price: 'Price to confirm',
      emoji: '🏹',
    },
    {
      id: 'aurora-games',
      name: 'Aurora Games Arcade',
      where: 'Level 4',
      blurb: 'Rhythm games, basketball, racing and claw machines.',
      price: '~RM35 (provisional)',
      emoji: '🕹️',
    },
  ],
};

// Vote 3 – single choice.
export const LATE = {
  key: 'late',
  number: 3,
  title: 'Late afternoon',
  short: 'Late afternoon',
  time: '3:20 – 4:50 PM',
  note: 'Pick one. We regroup at 4:50 PM and head to dinner at 5:00 PM.',
  minGroup: null,
  options: [
    {
      id: 'bangkok-thai',
      name: 'Bangkok Thai Massage',
      where: 'Level 3, Lot 3F-12',
      blurb: 'Foot or Thai massage to unwind before dinner. Walk-in, subject to availability.',
      price: 'Price to confirm (foot massage from ~RM53 on their board)',
      emoji: '💆',
    },
    {
      id: 'singcube-ktv',
      name: 'Singcube KTV',
      where: 'Level 2, Lots 2F-33 & 33A',
      blurb: 'Grab a karaoke room and sing your hearts out.',
      price: 'Price to confirm',
      emoji: '🎤',
    },
    {
      id: 'shopping',
      name: 'Independent Shopping',
      where: 'Anywhere in Paradigm Mall',
      blurb: 'Explore the mall at your own pace.',
      price: 'Your budget',
      emoji: '🛍️',
    },
  ],
};

// Vote 4 – lunch, ranked top 3.
export const LUNCH = {
  key: 'lunch',
  number: 4,
  title: 'Lunch restaurant',
  short: 'Lunch',
  time: '12:00 – 1:15 PM',
  note: 'Pick your top 3 in order. 1st choice = 3 points, 2nd = 2, 3rd = 1. Most points wins.',
  options: [
    { id: 'rusim-thai', name: 'Rusim Thai Kitchen', blurb: 'Thai sharing plates', where: 'Upper Ground, UG-26', emoji: '🍜' },
    { id: 'nasi-kukus', name: 'Nasi Kukus Rasa Laut', blurb: 'Nasi kukus & nasi lemak · smaller seating', where: 'Level 4, 4F-33A', emoji: '🍛' },
    { id: 'kinsahi', name: 'Kinsahi Japanese', blurb: 'Sashimi, tempura & sets · pricier', where: 'Level 3, 3F-18', emoji: '🍣' },
    { id: 'tokyo-japanese', name: 'Tokyo Japanese Cuisine', blurb: 'Ramen, rice bowls & unagi', where: 'Upper Ground, UG-25', emoji: '🍱' },
    { id: 'sopoong', name: 'Sopoong', blurb: 'Korean · cosy, fair prices', where: 'Level 1', emoji: '🥘' },
    { id: 'pepper-lunch', name: 'Pepper Lunch', blurb: 'Sizzling plates · quick & filling', where: 'Level 4', emoji: '🥩' },
  ],
};

export const LUNCH_PICKS = 3;

// Single-choice activity votes, in order.
export const ACTIVITY_VOTES = [MORNING, MIDDAY, LATE];
// The order people vote in.
export const STEPS = [MORNING, MIDDAY, LATE, LUNCH];

const ids = (group) => group.options.map((o) => o.id);
export const VALID_IDS = Object.fromEntries(STEPS.map((g) => [g.key, ids(g)]));

export function findOption(group, id) {
  return group.options.find((o) => o.id === id);
}

// Shared validation, used by the front end before sending and by the API.
export function validateBallot(b) {
  if (!b || typeof b !== 'object') return 'Missing ballot.';
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (name.length < 2 || name.length > 60) return 'Please enter your name (2–60 characters).';
  for (const g of ACTIVITY_VOTES) {
    if (!VALID_IDS[g.key].includes(b[g.key])) return `Please answer Vote ${g.number} (${g.title.toLowerCase()}).`;
  }
  if (!Array.isArray(b.lunch) || b.lunch.length !== LUNCH_PICKS) return 'Please rank exactly 3 restaurants.';
  if (new Set(b.lunch).size !== LUNCH_PICKS) return 'Your 3 restaurants must be different.';
  if (!b.lunch.every((id) => VALID_IDS.lunch.includes(id))) return 'Unknown restaurant.';
  return null;
}

// Just the ballot fields, in a fixed shape.
export function pickBallot(b) {
  const out = { name: String(b?.name || '').trim().replace(/\s+/g, ' ') };
  ACTIVITY_VOTES.forEach((g) => { out[g.key] = b?.[g.key] ?? null; });
  out.lunch = Array.isArray(b?.lunch) ? b.lunch.slice(0, LUNCH_PICKS) : [];
  return out;
}

// The day, for the home page.
export const ITINERARY = [
  { time: '9:00 AM', title: 'Travel to Paradigm Mall', detail: 'Clear JB customs and take a Grab to Paradigm Mall.' },
  { time: '9:45 AM', title: 'Meet at Paradigm Mall', detail: 'Gather at the mall before the first activities.' },
  { time: '10:00 AM', title: 'Ice skating or VR', detail: 'Blue Ice rink (Level 3) or Chroma VR (Level 4).', vote: 1 },
  { time: '11:50 AM', title: 'Meet for lunch', detail: 'Move to the restaurant picked in Vote 4.' },
  { time: '12:00 PM', title: 'Lunch together', detail: 'Until 1:15 PM, at Paradigm Mall.', vote: 4 },
  { time: '1:15 PM', title: 'Break', detail: 'Free time before the afternoon.' },
  { time: '1:30 PM', title: 'Archery or arcade', detail: 'Stars Archery (Level 3) or Aurora Games (Level 4).', vote: 2 },
  { time: '2:15 PM', title: 'Walk to the basement', detail: 'About 10 minutes.' },
  { time: '2:25 PM', title: 'Go-kart', detail: 'Toy World Drift, Basement, Lots 11–22. Everyone together.' },
  { time: '3:10 PM', title: 'Break', detail: 'Move to the late-afternoon activity.' },
  { time: '3:20 PM', title: 'Massage, KTV or shopping', detail: 'Bangkok Thai Massage (L3), Singcube KTV (L2) or shopping.', vote: 3 },
  { time: '4:50 PM', title: 'Regroup', detail: 'Get ready to leave.' },
  { time: '5:00 PM', title: 'Travel to Danga Bay', detail: 'Grab to Grand Bayview Seafood Restaurant.' },
  { time: '5:30 PM', title: 'Seafood dinner', detail: 'Grand Bayview Seafood Restaurant, Danga Bay.' },
];

export const MALL_MAP = [
  ['Level 4', 'Chroma VR · Aurora Games arcade · Nasi Kukus · Pepper Lunch'],
  ['Level 3', 'Blue Ice rink · Stars Archery · Bangkok Thai Massage · Kinsahi'],
  ['Level 2', 'Singcube KTV'],
  ['Level 1', 'Sopoong'],
  ['Upper Ground', 'Rusim Thai Kitchen · Tokyo Japanese Cuisine'],
  ['Basement', 'Toy World Drift go-kart'],
];
