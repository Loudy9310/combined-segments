/* Demo state. Unique users, CPM and data owners are NOT stored here: count them with engine.js.
   requests.count = requests from this DSP for the default period (yesterday and today), all in the last 24 hours.
   requests.last = minutes before the last hourly update: update at 14:00 and last: 2 give 13:58.
   change = change of unique users after the last hourly recalculation, %.
   For any other day use a stable pseudo-random number: half of `requests`, plus or minus 15%, and 0 before createdDaysAgo.
   matches = Math.round(requests * uniqueUsers / 250000), match rate = matches / requests. */
const inc = (...segments) => ({ type: 'include', segments });
const exc = (...segments) => ({ type: 'exclude', segments });

export const DSPS = ['DSP 1', 'DSP 2', 'DSP 3', 'DSP 4', 'DSP 5'];

export const ACCOUNTS = [
  { id: 'agency', name: 'Agency user' },          // starts with the combined segments below
  { id: 'new', name: 'New advertiser' }           // starts empty: shows screen 01
];

export const NEXT_ID = 113;                        // the next created combined segment is SEG-0113

export const COMBINED = [
  { id: 'SEG-0112', name: 'Healthy Kyiv, new customers', status: 'on', change: 0.4, createdDaysAgo: 9, modifiedDaysAgo: 2, dsps: ['DSP 1', 'DSP 3'],
    groups: [inc('S-1001', 'S-2001'), inc('S-3004'), exc('S-9001')],
    requests: { 'DSP 1': { count: 1204110, last: 2 }, 'DSP 3': { count: 638200, last: 3 } } },
  { id: 'SEG-0111', name: 'Young families in Kyiv', status: 'on', change: 1.1, createdDaysAgo: 12, modifiedDaysAgo: 5, dsps: ['DSP 2'],
    groups: [inc('S-1004', 'S-3002'), inc('S-3004')],
    requests: { 'DSP 2': { count: 964780, last: 1 } } },
  { id: 'SEG-0109', name: 'New gym prospects', status: 'on', change: -0.6, createdDaysAgo: 20, modifiedDaysAgo: 1, dsps: ['DSP 1', 'DSP 2', 'DSP 4'],
    groups: [inc('S-1001', 'S-1002'), exc('S-2002', 'S-9001'), inc('S-3004')],
    requests: { 'DSP 1': { count: 1102300, last: 1 }, 'DSP 2': { count: 798140, last: 2 }, 'DSP 4': { count: 410100, last: 19 } } },
  { id: 'SEG-0108', name: 'Premium travelers', status: 'on', change: 0, createdDaysAgo: 21, modifiedDaysAgo: 14, dsps: ['DSP 3'],
    groups: [inc('S-1008', 'S-4003'), inc('S-3001')],
    requests: { 'DSP 3': { count: 418220, last: 8 } } },
  { id: 'SEG-0105', name: 'Parents or pet owners', status: 'on', change: 0.2, createdDaysAgo: 27, modifiedDaysAgo: 27, dsps: ['DSP 5'],
    groups: [inc('S-1004', 'S-1005', 'S-3002')], requests: {} },
  { id: 'SEG-0104', name: 'Win-back: former members', status: 'off', change: 0, createdDaysAgo: 33, modifiedDaysAgo: 6, dsps: ['DSP 1'],
    groups: [inc('S-2003'), inc('S-1001', 'S-1002'), exc('S-2002')], requests: {} },
  { id: 'SEG-0103', name: 'Gamers with a credit card', status: 'on', change: 0.8, createdDaysAgo: 35, modifiedDaysAgo: 11, dsps: ['DSP 2', 'DSP 4'],
    groups: [inc('S-3003'), inc('S-4001')],
    requests: { 'DSP 2': { count: 702400, last: 2 }, 'DSP 4': { count: 425000, last: 5 } } },
  { id: 'SEG-0102', name: 'Promo hunters, not my customers', status: 'on', change: -1.3, createdDaysAgo: 40, modifiedDaysAgo: 3, dsps: ['DSP 1'],
    groups: [inc('S-1007'), exc('S-9001', 'S-9002')],
    requests: { 'DSP 1': { count: 705150, last: 1 } } },
  { id: 'SEG-0101', name: 'Homeowners with kids', status: 'on', change: 0.1, createdDaysAgo: 43, modifiedDaysAgo: 43, dsps: ['DSP 3'],
    groups: [inc('S-4002'), inc('S-1004', 'S-3002')], requests: {} },
  { id: 'SEG-0098', name: 'Yoga and mortgage', status: 'locked', change: null, createdDaysAgo: 48, modifiedDaysAgo: 48, dsps: ['DSP 2'],
    groups: [inc('S-2004'), inc('S-4002'), exc('S-2005')], requests: {} }   // fewer than 100 users: turned off and locked by the system
];
