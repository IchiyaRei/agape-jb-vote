// Single source of truth for every voting option.
// Used by the React front end AND the Vercel API (/api/vote.js).
// If you change an id here, change the same id in apps-script/Code.gs too.
//
// Images: drop a photo into /public/images/ named <id>.jpg
// (e.g. public/images/blue-ice.jpg). Until then a coloured tile is shown.

export const RETREAT = {
  name: 'Agape CG JB Retreat',
  date: 'Saturday, 12 December 2026',
  place: 'Paradigm Mall, Johor Bahru',
};

export const MORNING = {
  key: 'morning',
  title: 'Morning activity',
  time: '10:00 – 11:45 AM',
  note: 'We split into two groups. Each group needs at least 3 people.',
  options: [
    {
      id: 'blue-ice',
      name: 'Blue Ice Skating',
      where: 'Level 3, Lot 3F-30',
      blurb: 'Glide, wobble and laugh together. Socks and gloves are compulsory (about RM15 if you need to buy them).',
      price: '~RM45',
      emoji: '⛸️',
    },
    {
      id: 'chroma-vr',
      name: 'Chroma VR',
      where: 'Level 4, Lot K-29, near McDonald’s',
      blurb: 'Team up inside virtual worlds. Walk-in, no booking needed.',
      price: '~RM40',
      emoji: '🥽',
    },
  ],
};

export const AFTERNOON = {
  key: 'afternoon',
  title: 'Afternoon activity',
  time: '4:30 – 6:00 PM',
  note: 'We split into two groups. Each group needs at least 3 people.',
  options: [
    {
      id: 'bangkok-thai',
      name: 'Bangkok Thai Massage',
      where: 'Level 3, Lot 3F-12',
      blurb: 'Foot or Thai massage to unwind before dinner. Walk-in, subject to availability.',
      price: 'From ~RM53 (30-min foot massage)',
      emoji: '💆',
    },
    {
      id: 'shopping',
      name: 'Independent Shopping',
      where: 'Anywhere in Paradigm Mall',
      blurb: 'Explore the mall at your own pace. Regroup at FunMax, Level 2, at 6:00 PM.',
      price: 'Your budget',
      emoji: '🛍️',
    },
  ],
};

export const LUNCH = {
  key: 'lunch',
  title: 'Lunch restaurant',
  time: '12:00 – 1:30 PM',
  note: 'Pick your top 3 in order. 1st choice = 3 points, 2nd = 2, 3rd = 1. Most points wins.',
  options: [
    { id: 'rusim-thai', name: 'Rusim Thai Kitchen', blurb: 'Thai', emoji: '🍜' },
    { id: 'manzanita', name: 'Manzanita', where: 'Level 4, Lots F4 45C & 45D', blurb: 'Western', emoji: '🍝' },
    { id: 'nasi-kukus', name: 'Nasi Kukus Rasa Laut', blurb: 'Malay', emoji: '🍛' },
    { id: 'kinsahi', name: 'Kinsahi Japanese', blurb: 'Japanese', emoji: '🍣' },
    { id: 'tokyo-japanese', name: 'Tokyo Japanese Cuisine', blurb: 'Japanese', emoji: '🍱' },
    { id: 'sopoong', name: 'Sopoong', blurb: 'Korean', emoji: '🥘' },
    { id: 'pepper-lunch', name: 'Pepper Lunch', blurb: 'Sizzling teppan', emoji: '🥩' },
  ],
};

export const LUNCH_PICKS = 3;

const ids = (group) => group.options.map((o) => o.id);
export const VALID_IDS = {
  morning: ids(MORNING),
  afternoon: ids(AFTERNOON),
  lunch: ids(LUNCH),
};

export function findOption(group, id) {
  return group.options.find((o) => o.id === id);
}

// Shared validation, used by the front end before sending and by the API.
export function validateBallot(b) {
  if (!b || typeof b !== 'object') return 'Missing ballot.';
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (name.length < 2 || name.length > 60) return 'Please enter your name (2–60 characters).';
  if (!VALID_IDS.morning.includes(b.morning)) return 'Please choose a morning activity.';
  if (!VALID_IDS.afternoon.includes(b.afternoon)) return 'Please choose an afternoon activity.';
  if (!Array.isArray(b.lunch) || b.lunch.length !== LUNCH_PICKS) return 'Please rank exactly 3 restaurants.';
  if (new Set(b.lunch).size !== LUNCH_PICKS) return 'Your 3 restaurants must be different.';
  if (!b.lunch.every((id) => VALID_IDS.lunch.includes(id))) return 'Unknown restaurant.';
  return null;
}
