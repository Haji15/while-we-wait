// 28 squares, 8 along each side. Position 0 is Start and play runs clockwise.
export const GROUPS = {
  A: { name: 'Brown', colour: '#8a5a36', house: 50 },
  B: { name: 'Sky', colour: '#4aa8d8', house: 50 },
  C: { name: 'Pink', colour: '#d6559a', house: 100 },
  D: { name: 'Orange', colour: '#ee8a2c', house: 100 },
  E: { name: 'Green', colour: '#2f9a5c', house: 150 },
  F: { name: 'Purple', colour: '#6b4fc4', house: 150 },
};

const home = (name, group, price) => ({ type: 'home', name, group, price });
const ferry = name => ({ type: 'ferry', name, price: 160 });
const bottle = { type: 'bottle', name: 'Message in a Bottle' };

export const BOARD = [
  { type: 'start', name: 'Start' },
  home('Gull Lane', 'A', 60), bottle, home('Crab Alley', 'A', 60),
  ferry('North Ferry'), home('Net Street', 'B', 100), home('Rope Walk', 'B', 100),
  { type: 'dock', name: 'Dry Dock' },
  home('Buoy Road', 'B', 120), home('Anchor Street', 'C', 140), bottle,
  ferry('East Ferry'), home('Sail Loft', 'C', 140), home('Compass Court', 'C', 160),
  { type: 'calm', name: 'Calm Bay' },
  home('Lantern Hill', 'D', 180), home('Beacon Road', 'D', 180), bottle,
  ferry('South Ferry'), home('Tide Terrace', 'D', 200), home('Coral Crescent', 'E', 240),
  { type: 'todock', name: 'Storm Damage' },
  home('Pearl Parade', 'E', 240), { type: 'tax', name: 'Harbor Dues', amount: 100 }, home('Marina Walk', 'E', 260),
  ferry('West Ferry'), home('Captain’s Quay', 'F', 320), home('Admiral’s Point', 'F', 360),
];

export const DOCK = BOARD.findIndex(q => q.type === 'dock');
export const START_CASH = 1000;
export const START_PAY = 150;
export const DOCK_FEE = 50;
export const MAX_HOUSES = 4;
export const HOUSE_RENT = [1, 4, 10, 20, 30]; // times the plain rent, by number of houses
export const FERRY_RENT = [30, 70, 120, 200]; // by ferries owned

export const BOTTLES = [
  { text: 'You win the sandcastle contest. Collect $50.', cash: 50 },
  { text: 'Your fish stall sells out. Collect $100.', cash: 100 },
  { text: 'You find a pearl in your lunch. Collect $75.', cash: 75 },
  { text: 'A tourist overpays for a boat ride. Collect $25.', cash: 25 },
  { text: 'A seagull steals your wallet. Pay $25.', cash: -25 },
  { text: 'Your boat needs new paint. Pay $50.', cash: -50 },
  { text: 'You buy everyone ice cream. Pay $75.', cash: -75 },
  { text: 'A storm rattles your roofs. Pay $25 for each house you own.', perHouse: 25 },
  { text: 'A fair wind blows you to Start.', to: 0 },
  { text: 'You catch the East Ferry.', to: 11 },
  { text: 'You are invited to Admiral’s Point.', to: 27 },
  { text: 'The tide drags you back 3 squares.', back: 3 },
  { text: 'Your hull is leaking. Go to the Dry Dock.', dock: true },
];
