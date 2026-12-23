/* Campaign. goals[0] must be met to open the next level; the other two are extra stars. */
const T = s => s.split(' ').map(q => { const [k, w] = q.split(':'); return [k, +w]; });
const L = (name, env, kind, len, diff, table, goals, x = {}) => ({ name, env, kind, len, diff, table: T(table), goals, ...x });
export const LEVELS = [
  L('First Tracks', 'bluebird', 'trial', 900, .05, 'open:20 boost:14 ramp:14 piles:10', [['finish'], ['coins', 30], ['crash', 0]]),
  L('Little Air', 'bluebird', 'trial', 1080, .05, 'ramp:50 open:14 boost:8', [['land', 2], ['kinds', 3], ['crash', 0]]),
  L('Coin Run', 'bluebird', 'trial', 1080, .15, 'open:20 tunnel:14 ice:10 ramp:10 boost:12', [['coins', 40], ['time', 38], ['crash', 0]]),
  L('Pine Slalom', 'bluebird', 'trial', 1200, .45, 'trees:60 open:8 boost:10', [['time', 48], ['coins', 40], ['crash', 0]]),
  L('Snowman Party', 'bluebird', 'trial', 1200, .15, 'open:30 trees:14 piles:16 boost:8', [['smash', 4], ['smash', 9], ['time', 44]], { men: 3 }),
  L('Race: Suki', 'bluebird', 'cup', 1440, .25, 'boost:18 ramp:26 tunnel:12 ice:10 trees:10 open:10', [['win'], ['coins', 40], ['crash', 0]], { rivals: ['Suki'], pace: .95 }),
  L('Tunnel Vision', 'ember', 'trial', 1200, .3, 'tunnel:50 ramp:20 boost:12 ice:10', [['time', 48], ['coins', 50], ['crash', 0]]),
  L('Log Jam', 'ember', 'obstacle', 1200, .35, 'logs:60 boost:10 open:12', [['crash', 3], ['coins', 40], ['crash', 0]]),
  L('Big Kickers', 'ember', 'park', 1500, .1, 'ramp:80 boost:10', [['tricks', 4000], ['tricks', 10000], ['crash', 0]]),
  L('Flat Out', 'ember', 'trial', 1500, .2, 'boost:50 ramp:18 open:10 ice:8', [['speed', 180], ['time', 48], ['coins', 50]]),
  L('Rock Garden', 'ember', 'trial', 1320, .6, 'rocks:60 boost:8 open:8', [['time', 50], ['coins', 45], ['crash', 0]]),
  L('Race: Otto', 'ember', 'cup', 1560, .35, 'boost:18 ramp:26 tunnel:14 ice:8 trees:14 rocks:8', [['win'], ['land', 3], ['crash', 1]], { rivals: ['Otto'], pace: .98 }),
  L('Night Slide', 'aurora', 'trial', 1320, .4, 'ice:60 boost:10 open:10', [['time', 54], ['coins', 45], ['crash', 0]]),
  L('Lantern Slalom', 'aurora', 'trial', 1440, .7, 'trees:50 rocks:16 boost:10', [['time', 54], ['crash', 1], ['coins', 50]]),
  L('Rail Yard', 'aurora', 'park', 1500, .1, 'box:70 ramp:16 boost:6', [['rail', 2], ['rail', 5], ['tricks', 6000]]),
  L('Snowball Alley', 'aurora', 'obstacle', 1320, .5, 'balls:60 boost:10 open:8', [['crash', 4], ['time', 50], ['crash', 1]]),
  L('Combo Night', 'aurora', 'park', 1680, .1, 'ramp:85 boost:8', [['combo', 3], ['combo', 5], ['kinds', 6]]),
  L('Race: Bruno and Kit', 'aurora', 'cup', 1680, .45, 'boost:18 ramp:24 tunnel:12 ice:14 trees:14 rocks:10', [['win'], ['time', 54], ['crash', 1]], { rivals: ['Bruno', 'Kit'], pace: .99 }),
  L('Into the Storm', 'whiteout', 'trial', 1440, .55, 'trees:24 ice:24 rocks:18 ramp:16 boost:12', [['time', 54], ['coins', 50], ['crash', 0]]),
  L('Ice Wall Maze', 'whiteout', 'obstacle', 1320, .5, 'walls:70 boost:8 open:8', [['crash', 4], ['time', 48], ['crash', 1]]),
  L('Trick Storm', 'whiteout', 'park', 1680, .1, 'ramp:80 box:12 boost:8', [['tricks', 8000], ['kinds', 6], ['tricks', 18000]]),
  L('No Brakes', 'whiteout', 'trial', 1680, .4, 'boost:34 ramp:26 tunnel:14 ice:14', [['time', 58], ['time', 50], ['crash', 0]]),
  L('The Gauntlet', 'whiteout', 'obstacle', 1800, .7, 'trees:14 rocks:14 logs:16 walls:16 balls:16 ice:10 ramp:8', [['crash', 5], ['time', 75], ['crash', 2]]),
  L('Summit Final', 'whiteout', 'cup', 1920, .5, 'boost:18 ramp:26 tunnel:12 ice:14 trees:12 rocks:10', [['win'], ['land', 4], ['crash', 0]], { rivals: ['Nell', 'Otto', 'Suki', 'Bruno', 'Kit'], pace: 1 }),
  L('Thin Air', 'everest', 'trial', 1440, .4, 'ramp:24 open:14 boost:16 piles:10 ice:12', [['time', 50], ['coins', 45], ['crash', 0]]),
  L('Icefall', 'everest', 'obstacle', 1440, .45, 'walls:40 ice:34 boost:8 open:8', [['crash', 4], ['time', 50], ['crash', 1]]),
  L('Boulder Drop', 'everest', 'trial', 1560, .7, 'rocks:60 ramp:14 boost:10', [['time', 54], ['coins', 50], ['crash', 0]]),
  L('Above the Clouds', 'everest', 'park', 1680, .1, 'ramp:80 box:8 boost:10', [['tricks', 9000], ['combo', 5], ['tricks', 20000]]),
  L('Free Fall', 'everest', 'trial', 1800, .35, 'boost:44 ramp:28 ice:14', [['speed', 195], ['time', 53], ['crash', 1]]),
  L('Race: Top of the World', 'everest', 'cup', 2040, .55, 'boost:18 ramp:28 ice:16 rocks:14 tunnel:10 trees:8', [['win'], ['land', 4], ['crash', 0]], { rivals: ['Nell', 'Otto', 'Suki', 'Bruno', 'Kit'], pace: 1.01 }),
];
LEVELS.forEach((l, i) => { l.seed = 40013 + i * 977; });
const s = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, num = n => n.toLocaleString('en-US'), pl = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
/* each goal: text, current value from the run, and whether it only settles at the finish line */
export const GOALS = {
  finish: { text: () => 'Reach the finish', end: S => true },
  win: { text: () => 'Win the race', end: S => S.placeNow === 1, live: S => ['1st', '2nd', '3rd', '4th', '5th', '6th'][S.placeNow - 1] || '' },
  time: { text: n => `Finish in ${s(n)}`, end: (S, n) => S.time <= n, lost: (S, n) => S.time > n },
  crash: { text: n => n ? `At most ${n === 1 ? '1 crash' : n + ' crashes'}` : 'No crashes', end: (S, n) => S.hits <= n, lost: (S, n) => S.hits > n, live: (S, n) => n ? `${S.hits} of ${n}` : '' },
  coins: { text: n => `Collect ${pl(n, 'coin')}`, v: S => S.coins }, land: { text: n => `Land ${pl(n, 'trick')}`, v: S => S.landed },
  kinds: { text: n => `Land ${n} different tricks`, v: S => Object.keys(S.seen).length }, smash: { text: n => `Smash ${n} snowmen`, v: S => S.smash },
  tricks: { text: n => `Score ${num(n)} trick points`, v: S => Math.round(S.tricks) }, speed: { text: n => `Hit ${n} km/h`, v: S => Math.round(S.topSpeed * 3.6) },
  rail: { text: n => `Ride rails for ${n} seconds`, v: S => +S.rail.toFixed(1) }, combo: { text: n => `Build a x${n} combo`, v: S => S.maxCombo },
};
export const goalText = ([k, n]) => GOALS[k].text(n);
export const goalMet = (S, [k, n], over) => { const g = GOALS[k]; return g.v ? g.v(S) >= n : over && g.end(S, n); };
export const goalLost = (S, [k, n]) => !!GOALS[k].lost?.(S, n);
export const goalLive = (S, [k, n]) => { const g = GOALS[k]; return g.v ? `${num(Math.min(g.v(S), n))}/${num(n)}` : g.live ? g.live(S, n) : ''; };
