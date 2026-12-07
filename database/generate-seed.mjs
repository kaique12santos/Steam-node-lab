import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = join(__dirname, 'seed.sql');

const SEED = 0x57ea1a0b;

/**
 * Deterministic PRNG (Mulberry32) so seed.sql is identical across runs and OSes.
 * @param {number} seed
 * @returns {() => number}
 */
function createMulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = createMulberry32(SEED);

function randInt(min, max) {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

const GENRES = [
  'RPG',
  'Action',
  'Indie',
  'Strategy',
  'Horror',
  'Simulation',
  'Adventure',
  'Sports',
];

const ADJECTIVES = [
  'Shadow',
  'Cyber',
  'Eternal',
  'Crimson',
  'Neon',
  'Starlight',
  'Iron',
  'Frost',
  'Arcane',
  'Quantum',
  'Hollow',
  'Solar',
  'Valkyrie',
  'Abyssal',
  'Golden',
  'Silent',
];

const NOUNS = [
  'Odyssey',
  'Chronicles',
  'Protocol',
  'Vanguard',
  'Horizon',
  'Sanctuary',
  'Dominion',
  'Reckoning',
  'Frontier',
  'Syndicate',
  'Citadel',
  'Eclipse',
  'Drift',
  'Bastion',
  'Legacy',
  'Pulse',
];

const USERS = [
  { id: 1, username: 'player_broke', balance_cents: 0 },
  { id: 2, username: 'player_rich', balance_cents: 500000 },
  { id: 3, username: 'player_casual', balance_cents: 15000 },
  { id: 4, username: 'player_indie', balance_cents: 4500 },
  { id: 5, username: 'player_collector', balance_cents: 250000 },
  { id: 6, username: 'player_bargain', balance_cents: 9900 },
  { id: 7, username: 'player_rpg_fan', balance_cents: 80000 },
  { id: 8, username: 'player_streamer', balance_cents: 120000 },
  { id: 9, username: 'player_newbie', balance_cents: 2500 },
  { id: 10, username: 'player_veteran', balance_cents: 35000 },
];

const lines = [
  '-- Generated deterministically by database/generate-seed.mjs',
  '-- Do not edit manually.',
  'BEGIN TRANSACTION;',
  '',
];

for (const user of USERS) {
  lines.push(
    `INSERT INTO users (id, username, balance_cents) VALUES (${user.id}, '${escapeSql(user.username)}', ${user.balance_cents});`
  );
}

lines.push('');

const TOTAL_GAMES = 1000;

for (let id = 1; id <= TOTAL_GAMES; id++) {
  const adj = ADJECTIVES[randInt(0, ADJECTIVES.length - 1)];
  const noun = NOUNS[randInt(0, NOUNS.length - 1)];
  const title = `${adj} ${noun} #${id}`;
  const genre = GENRES[(id - 1) % GENRES.length];
  const releaseYear = randInt(2000, 2026);
  const isOnSale = rand() < 0.35 ? 1 : 0;

  let priceCents;
  if (id === 1) {
    priceCents = 10000;
  } else if (id === 2) {
    priceCents = 5000;
  } else {
    // Prices in realistic 10-cent steps between 990 and 34990
    const steps = randInt(99, 3499);
    priceCents = steps * 10;
  }

  lines.push(
    `INSERT INTO games (id, title, genre, price_cents, release_year, is_on_sale) VALUES (${id}, '${escapeSql(title)}', '${escapeSql(genre)}', ${priceCents}, ${releaseYear}, ${isOnSale});`
  );
}

lines.push('', 'COMMIT;', '');

writeFileSync(OUTPUT_PATH, lines.join('\n'), 'utf8');
console.log(`Generated ${OUTPUT_PATH} (${USERS.length} users, ${TOTAL_GAMES} games).`);
