/* =====================================================================
   THE RUNNERS PLAYGROUND — TRAINING PARTNER
   A day-by-day plan to a runner's race goal, on the Diary page.
   - Started from the race pacer ("🤝 Train for this goal"), which sends
     the race, distance and goal time in the link.
   - Needs a member login: the plan is saved in the runner's account
     (Firestore users/{uid}/plan/current) and a copy on this device.
   - Today's session: "✓ I did it" fills in the Run Diary form (the one
     place to log a run); "Didn't do it" marks it skipped.
   - Adjusts: 2 or more missed sessions in the last 7 days eases the next
     week back to 85%.
   - With the Daily nudge on, the reminder carries that day's session
     (OneSignal tags tp_date + tp_msg, sent by Reminders.gs).
   - After race day: a recovery week or two of short optional jogs, then
     "Plan complete" with a choice: next race, or a Keep fit plan.
   - Keep fit: no race, a steady repeating 4-week cycle (plan.mode = 'fit').
   - The card lists the next 7 days from today, with dates.
   ===================================================================== */
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PACER = window.TRP_PACER || 'https://pacer.runnersplayground.com/';

/* ---------- dates (all as 'YYYY-MM-DD', South African days) ---------- */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());
const toD = s => new Date(s + 'T00:00:00Z');
const toS = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return toS(d); };
const dow = s => (toD(s).getUTCDay() + 6) % 7;            // Mon 0 … Sun 6
const monday = s => addDays(s, -dow(s));
const daysBetween = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = s => DAY[dow(s)] + ' ' + toD(s).getUTCDate() + ' ' + MON[toD(s).getUTCMonth()];
const pace = sec => { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const dur = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const readT = v => { const p = String(v || '').trim().split(':').map(Number); if (!p.length || p.some(x => !isFinite(x))) return 0; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60; };
const r05 = x => Math.max(1, Math.round(x * 2) / 2);       // distances to the nearest 0.5 km

/* ---------- session steps (the table under today's session) ----------
   Each step: { km } or { sec }, what to do, est = sec/km (to work out where halfway is),
   show = the pace text. The table adds a "Halfway: turn around" row for out-and-back runs. */
const FEEL = { easy: 420, tempo: 360, fast: 330 };          /* Keep fit: rough paces, only to place halfway */
const stD = (km, what, est, show) => ({ km, what, est, show });
const stT = (sec, what, est, show) => ({ sec, what, est, show });
const stReps = (n, on, off) => { const a = []; for (let i = 1; i <= n; i++) { a.push({ ...on, what: on.what + ' (' + i + '/' + n + ')' }); if (off && i < n) a.push(off); } return a; };
const easyShow = p => p ? '~' + pace(p) + '/km, chatty' : 'Chatting pace';

/* ---------- the plan ----------
   Weekly layout, by runs per week and long-run day (0 = Mon … 6 = Sun):
   Q = quality (tempo or intervals, alternating weeks), E = easy, L = long. */
const LAYOUT = {
  5: { 3: { 1: 'Q', 3: 'E', 5: 'L' }, 4: { 0: 'E', 1: 'Q', 3: 'E', 5: 'L' }, 5: { 0: 'E', 1: 'Q', 2: 'E', 3: 'E', 5: 'L' } },
  6: { 3: { 1: 'Q', 3: 'E', 6: 'L' }, 4: { 1: 'Q', 3: 'E', 5: 'E', 6: 'L' }, 5: { 0: 'E', 1: 'Q', 3: 'E', 5: 'E', 6: 'L' } }
};
/* Runner-picked days (newer plans): p.runDays [0..6], p.long (one of them),
   p.club { day: 'S' social run | 'T' time trial }, p.tt (time trial km).
   S = club social run (counts as easy), T = club time trial (counts as the week's quality). */
function makeLayout(runDays, long, club) {
  const lay = {}; club = club || {};
  runDays.forEach(d => { lay[d] = club[d] === 'T' ? 'T' : club[d] === 'S' ? 'S' : 'E'; });
  lay[long] = 'L';
  if (!Object.values(lay).includes('T')) {
    /* one quality session: on a free day as far from the long run as possible, never the day before or after it */
    const gap = d => Math.min((d - long + 7) % 7, (long - d + 7) % 7);
    const free = runDays.filter(d => lay[d] === 'E' && gap(d) > 1).sort((a, b) => gap(b) - gap(a) || a - b);
    if (free.length) lay[free[0]] = 'Q';
  }
  return lay;
}
const layoutFor = p => p.runDays && p.runDays.length ? makeLayout(p.runDays, p.long, p.club) : LAYOUT[p.long][p.days];
const runCount = p => p.runDays && p.runDays.length ? p.runDays.length : p.days;

/* club sessions (same in race and Keep fit plans) */
function clubSession(kind, w, p, raceWeek) {
  const tt = p.tt || 6;
  if (kind === 'S') return raceWeek
    ? { t: 'E', km: 5, club: true, title: 'Club social run: 5 km easy', text: 'Race week, so keep it really easy and chatty. Save your legs for race day.' }
    : { t: 'E', km: 5, club: true, title: 'Club social run: 5 km', text: 'Run with the group at chatting pace. Easy days are what make the hard days work.' };
  if (raceWeek) return { t: 'E', km: tt, club: true, title: `Club time trial: ${tt} km, jog it`, text: 'Race week, so don\'t race the time trial. Jog it at chatting pace, with a few 1-minute pick-ups at race pace if you feel good.' };
  if (w % 4 === 3) return { t: 'Q', km: tt + 2, club: true, title: `Club time trial: ${tt} km at tempo effort`, text: 'An easier week: run it comfortably hard, not flat out. 1 to 2 km warm-up jog first.' };
  return { t: 'Q', km: tt + 2, club: true, title: `Club time trial: ${tt} km`, text: '1 to 2 km warm-up jog, then race it! Log it with your time: your time trials show how much you\'re improving.' };
}

const MAX_WEEKS = 20;
const peakLong = D => D <= 5 ? 8 : D <= 10 ? 14 : D <= 21.1 ? 19 : D <= 42.2 ? 32 : 42;

/* ---------- after race day: recovery ----------
   Days after the race, by race distance: a few short, very easy jogs, then "Plan complete". */
const RECOVERY = D => D > 60 ? { days: 28, runs: { 22: 3, 24: 4, 26: 4, 28: 5 } }   /* Comrades-size: 2 weeks no running, 1 week cross-training, then short jogs */
  : D <= 10 ? { days: 7, runs: { 3: 3, 5: 4, 7: 5 } }
  : D <= 21.1 ? { days: 10, runs: { 3: 3, 5: 4, 7: 5, 9: 6 } }
  : { days: 14, runs: { 4: 3, 6: 4, 8: 5, 10: 5, 12: 6, 14: 8 } };
const recoveryEnd = p => addDays(p.race.date, RECOVERY(p.race.km).days);

/* ---------- Keep fit: no race, a steady repeating 4-week cycle ----------
   Long run around the size the runner picked (easier every 4th week), one quality
   session, the rest easy. Paces by feel, since there's no goal time. */
const FIT_LONG = [0.85, 0.92, 1, 0.75];
function buildFit(p) {
  return { fit: true, first: monday(p.start || today()), layout: layoutFor(p), Lf: p.fitKm || 8 };
}
function fitSession(p, s, B) {
  if (s < B.first) return null;
  const w = daysBetween(B.first, monday(s)) / 7, kind = B.layout[dow(s)];
  if (!kind) return null;
  if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, false);
  const L = r05(B.Lf * FIT_LONG[w % 4]), E = r05(Math.min(10, Math.max(3, B.Lf * 0.5)));
  if (kind === 'L') return { t: 'L', km: L, title: `Long run: ${L} km`, text: 'Slow and steady, at a pace where you could chat the whole way. Walk breaks are fine.', steps: [stD(L, 'Long run', FEEL.easy, 'Slow & steady, chatty')] };
  if (kind === 'E') return { t: 'E', km: E, title: `Easy ${E} km`, text: 'Chatting pace. If it feels hard, slow down. Easy runs are meant to feel easy.', steps: [stD(E, 'Easy run', FEEL.easy, easyShow())] };
  if (w % 4 === 3) return { t: 'E', km: E, title: `Easy ${E} km + 6 strides`, text: 'An easier week. Chatting pace, then 6 × 20 s quick-but-relaxed strides at the end.',
    steps: [stD(E, 'Easy run', FEEL.easy, easyShow()), stT(120, '6 × 20 s strides', FEEL.fast, 'Quick but relaxed')] };
  if (w % 2 === 0) {
    const mins = [15, 20, 25][w % 4 === 0 ? 0 : 2] || 20;
    return { t: 'Q', km: r05(3 + mins / 6), title: `Tempo run: ${mins} min comfortably hard`, text: `2 km easy, then ${mins} min comfortably hard (you can talk in short bursts), then 1 km easy.`,
      steps: [stD(2, 'Warm-up', FEEL.easy, easyShow()), stT(mins * 60, 'Tempo', FEEL.tempo, 'Comfortably hard'), stD(1, 'Cool-down', FEEL.easy, easyShow())] };
  }
  const reps = w % 4 === 1 ? 6 : 5, m = w % 4 === 1 ? 400 : 600;
  return { t: 'Q', km: r05(3 + reps * m / 1000 * 1.6), title: `Intervals: ${reps} × ${m} m`, text: `2 km easy, then ${reps} × ${m} m fast but controlled, with 90 s easy jog between, then 1 km easy.`,
    steps: [stD(2, 'Warm-up', FEEL.easy, easyShow()), ...stReps(reps, stD(m / 1000, m + ' m fast', FEEL.fast, 'Fast but controlled'), stT(90, 'Jog', FEEL.easy * 1.1, 'Easy jog')), stD(1, 'Cool-down', FEEL.easy, easyShow())] };
}

function build(p) {
  if (p.mode === 'fit') return buildFit(p);
  if (isProgP(p)) return buildProg(p);
  if (racePlan(p)) return racePlan(p).build(p);
  const D = p.race.km, raceDay = p.race.date;
  const G = p.goal > 0 ? p.goal : D * (D <= 10 ? 390 : D <= 21.1 ? 420 : 450);   // no goal: a comfortable pace
  const gp = G / D;
  const d1 = D * Math.pow(3600 / G, 1 / 1.06);                                    // distance you could race in 1 hour
  const P = {
    easy: gp * (D <= 10 ? 1.22 : D <= 21.1 ? 1.18 : 1.13),
    long: gp * (D <= 10 ? 1.25 : D <= 21.1 ? 1.2 : 1.1),
    tempo: Math.min(gp * 1.1, Math.max(gp * 0.9, 3600 / d1)),
    fast: Math.min(gp, G * Math.pow(5 / D, 1.06) / 5)                             // about 5 km race pace
  };
  const raceMon = monday(raceDay);
  let first = monday(p.start || today());
  const W0 = daysBetween(first, raceMon) / 7 + 1;
  if (W0 > MAX_WEEKS) first = addDays(raceMon, -7 * (MAX_WEEKS - 1));
  const W = Math.max(1, daysBetween(first, raceMon) / 7 + 1);
  const Lp = peakLong(D), lo = D <= 5 ? 3 : 5;
  /* first long run: a bit more than the runner's longest run of the last 6 weeks (from the diary) */
  const L0 = Math.min(Lp, Math.max(lo, p.base > 0 ? Math.min(Lp * 0.7, p.base * 1.1) : Lp * 0.45));
  const nb = Math.max(1, W - 3);                                                    // weeks before the taper
  const longKm = w => {
    if (w >= W - 1) return 0;                                                       // race week
    if (w === W - 2) return r05(Lp * (D >= 21.1 ? 0.6 : 0.7));                      // taper
    if (w === W - 3 && D >= 21.1) return r05(Lp * 0.85);
    const base = L0 + (Lp - L0) * Math.min(1, w / Math.max(1, nb - 1));
    return r05(w % 4 === 3 ? base * 0.8 : base);                                  // every 4th week: easier
  };
  return { first, W, P, D, G, raceDay, longKm, layout: layoutFor(p) };
}


/* =====================================================================
   RACE-SPECIFIC PLANS
   Some races need their own kind of training. When the race picked in the
   race pacer has an entry here, its plan replaces the standard one.
   ===================================================================== */

/* ---------- COMRADES (Down Run, ~90 km) ----------
   Built from the Comrades coaching dossier (Dec 2026), mostly Coach Parry's
   approach for 2027:
   - Base until ~25 Jan, then a 20-week block.
   - Three marathon-or-longer runs, 4 weeks apart: a marathon (the qualifier),
     45 km (or Two Oceans), and a last 50 km. 50 km is the most, ever.
     The last 50 km is 6 weeks out (goal 11h+), 5 weeks (9-11h) or 4 weeks (sub-9).
   - A 5-week taper after that. No fast running in the last 7-10 days.
   - One quality session a week: hills with controlled downhills (the Down Run
     is decided by the quads), or a Comrades-pace run.
   - Walk breaks from the start (every 9 / 6 / 3 km by goal), race eating
     practice in March-April, downhills in the second half of long runs.
   - Sub-9 goals: back-to-back long weekends.
   - Cut-off points (2025 Down Run) as training targets.
   - 4-week recovery after the race: 2 weeks no running, 1 week cross-training,
     then short jogs. */
const CM_CUT = [
  { at: 'Cato Ridge', km: 30.5, t: 5 * 3600 + 10 * 60 },
  { at: 'Drummond (halfway)', km: 45, t: 6 * 3600 + 40 * 60 },
  { at: 'Winston Park', km: 58.3, t: 8 * 3600 + 30 * 60 },
  { at: 'Pinetown', km: 69.1, t: 10 * 3600 + 5 * 60 },
  { at: '45th Cutting', km: 81.5, t: 11 * 3600 + 30 * 60 },
  { at: 'Finish (Kings Park)', km: 90, t: 12 * 3600 }
];
/* medal, peak weekly km (Coach Parry, March-April) and the peak week the plan aims for */
const CM_MEDAL = G => G < 6 * 3600 ? { m: 'Wally Hayward (men) or Isavel Roche-Kelly (women)', wk: '120-160', pk: 130 }
  : G < 7.5 * 3600 ? { m: G < 7 * 3600 ? 'Silver (men) or Isavel Roche-Kelly (women)' : 'Silver', wk: '100-160', pk: 115 }
  : G < 9 * 3600 ? { m: 'Bill Rowan', wk: '80-90', pk: 88 }
  : G < 10 * 3600 ? { m: 'Robert Mtshali', wk: '70-85', pk: 80 }
  : G < 11 * 3600 ? { m: 'Bronze', wk: '60-80', pk: 72 }
  : { m: 'Vic Clapham', wk: '50-60', pk: 58 };

function buildComrades(p) {
  const D = p.race.km, raceDay = p.race.date;
  const G = p.goal > 0 ? Math.min(p.goal, 12 * 3600) : 11.5 * 3600;
  /* Coach Parry: Comrades ≈ 2.5 × marathon − 2.25 × marathon pace (min/km). Turned round: marathon ≈ Comrades / 2.447 */
  const M = G / (2.5 - 2.25 / 42.2), mp = M / 42.2;
  const P = { easy: mp * 1.1, long: mp * 1.13, cp: G / D, run: G / D * 0.94, fast: mp * 0.93 };
  const tier = G < 9 * 3600 ? 'fast' : G < 11 * 3600 ? 'mid' : 'novice';
  const raceMon = monday(raceDay);
  let first = monday(p.start || today());
  if (daysBetween(first, raceMon) / 7 + 1 > 30) first = addDays(raceMon, -7 * 29);
  const W = Math.max(1, daysBetween(first, raceMon) / 7 + 1);
  const F = { fast: 4, mid: 5, novice: 6 }[tier];                     /* weeks out for the last 50 km */
  const BIG = [[F + 8, 42.2, 'mara'], [F + 4, tier === 'fast' ? 48 : 45, 'ultra'], [F, 50, 'final']];
  const cap = { fast: 38, mid: 35, novice: 32 }[tier];                /* normal long runs top out here */
  const L0 = Math.min(21, Math.max(8, p.base > 0 ? p.base * 1.1 : 10));
  const BLOCK = 19;                                                     /* the 20-week block starts 19 weeks before race week */
  const longs = []; let top = L0 * 0.9;
  for (let w = 0; w < W; w++) {
    const wb = W - 1 - w, prev = longs[w - 1], big = BIG.find(b => b[0] === wb);
    let km, tag = wb > BLOCK ? 'base' : 'build';
    if (wb === 0) { km = 0; tag = 'race'; }
    else if (big && w >= 3 && top + 11 >= big[1]) { km = big[1]; tag = big[2]; }
    else if (wb < F) { km = Math.min({ 4: 24, 3: 21, 2: 16, 1: 12 }[wb] || 28, prev && prev.big ? 25 : 99); tag = 'taper'; }
    else if (prev && prev.big) { km = tier === 'novice' ? 18 : 21; tag = 'rec'; }
    else if (wb < BIG[0][0]) {                                          /* between the big runs */
      const next = Math.max(...BIG.map(b => b[0]).filter(x => x < wb));
      km = wb - next === 1 ? cap : cap * 0.9;
    } else {                                                            /* building up to the first big run */
      const a = wb > BLOCK ? [W - 1, L0, BLOCK + 1, 21] : [Math.min(BLOCK, W - 1), W - 1 > BLOCK ? 21 : L0, BIG[0][0] + 1, cap];
      const f = a[0] === a[2] ? 1 : (a[0] - wb) / (a[0] - a[2]);
      km = a[1] + (a[3] - a[1]) * Math.max(0, Math.min(1, f));
      if (w % 4 === 3) { km *= 0.8; tag = 'down'; }
    }
    if (!['mara', 'ultra', 'final', 'taper', 'rec', 'race'].includes(tag)) km = Math.min(km, top + 6);
    km = tag === 'race' ? 0 : r05(km);
    longs.push({ km, tag, big: ['mara', 'ultra', 'final'].includes(tag) });
    top = Math.max(top, km);
  }
  const walkKm = tier === 'fast' ? 9 : tier === 'mid' ? 6 : 3;
  const carbs = tier === 'fast' ? '60-90' : '30-50';
  return { cm: true, first, W, P, D, G, M, raceDay, tier, F, longs, walkKm, carbs, layout: layoutFor(p) };
}

/* what to add to a Comrades long run, by how many weeks are left */
function cmLongNotes(B, wb, km) {
  const n = [];
  if (wb <= 19) n.push(`Practise your race walk breaks: walk 2-3 min every ${B.walkKm} km.`);
  if (wb <= 19 && wb > 12) n.push('Pick a route with some downhills and run them controlled.');
  else if (wb <= 12 && wb >= B.F) n.push('Put the downhills in the second half, like Fields Hill on tired legs: shorter, quicker steps.');
  if (wb <= 13 && wb >= B.F) n.push(`Practise race eating: ${B.carbs} g of carbs an hour, with the drinks you'll get on the route.`);
  const c = km >= 45 ? CM_CUT[1] : km >= 30.5 ? CM_CUT[0] : null;
  if (c) n.push(`Cut-off target: reach ${c.km} km in under ${dur(c.t)} (the ${c.at.replace(' (halfway)', '')} cut-off). You should beat it easily.`);
  return n.join(' ');
}

function cmSession(p, s, B) {
  const w = daysBetween(B.first, monday(s)) / 7, wb = B.W - 1 - w, kind = B.layout[dow(s)];
  if (!kind) return null;
  const P = B.P, Lw = B.longs[w] || { km: 0, tag: 'race' };
  /* easy runs fill the week up to the medal's weekly kilometres (less in base, recovery and taper weeks) */
  const cap = { fast: 38, mid: 35, novice: 32 }[B.tier], Ln = Math.min(Lw.km, cap);
  const f = Lw.tag === 'rec' ? 0.7 : Lw.tag === 'taper' ? (wb >= 4 ? 0.8 : wb === 3 ? 0.7 : wb === 2 ? 0.5 : 0.4) : Math.max(0.6, Math.min(1, Ln / cap));
  const nE = Object.values(B.layout).filter(k => k === 'E' || k === 'S').length || 1;
  let E = r05(Math.max(4, Math.max(5, Ln * 0.3) * (wb <= 2 ? 0.7 : 1), Math.min(14, (CM_MEDAL(B.G).pk * f - Ln - 10) / nE)));
  const afterLong = B.layout[(dow(s) + 6) % 7] === 'L' && wb > 0;
  if (afterLong && Lw.big) return { t: 'E', km: 5, title: 'Recovery jog: 5 km (or rest)', text: 'After yesterday\'s big run: 30 minutes very easy, or a walk, or a rest day if your legs say so.', steps: [stD(5, 'Recovery jog', P.easy * 1.08, 'Very easy')] };
  if (afterLong && B.tier !== 'fast') E = r05(E * 0.75);
  const easy = (km, extra) => ({ t: 'E', km, title: `Easy ${km} km`, text: `Chatting pace, about ${pace(P.easy)}/km.${extra || ''}`, steps: [stD(km, 'Easy run', P.easy, easyShow(P.easy))] });
  /* race week: short and easy only, rest 2 days out */
  if (wb === 0) {
    if (kind === 'L' || daysBetween(s, B.raceDay) === 2) return null;
    if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, true);
    return easy(Math.min(5, E), ' No fast running now: the hay is in the barn. Keep warm, sleep lots, and no anti-inflammatories (NSAIDs) this week or on race day.');
  }
  if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, false);
  if (kind === 'L') {
    const L = Lw.km, notes = cmLongNotes(B, wb, L), slow = `about ${pace(P.long)}/km`;
    const step = [stD(L, 'Long run', P.long, '~' + pace(P.long) + '/km + walk breaks')];
    if (Lw.tag === 'mara') {
      const q = Math.min(B.M * 0.98, 4 * 3600 + 50 * 60);
      return { t: 'L', km: L, fixed: true, title: 'Marathon: 42.2 km (your qualifier?)', text: `Still need to qualify? Race an official marathon this weekend (or the closest one) and aim for ${dur(q)}: the cut-off is 4:59:59 and GPS times don't count. Already qualified? Run it as a long run at ${pace(P.cp)}-${pace(P.cp + 10)}/km, about your Comrades pace. Qualifiers close 3 May 2027.`, steps: [stD(L, 'Marathon', P.cp, pace(P.cp) + '/km or your qualifier pace')] };
    }
    if (Lw.tag === 'ultra') return { t: 'L', km: L, fixed: true, title: `Long run: ${L} km`, text: `Your second big run. Slow (${slow}) with walk breaks and race eating. Running Two Oceans (56 km) around now? It can take this run's place: run it easy, then take a full week off running. ${notes}`, steps: step };
    if (Lw.tag === 'final') return { t: 'L', km: L, fixed: true, title: `Your big one: ${L} km`, text: `Your last long run before Comrades, and the longest. Slow (${slow}), walk breaks, race eating, race kit. Don't make it longer and don't race it. Ran Two Oceans? Make this 45 km. The taper starts after this. ${notes}`, steps: step };
    if (Lw.tag === 'taper') return { t: 'L', km: L, title: `Taper long run: ${L} km`, text: `Easy, ${slow}. Don't test yourself and don't make up missed kilometres: the work is done. ${notes}`.trim(), steps: step };
    if (Lw.tag === 'rec') return { t: 'L', km: L, title: `Long run: ${L} km, easy`, text: `A shorter long run after last week's big one. Very relaxed, ${slow}.`, steps: step };
    return { t: 'L', km: L, title: `Long run: ${L} km`, text: `Slow and steady at ${slow}. Time on your feet is the point.${Lw.tag === 'down' ? ' An easier week.' : ''} ${notes}`.trim(), steps: step };
  }
  /* back-to-back weekends for sub-9 goals: the day after a long build run */
  if (B.tier === 'fast' && kind === 'E' && B.layout[(dow(s) + 6) % 7] === 'L' && Lw.tag === 'build' && Lw.km >= 28) {
    const k = r05(Math.min(20, Lw.km * 0.45));
    return { t: 'E', km: k, title: `Back-to-back: ${k} km easy`, text: `On yesterday's tired legs, at ${pace(P.easy)}/km or slower. This teaches your legs the second half of Comrades.`, steps: [stD(k, 'Easy run, tired legs', P.easy, easyShow(P.easy))] };
  }
  if (kind === 'E') return easy(E, wb < B.F ? ' Taper: less running, same easy feel.' : '');
  /* quality: one a week */
  const wu = stD(2, 'Warm-up', P.easy, easyShow(P.easy)), cd = stD(2, 'Cool-down', P.easy, easyShow(P.easy));
  if (wb < B.F) {
    if (wb < 2) return easy(E, ' No hard sessions this close to the race.');
    return { t: 'Q', km: 7, title: 'Short & sharp: 6 × 1 min', text: `2 km easy, then 6 × 1 min at about ${pace(P.fast)}/km (marathon effort) with 1 min jog, then 2 km easy. Keeps your legs sharp while the kilometres drop.`,
      steps: [wu, ...stReps(6, stT(60, '1 min marathon effort', P.fast, '~' + pace(P.fast) + '/km'), stT(60, 'Jog', P.easy * 1.1, 'Easy jog')), cd] };
  }
  if (wb > 19) {
    if (w % 2 === 0) { const n = Math.min(10, 6 + Math.floor(w / 2));
      return { t: 'Q', km: r05(5 + n * 0.4), title: `Hills: ${n} × 60 s`, text: `2 km easy, then ${n} × 60 s up a hill at a strong effort, jogging back down slowly. Then 2 km easy. Strong legs for Polly Shorts and Inchanga.`,
        steps: [wu, ...stReps(n, stT(60, '60 s uphill, strong', P.fast, 'Strong effort'), stT(90, 'Jog down', P.easy * 1.2, 'Slow, short steps')), cd] }; }
    return easy(E, ' Finish with 6 × 20 s quick, relaxed strides.');
  }
  if (w % 2 === 0) {
    const n = Math.min(10, 6 + Math.floor((19 - wb) / 3));
    return { t: 'Q', km: r05(5 + n * 0.6), title: `Down Run hills: ${n} × 90 s`, text: `2 km easy, then ${n} × 90 s up a hill, then run back DOWN at a steady pace with short, quick steps (don't just jog it: the downhill is the training). Then 2 km easy. This is what saves your quads on Fields Hill.`,
      steps: [wu, ...stReps(n, stT(90, '90 s uphill', P.fast, 'Strong effort'), stT(80, 'Run back down', P.run, 'Steady, short quick steps')), cd] };
  }
  const k = r05(Math.min(16, 8 + (19 - wb) * 0.5));
  return { t: 'Q', km: k + 3, title: `Comrades-pace run: ${k} km`, text: `1.5 km easy, then ${k} km at about ${pace(P.run)}/km (your Comrades running pace, a little quicker than your overall race pace because of the walk breaks), then 1.5 km easy. Practise the pace until it feels automatic.`,
    steps: [stD(1.5, 'Warm-up', P.easy, easyShow(P.easy)), stD(k, 'Comrades pace', P.run, '~' + pace(P.run) + '/km'), stD(1.5, 'Cool-down', P.easy, easyShow(P.easy))] };
}

/* this week's tip on the card */
function cmTip(B, t) {
  if (t > B.raceDay) {
    const n = daysBetween(B.raceDay, t);
    return n <= 14 ? 'Recovery weeks 1-2: no running. Walks are great, and a gentle massage after 4-5 days.'
      : n <= 21 ? 'Recovery week 3: easy cycling or swimming if you like. Still no running.'
      : 'Recovery week 4: short easy jogs of 20-30 minutes. Then you can start training again.';
  }
  const wb = B.W - 1 - Math.max(0, daysBetween(B.first, monday(t)) / 7);
  const gym = wb > 14 ? '2-3 strength sessions' : wb > 5 ? '2 strength sessions' : wb > 1 ? '1 strength session' : null;
  let tip = gym ? `This week: ${gym} (slow squats, split squats, step-downs, lunges, calf raises). Never the day before your long run.` : 'No strength work now: fresh legs for race day.';
  if (t <= '2027-01-31') tip += ' Paid half your entry? The balance is due by 31 Jan 2027.';
  else if (t <= '2027-05-03' && wb > 5) tip += ' Qualifier and medical form due by 3 May 2027 (16:30).';
  if (wb <= 1) tip += ' No anti-inflammatories (NSAIDs) before or during the race.';
  return tip;
}

/* goal, medal and cut-off targets */
function cmPanel(B) {
  const M = CM_MEDAL(B.G), rows = CM_CUT.map(c => {
    const at = B.G * c.km / B.D, spare = c.t - at;
    return `<tr><td>${esc(c.at)}<small>${c.km} km</small></td><td>${dur(c.t)}</td><td>${dur(at)}<small>${spare > 0 ? dur(spare) + ' spare' : 'too slow'}</small></td></tr>`;
  }).join('');
  return `<details class="tp-week tp-cm"><summary>Your Comrades targets</summary>
    <p class="tp-small">Goal <b>${dur(B.G)}</b>: the <b>${esc(M.m)}</b> medal. That usually takes about a <b>${dur(Math.round(B.M / 60) * 60)}</b> marathon and <b>${M.wk} km a week</b> at your peak (March-April).</p>
    <p class="tp-small">On race day: walk 2-3 min every ${B.walkKm} km from the start, eat ${B.carbs} g of carbs an hour, and take the first 30 km (it climbs!) slower than feels right.</p>
    <table class="tp-steps"><thead><tr><th>Cut-off</th><th>Closes</th><th>You (even pace)</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="tp-small">Cut-offs from the 2025 Down Run, timed from the last start group's gun. The 2027 times come in the Final Race Instructions. A cut-off is the bus, not the plan: stay well ahead of it.</p>
  </details>`;
}
const RACE_PLANS = { comrades: { build: buildComrades, session: cmSession, tip: cmTip, panel: cmPanel } };
const racePlan = p => p && p.mode !== 'fit' && p.race && RACE_PLANS[p.race.id] || null;

/* =====================================================================
   TIPS-PAGE PLANS (Couch to 5K, 10K Builder) as follow-along plans
   Started from the Tips page ("Follow this plan"), shown here like any other
   plan: today's session, next 7 days, the road ahead, ✓ I did it → diary.
   ===================================================================== */
const RUNP = 450, WALKP = 720;                                    /* rough paces, only to estimate km */
const runWalk = (warm, reps, run, walk, extra) => {
  const steps = [stT(warm, 'Brisk walk warm-up', WALKP, 'Brisk walk')];
  for (let i = 1; i <= reps; i++) { steps.push(stT(run, 'Run (' + i + '/' + reps + ')', RUNP, 'Slow & easy, you can talk')); if (walk && i < reps) steps.push(stT(walk, 'Walk', WALKP, 'Walk, catch your breath')); }
  if (extra) steps.push(...extra);
  steps.push(stT(300, 'Walk cool-down', WALKP, 'Easy walk'));
  return steps;
};
const kmOf = steps => r05(steps.reduce((a, st) => a + (st.km || st.sec / st.est), 0));
const mmss = x => x % 60 ? Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0') : x / 60 + ' min';
const C25K_WEEKS = [
  /* [reps, run s, walk s] per week; sessions in a week are the same, the last week finishes with the 5K */
  [8, 60, 120], [8, 60, 120], [5, 180, 120], [5, 180, 120], [4, 300, 60], [4, 300, 60], [2, 600, 60], null
];
const PROGS = {
  c25k: {
    name: 'Couch to 5K', weeks: 8, runs: 3, ico: '🌱',
    blurb: 'Walk-run your way to your first 5 km in 8 weeks. 3 sessions a week, about 30 minutes each.',
    session(n, w, p) {                                            /* n = 0, 1, 2: the runner's 1st, 2nd, 3rd run day of the week */
      if (n > 2) return null;
      if (w === 7) {
        if (n === 2) return { t: 'R', km: 5, title: '🏁 Your first 5K!', text: 'Run 5 km at a pace that feels easy. Walk breaks are allowed. You did the work: enjoy it, and log it in your diary!', steps: [stT(300, 'Brisk walk warm-up', WALKP, 'Brisk walk'), stD(5, 'Your 5K', RUNP, 'Easy, steady, proud')] };
        const mins = n === 0 ? 25 : 28, steps = [stT(300, 'Brisk walk warm-up', WALKP, 'Brisk walk'), stT(mins * 60, 'Run ' + mins + ' min', RUNP, 'Slow & easy, no stopping'), stT(300, 'Walk cool-down', WALKP, 'Easy walk')];
        return { t: 'E', km: kmOf(steps), title: `Run ${mins} minutes without stopping`, text: 'Slow is perfect. If you need to, walk for a minute and carry on.', steps };
      }
      const [reps, run, walk] = C25K_WEEKS[w], steps = runWalk(300, reps, run, walk);
      return { t: 'E', km: kmOf(steps), title: walk ? `Run ${mmss(run)} / walk ${mmss(walk)} × ${reps}` : `Run ${mmss(run)}`,
        text: `5 min brisk walk, then ${reps} × ${mmss(run)} slow running with ${mmss(walk)} walking in between, then a 5 min walk. Slow running is the secret.`, steps };
    }
  },
  '10k': {
    name: '10K Builder', weeks: 8, runs: 3, ico: '🚀',
    blurb: '8 weeks from 5K to 10K: one easy run, one long run and one faster session a week, with a lighter 4th week.',
    longs: [6, 7, 8, 6, 9, 10, 11, 0],
    session(n, w, p, kind) {
      const L = this.longs[w], E = w === 3 ? 4 : 5, easyP = 420;
      if (w === 7) {                                              /* race week */
        if (kind === 'L') return { t: 'R', km: 10, title: '🏁 Your 10K!', text: 'Start a little slower than you think, settle in, and finish strong. Log it in your diary afterwards!', steps: [stD(1, 'Easy warm-up jog', easyP, 'Very easy'), stD(10, 'Your 10K', 360, 'Steady, then strong')] };
        if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, true);
        if (n >= 2) return null;                                  /* two short easy runs, rest the day before */
        return { t: 'E', km: n ? 3 : 4, title: `Easy ${n ? 3 : 4} km`, text: 'Short and easy. Legs fresh for race day.', steps: [stD(n ? 3 : 4, 'Easy run', easyP, easyShow())] };
      }
      if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, false);
      if (kind === 'L') return { t: 'L', km: L, title: `Long run: ${L} km`, text: 'Slow and steady at chatting pace. Walk breaks are fine. Time on your feet is the point.', steps: [stD(L, 'Long run', easyP * 1.04, 'Slow & steady, chatty')] };
      if (kind === 'Q') {
        const reps = w === 3 ? 4 : 6, steps = [stD(2, 'Warm-up', easyP, easyShow()), ...stReps(reps, stT(120, '2 min faster', 340, 'Faster, breathing hard but in control'), stT(120, '2 min easy', easyP * 1.1, 'Easy jog')), stD(1, 'Cool-down', easyP, easyShow())];
        return { t: 'Q', km: kmOf(steps), title: `${reps} × 2 min faster, 2 min easy`, text: `2 km easy, then ${reps} × 2 min faster with 2 min easy jogging between, then 1 km easy.`, steps };
      }
      return { t: 'E', km: E, title: `Easy ${E} km`, text: 'Chatting pace. If it feels hard, slow down.', steps: [stD(E, 'Easy run', easyP, easyShow())] };
    }
  }
};
window.TRP_PROGS = Object.fromEntries(Object.entries(PROGS).map(([k, v]) => [k, { name: v.name, weeks: v.weeks, blurb: v.blurb }]));
const isProgP = p => p && p.mode === 'prog' && PROGS[p.prog];
function buildProg(p) {
  const P = PROGS[p.prog], st = p.start || today();
  const first = dow(st) <= 2 ? monday(st) : addDays(monday(st), 7);          /* Thu–Sun start: week 1 begins next Monday */
  return { prog: P, first, W: P.weeks, end: addDays(first, P.weeks * 7 - 1), layout: layoutFor(p) };
}
function progSession(p, s, B) {
  if (s < B.first || s > B.end) return null;
  const w = daysBetween(B.first, monday(s)) / 7, d = dow(s);
  const days = (p.runDays && p.runDays.length ? p.runDays : [1, 3, 5]).slice().sort((a, b) => a - b);
  if (!days.includes(d)) return null;
  if (p.prog === 'c25k') {
    /* 3 sessions a week: the long-run day plus the two earliest other days, in calendar order (the 5K is the last one) */
    const ord = (days.includes(p.long) ? days.filter(x => x !== p.long).slice(0, 2).concat(p.long) : days.slice(0, 3)).sort((a, b) => a - b);
    const n = ord.indexOf(d); return n < 0 ? null : B.prog.session(n, w, p);
  }
  const kind = B.layout[d]; if (!kind) return null;
  if (w === B.W - 1 && kind !== 'L' && kind !== 'S' && kind !== 'T') {
    const raceDay = days.find(x => B.layout[x] === 'L');
    if (raceDay != null && (d > raceDay || d === raceDay - 1)) return null;      /* rest the day before (and nothing after) */
    const n = days.filter(x => x < d && x !== raceDay && B.layout[x] !== 'S' && B.layout[x] !== 'T').length;
    return B.prog.session(n, w, p, 'E');
  }
  if (w === B.W - 1 && (kind === 'S' || kind === 'T')) {
    const raceDay = days.find(x => B.layout[x] === 'L');
    if (raceDay != null && (d > raceDay || d === raceDay - 1)) return null;
  }
  return B.prog.session(0, w, p, kind);
}

/* the session on one day (null = rest) */
function session(p, s, B) {
  B = B || build(p);
  if (p.start && s < p.start) return null;            /* nothing before the plan began */
  if (B.fit) return fitSession(p, s, B);
  if (B.prog) return progSession(p, s, B);
  if (s > B.raceDay) {
    const n = daysBetween(B.raceDay, s), R = RECOVERY(B.D), km = R.runs[n];
    if (n > R.days || !km) return null;
    return { t: 'E', km, rec: true, title: `Recovery jog: ${km} km`, text: 'Very easy, no watch-watching. If your legs still feel the race, walk it or take another rest day. That\'s fine.', steps: [stD(km, 'Recovery jog', B.P.easy * 1.08, 'Very easy, no watch')] };
  }
  if (s === B.raceDay) return { t: 'R', km: B.D, title: '🏁 Race day: ' + p.race.name, text: `${p.race.label || B.D + ' km'}. Start easy, run your plan${p.goal ? ', and go get ' + dur(p.goal) : ''}! Log your result in the diary afterwards.` };
  if (s > B.raceDay || s < B.first) return null;
  if (daysBetween(s, B.raceDay) === 1) return { t: 'E', km: 3, title: 'Shake-out: 3 km very easy', text: '15 to 20 minutes, super relaxed, plus 4 short strides. Lay out your kit tonight.',
    steps: [stD(3, 'Shake-out jog', B.P.easy * 1.05, 'Super relaxed'), stT(80, '4 × 20 s strides', B.P.fast, 'Quick but relaxed')] };
  if (racePlan(p)) return racePlan(p).session(p, s, B);
  const w = daysBetween(B.first, monday(s)) / 7, kind = B.layout[dow(s)];
  if (!kind) return null;
  const L = B.longKm(w), E = r05(Math.min(12, Math.max(3, (L || B.D) * 0.45))), raceWeek = w >= B.W - 1;
  if (raceWeek) {
    if (kind === 'L' || daysBetween(s, B.raceDay) === 2) return null;             // rest 2 days out
    if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, true);
    return kind === 'Q'
      ? { t: 'Q', km: 5, title: `Sharpener: 5 km with race-pace bits`, text: `2 km easy, then 4 × 1 min at ${pace(B.G / B.D)}/km (your race pace) with 1 min jog, then 2 km easy.`,
          steps: [stD(2, 'Warm-up', B.P.easy, easyShow(B.P.easy)), ...stReps(4, stT(60, 'Race pace', B.G / B.D, pace(B.G / B.D) + '/km'), stT(60, 'Jog', B.P.easy * 1.1, 'Easy jog')), stD(2, 'Cool-down', B.P.easy, easyShow(B.P.easy))] }
      : { t: 'E', km: Math.min(5, E), title: `Easy ${Math.min(5, E)} km`, text: `Nice and easy at about ${pace(B.P.easy)}/km. Legs fresh for race day.`, steps: [stD(Math.min(5, E), 'Easy run', B.P.easy, easyShow(B.P.easy))] };
  }
  if (kind === 'S' || kind === 'T') return clubSession(kind, w, p, false);
  if (kind === 'L') return { t: 'L', km: L, title: `Long run: ${L} km`, text: `Slow and steady at about ${pace(B.P.long)}/km. Walk breaks are fine. Time on your feet is the point.`, steps: [stD(L, 'Long run', B.P.long, '~' + pace(B.P.long) + '/km, slow & steady')] };
  if (kind === 'E') return { t: 'E', km: E, title: `Easy ${E} km`, text: `Chatting pace, about ${pace(B.P.easy)}/km. If it feels hard, slow down.`, steps: [stD(E, 'Easy run', B.P.easy, easyShow(B.P.easy))] };
  /* quality: tempo on even weeks, intervals on odd weeks */
  if (w % 2 === 0) {
    const mins = Math.round(Math.min(35, 12 + w * 2) * (B.D <= 5 ? 0.7 : 1)), km = r05(3 + mins * 60 / B.P.tempo);
    return { t: 'Q', km, title: `Tempo run: ${mins} min comfortably hard`, text: `2 km easy, then ${mins} min at about ${pace(B.P.tempo)}/km (you can talk in short bursts), then 1 km easy.`,
      steps: [stD(2, 'Warm-up', B.P.easy, easyShow(B.P.easy)), stT(mins * 60, 'Tempo', B.P.tempo, '~' + pace(B.P.tempo) + '/km, comfortably hard'), stD(1, 'Cool-down', B.P.easy, easyShow(B.P.easy))] };
  }
  const reps = Math.min(8, 4 + Math.floor(w / 2)), m = B.D >= 21.1 ? 800 : 400 + 100 * Math.min(4, Math.floor(w / 3));
  const km = r05(3 + reps * m / 1000 * 1.6);
  return { t: 'Q', km, title: `Intervals: ${reps} × ${m} m`, text: `2 km easy, then ${reps} × ${m} m at about ${pace(B.P.fast)}/km with 90 s easy jog between, then 1 km easy.`,
    steps: [stD(2, 'Warm-up', B.P.easy, easyShow(B.P.easy)), ...stReps(reps, stD(m / 1000, m + ' m fast', B.P.fast, '~' + pace(B.P.fast) + '/km'), stT(90, 'Jog', B.P.easy * 1.1, 'Easy jog')), stD(1, 'Cool-down', B.P.easy, easyShow(B.P.easy))] };
}

/* ---------- state ---------- */
const LOCAL = uid => 'trp-plan-' + uid;
let plan = null, uid = null, diaryDates = new Set(), recentLong = 0;
const acct = () => window.TRP_ACCOUNT && window.TRP_ACCOUNT.user ? window.TRP_ACCOUNT : null;
const keepLocal = () => { try { plan ? localStorage.setItem(LOCAL(uid), JSON.stringify(plan)) : localStorage.removeItem(LOCAL(uid)); } catch (e) {} };
const persist = async () => {
  keepLocal();
  const a = acct(); if (!a || !a.savePlan) return;
  try { plan ? await a.savePlan(plan) : await a.dropPlan(); }
  catch (e) { console.warn('Training plan saved on this device only (account save failed).', e); }
};
const status = s => plan && plan.log && plan.log[s];
const done = s => status(s) === 'done' || diaryDates.has(s);

/* missed = planned, in the past, not done and no diary run that day */
const missedLast7 = () => {
  const t = today(), B = build(plan); let n = 0;
  for (let i = 1; i <= 7; i++) { const s = addDays(t, -i); if (s < (plan.start || t)) break; if (session(plan, s, B) && !done(s)) n++; }
  return n;
};
const ease = () => missedLast7() >= 2 ? 0.85 : 1;
const sessionFor = (s, B) => {
  const x = session(plan, s, B); if (!x || x.t === 'R' || x.rec || x.club || x.fixed) return x;   /* fixed: race-plan key runs (e.g. the Comrades qualifier, 45 and 50 km) are never cut */
  const f = ease(); if (f === 1 || s < today()) return x;
  const km = r05(x.km * f);
  const steps = x.steps && x.steps.length && x.t !== 'Q' ? x.steps.map((st, i) => i === 0 && st.km ? { ...st, km } : st) : x.steps;
  return { ...x, km, steps, title: x.title.replace(/\d+(\.\d+)? km/, km + ' km'), eased: true };
};

/* ---------- setup link from the race pacer ---------- */
const SETUP = 'trp-tp-setup';
(() => {
  const q = new URLSearchParams(location.search);
  if (!q.get('tp')) return;
  const s = { id: q.get('race') || '', name: q.get('rn') || 'your race', date: q.get('rd') || '', km: parseFloat(q.get('km')) || 0, label: q.get('dl') || '', goal: parseInt(q.get('goal'), 10) || 0 };
  if (/^\d{4}-\d\d-\d\d$/.test(s.date) && s.km > 0) { try { sessionStorage.setItem(SETUP, JSON.stringify(s)); } catch (e) {} }
  history.replaceState(null, '', location.pathname + '#tools');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
})();
const pending = () => { try { return JSON.parse(sessionStorage.getItem(SETUP)); } catch (e) { return null; } };

/* ---------- drawing ---------- */
const box = $('tp');

/* today's session as a step table, with a "Halfway: turn around" row for out-and-back runs */
const kmTxt = k => (Math.round(k * 10) / 10) + ' km';
const stepsTable = steps => {
  if (!steps || !steps.length) return '';
  const est = st => st.km || st.sec / st.est;
  const total = steps.reduce((a, st) => a + est(st), 0), half = total / 2;
  const rows = []; let cum = 0, turned = false;
  const row = (st, km) => rows.push(`<tr><td>${km != null ? kmTxt(km) : st.km ? kmTxt(st.km) : st.sec % 60 ? st.sec + ' s' : st.sec / 60 + ' min'}</td><td><b>${esc(st.what)}</b></td><td>${esc(st.show)}</td></tr>`);
  const turn = () => { rows.push(`<tr class="tp-turn"><td colspan="3">↩️ Halfway (about ${kmTxt(half)}): turn around</td></tr>`); turned = true; };
  steps.forEach(st => {
    const d = est(st);
    if (!turned && cum + d >= half - 0.01) {
      const a = Math.round((half - cum) * 10) / 10, b = Math.round((st.km - a) * 10) / 10;
      if (st.km && a >= 0.2 && b >= 0.2) { row(st, a); turn(); row(st, b); cum += d; return; }
      if (cum + d / 2 >= half && rows.length) turn(); else { row(st); turn(); cum += d; return; }
    }
    row(st); cum += d;
  });
  return `<table class="tp-steps"><thead><tr><th>How far</th><th>Do</th><th>Pace</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <p class="tp-small">Running out and back? Turn at halfway and the session finishes at your front door. Total about ${kmTxt(total)}.</p>`;
};
let fitSetup = false;                      /* showing the Keep fit setup form */
const isFit = () => plan && plan.mode === 'fit';
const isProg = () => isProgP(plan);
const noRace = () => isFit() || isProg();
const ended = () => plan && (isProg() ? today() > build(plan).end : !isFit() && today() > recoveryEnd(plan));
const PROG_KEY = 'trp-tp-prog';
const pendingProg = () => { try { const v = sessionStorage.getItem(PROG_KEY); return PROGS[v] ? v : null; } catch (e) { return null; } };
let progSetup = null;                       /* showing the setup form for a Tips-page plan */
window.addEventListener('trp-prog', () => {
  let v = null; try { v = sessionStorage.getItem(PROG_KEY); } catch (e) {}
  if (v === 'fit') { try { sessionStorage.removeItem(PROG_KEY); } catch (e) {} progSetup = null; fitSetup = true; }
  else { progSetup = pendingProg(); fitSetup = false; }
  draw();
});
const shortDay = s => `<span class="tp-d"><b>${DAY[dow(s)]}</b><small>${toD(s).getUTCDate()} ${MON[toD(s).getUTCMonth()]}</small></span>`;
const startBtns = (raceLabel) => `<div class="tp-btns"><a class="btn dark" href="${PACER}">${raceLabel}</a><button type="button" class="btn" data-tp="fit">💪 Keep fit plan</button></div>`;

const draw = () => {
  if (!box) return;
  const a = acct(), want = pending();
  if (!a) {
    box.innerHTML = `<div class="tp-row"><span class="tp-ico" aria-hidden="true">🤝</span><div><b>Training partner</b><span>${want ? 'Log in to start your plan for <b>' + esc(want.name) + '</b>.' : 'A day-by-day plan to your race goal, or just to keep fit. Log in to start.'}</span></div><button type="button" class="btn dark sm" id="tp-login">Log in</button></div>`;
    return;
  }
  if (want && (!plan || !plan.race || plan.race.id !== want.id || plan.race.date !== want.date)) return drawSetup(want);
  if (fitSetup) return drawSetup({ fit: true });
  if (!progSetup && pendingProg() && !(plan && plan.prog === pendingProg())) progSetup = pendingProg();
  if (progSetup) return drawSetup({ prog: progSetup });
  if (!plan) {
    box.innerHTML = `<div class="tp-row"><span class="tp-ico" aria-hidden="true">🤝</span><div><b>Training partner</b><span>Training for a race? Pick it in the race pacer and tap <b>"Train for this goal"</b>. No race? Start a <b>Keep fit</b> plan.</span></div></div>${startBtns('🏁 Pick a race')}`;
    return;
  }
  const t = today(), B = build(plan);
  if (ended() && isProg()) {
    box.innerHTML = `<div class="tp-row"><span class="tp-ico" aria-hidden="true">🎉</span><div><b>You did it: ${esc(B.prog.name)} complete!</b><span>8 weeks of showing up. What's next? Pick a race to train for, or keep your legs ticking over with a Keep fit plan.</span></div></div>${startBtns('🏁 Pick a race')}<button type="button" class="tp-link" data-tp="stop">Clear this plan</button>`;
    return;
  }
  if (ended()) {
    box.innerHTML = `<div class="tp-row"><span class="tp-ico" aria-hidden="true">🎉</span><div><b>Plan complete: ${esc(plan.race.name)}</b><span>Race done, recovery done. What's next? Pick your next race, or keep your legs ticking over with a Keep fit plan.</span></div></div>${startBtns('🏁 Next race')}<button type="button" class="tp-link" data-tp="stop">Clear this plan</button>`;
    return;
  }
  const x = sessionFor(t, B), st = done(t) ? 'done' : status(t);
  const startDay = plan.start && plan.start > B.first ? plan.start : B.first;
  const before = t < startDay, after = !noRace() && t > plan.race.date;
  let next = null; for (let i = 1; i <= 14 && !next; i++) { const s = addDays(t, i); const y = sessionFor(s, B); if (y) next = { s, y }; }

  /* header line */
  let head, sub;
  if (isProg()) {
    head = 'Training partner · ' + esc(B.prog.name);
    sub = (before ? 'Week 1 starts ' + nice(startDay) : 'Week ' + Math.min(B.W, daysBetween(B.first, monday(t)) / 7 + 1) + ' of ' + B.W) + ' · ' + B.prog.runs + ' runs a week';
  } else if (isFit()) {
    head = 'Training partner · Keep fit';
    sub = (before ? 'Starts ' + nice(startDay) : 'Week ' + (daysBetween(B.first, monday(t)) / 7 + 1)) + ' · ' + runCount(plan) + ' runs a week';
  } else {
    const toGo = daysBetween(t, plan.race.date), wk = Math.min(B.W, Math.max(1, daysBetween(B.first, monday(t)) / 7 + 1));
    head = 'Training partner · ' + esc(plan.race.name);
    sub = after ? `Recovery · day ${daysBetween(plan.race.date, t)} of ${RECOVERY(B.D).days}`
      : (before ? 'Plan starts ' + nice(startDay) : 'Week ' + wk + ' of ' + B.W) + ' · ' + (toGo === 0 ? 'race day!' : toGo === 1 ? 'race tomorrow' : toGo + ' days to go') + (plan.goal ? ' · goal ' + dur(plan.goal) : '');
  }

  /* the next 7 days, starting today, with dates */
  const lastDay = isFit() ? null : isProg() ? B.end : recoveryEnd(plan);
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i)).map(s => {
    const y = sessionFor(s, B);
    const mark = !y ? '' : done(s) ? '✓' : status(s) === 'skip' ? '✗' : '';
    const what = y ? esc(y.title) : lastDay && s > lastDay ? '<i>Plan complete 🎉</i>' : '<i>Rest</i>';
    return `<li class="${s === t ? 'now' : ''}">${shortDay(s)}<span>${what}</span><b>${mark}</b></li>`;
  }).join('');

  /* the road ahead: every week after this one, up to race week (Keep fit: the next 8 weeks) */
  const endDay = isFit() ? addDays(t, 56) : isProg() ? B.end : plan.race.date, ahead = [];
  for (let m = addDays(monday(t), 7); m <= endDay && ahead.length < 24; m = addDays(m, 7)) {
    const items = Array.from({ length: 7 }, (_, i) => addDays(m, i)).map(s => ({ s, y: sessionFor(s, B) }));
    ahead.push({ m, items, km: items.reduce((a, o) => a + (o.y && o.y.km || 0), 0), race: !noRace() && plan.race.date >= m && plan.race.date <= addDays(m, 6) });
  }
  const wkNo = m => daysBetween(B.first, m) / 7 + 1;
  const aheadHtml = !ahead.length ? '' : `<details class="tp-week tp-ahead"><summary>The road ahead · ${ahead.length} more week${ahead.length === 1 ? '' : 's'}</summary>
    <p class="tp-small">Tap a week to see each day. Plans adjust as you tick sessions off, so the far-off weeks are a guide.</p>
    ${ahead.map(w => `<details class="tp-wk${w.race ? ' race' : ''}"><summary><b>${w.race ? '🏁 Race week' : isFit() ? 'Week ' + wkNo(w.m) : 'Week ' + wkNo(w.m) + ' of ' + B.W}${isProg() && wkNo(w.m) === B.W ? ' 🏁' : ''}</b><span>${toD(w.m).getUTCDate()} ${MON[toD(w.m).getUTCMonth()]} – ${toD(addDays(w.m, 6)).getUTCDate()} ${MON[toD(addDays(w.m, 6)).getUTCMonth()]}${w.km ? ' · about ' + Math.round(w.km) + ' km' : ''}</span></summary>
      <ul>${w.items.map(o => `<li class="${o.s === (noRace() ? '' : plan.race.date) ? 'now' : ''}">${shortDay(o.s)}<span>${o.y ? esc(o.y.title) : '<i>Rest</i>'}</span><b></b></li>`).join('')}</ul></details>`).join('')}
  </details>`;

  /* how the last 7 days went (planned sessions only, since the plan started) */
  let planned = 0, hit = 0;
  for (let i = 1; i <= 7; i++) { const s = addDays(t, -i); if (s < (plan.start || t)) break; if (session(plan, s, B)) { planned++; if (done(s)) hit++; } }
  const recap = planned ? `<p class="tp-small tp-recap">Last 7 days: <b>${hit} of ${planned}</b> sessions done${hit === planned ? ' 🔥' : ''}</p>` : '';

  const recNote = after && x ? '<p class="tp-note">Recovery time. These runs are optional and meant to feel easy.</p>' : '';
  box.innerHTML = `
    <div class="tp-head"><span class="tp-ico" aria-hidden="true">${isProg() ? B.prog.ico : isFit() ? '💪' : after ? '🛀' : '🤝'}</span><div><b>${head}</b><span>${sub}</span></div></div>
    <div class="tp-today">
      <small>Today · ${nice(t)}</small>
      ${x ? `<h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${stepsTable(x.steps)}${x.steps && window.TRP_GUIDE ? '<button type="button" class="btn tp-guide" data-tp="guide">🎧 Guided run (phone can stay locked)</button>' : ''}${recNote}${x.eased ? '<p class="tp-note">You missed a couple of sessions, so I\'ve eased this week back a little. No stress, just keep showing up.</p>' : ''}
        ${st === 'done' ? '<p class="tp-ok">✓ Done. Lekker! See you next session.</p>' : st === 'skip' ? '<p class="tp-ok">No worries. Rest up and go again next time. <button type="button" class="tp-link" data-tp="undo">Undo</button></p>'
          : `<div class="tp-btns"><button type="button" class="btn dark" data-tp="done">✓ I did it</button><button type="button" class="btn" data-tp="skip">Didn't do it</button></div>`}`
      : before ? `<h3>Your plan starts ${nice(startDay)}</h3><p>${isProg() ? 'Week 1 starts on a Monday so you get the whole week. Until then, a walk or two is a great warm-up.' : 'Until then, keep running easy, 2 to 3 times a week.'}</p>`
      : `<h3>Rest day 😌</h3><p>${after ? 'Your body is rebuilding after the race. Let it.' : 'Recovery is training too.'}${next ? ' Next: <b>' + esc(next.y.title) + '</b> on ' + nice(next.s) + '.' : ''}</p>`}
    </div>
    ${racePlan(plan) ? `<p class="tp-note tp-tip">💡 ${esc(racePlan(plan).tip(B, t))}</p>` : ''}
    <details class="tp-week" open><summary>Next 7 days</summary>${recap}<ul>${week}</ul></details>
    ${aheadHtml}
    ${racePlan(plan) && !after ? racePlan(plan).panel(B) : ''}
    ${after ? `<p class="tp-foot">Already know your next race? <a href="${PACER}">Pick it</a> and your new plan starts after recovery.</p>` : ''}
    ${isProg() ? `<p class="tp-foot">Going well? After week ${B.W}, pick a race in the <a href="${PACER}">race pacer</a> or start a Keep fit plan.</p>` : ''}
    ${isFit() ? `<p class="tp-foot">Got a race coming up? <a href="${PACER}">Pick it in the race pacer</a> to switch to a race plan.</p>` : ''}
    <p class="tp-foot" id="tp-push"></p>
    <button type="button" class="tp-link" data-tp="stop">Stop this plan</button>`;
  pushNote();
};

/* ---------- setup: the runner's own week ----------
   sched = { run: [days 0..6], long: day, club: { day: 'S'|'T' }, tt: 4|6|8, fitKm, goalTxt }
   Remembered on this device so the next plan starts from the same week. */
const SCHED = () => 'trp-tp-week-' + uid;
let sched = null, setupFor = null;
const freshSched = () => {
  try { const x = JSON.parse(localStorage.getItem(SCHED())); if (x && x.run && x.run.length >= 2) return { club: {}, tt: 6, ...x }; } catch (e) {}
  return { run: [1, 3, 5, 6], long: 6, club: {}, tt: 6 };
};
const fixSched = () => {
  sched.run = [...new Set(sched.run)].sort((a, b) => a - b);
  if (!sched.run.includes(sched.long)) sched.long = sched.run.includes(6) ? 6 : sched.run.includes(5) ? 5 : sched.run[sched.run.length - 1];
  Object.keys(sched.club).forEach(d => { if (!sched.run.includes(+d) || +d === sched.long) delete sched.club[d]; });
};
const CLUB_TXT = { S: 'Social', T: 'Time trial' };
const weekFields = () => {
  fixSched();
  const club = sched.run.filter(d => d !== sched.long), hasTT = Object.values(sched.club).includes('T');
  return `
    <span class="tp-lab">Days I can run</span>
    <div class="tp-days">${DAY.map((n, d) => `<button type="button" data-sd="run" data-v="${d}" aria-pressed="${sched.run.includes(d)}">${n}</button>`).join('')}</div>
    <span class="tp-lab">Long run on</span>
    <div class="tp-days">${sched.run.map(d => `<button type="button" data-sd="long" data-v="${d}" aria-pressed="${d === sched.long}">${DAY[d]}</button>`).join('')}</div>
    <span class="tp-lab">Club runs <small>(optional)</small></span>
    <p class="tp-small" style="margin:0 0 6px">Tap a day: social run, then time trial, then none. Your plan works around them.</p>
    <div class="tp-days tp-club">${club.length ? club.map(d => `<button type="button" data-sd="club" data-v="${d}" data-c="${sched.club[d] || ''}" aria-pressed="${!!sched.club[d]}">${DAY[d]}<small>${CLUB_TXT[sched.club[d]] || '–'}</small></button>`).join('') : '<p class="tp-small">Pick more run days to add a club run.</p>'}</div>
    ${hasTT ? `<span class="tp-lab">Time trial distance</span>
    <div class="tp-days">${[4, 6, 8].map(v => `<button type="button" data-sd="tt" data-v="${v}" aria-pressed="${v === sched.tt}">${v} km</button>`).join('')}</div>` : ''}`;
};

const drawSetup = w => {
  const sid = w.prog ? 'prog-' + w.prog : w.fit ? 'fit' : w.id + w.date;
  if (!sched || setupFor !== sid) {
    sched = freshSched(); setupFor = sid;
    if (w.prog) { fixSched(); }
    if (w.fit) { const opts = [5, 8, 10, 15]; sched.fitKm = opts.reduce((b, v) => Math.abs(v - (recentLong || 8)) < Math.abs(b - (recentLong || 8)) ? v : b, 8); }
    sched.goalTxt = w.goal ? dur(w.goal) : '';
  }
  if (w.prog) {
    const P = PROGS[w.prog], t = today(), st = dow(t) <= 2 ? monday(t) : addDays(monday(t), 7);
    box.innerHTML = `
      <div class="tp-head"><span class="tp-ico" aria-hidden="true">${P.ico}</span><div><b>Start ${esc(P.name)}</b><span>${esc(P.blurb)}</span></div></div>
      <form id="tp-form" class="tp-form" novalidate>
        <p class="tp-small">Week 1 starts <b>${nice(st)}</b> and you finish ${nice(addDays(st, P.weeks * 7 - 1))}. Tick off each session and it fills in your Run Diary for you.</p>
        <span class="tp-lab">Days I can run <small>(we use ${P.runs} of them)</small></span>
        <div class="tp-days">${DAY.map((n, d) => `<button type="button" data-sd="run" data-v="${d}" aria-pressed="${sched.run.includes(d)}">${n}</button>`).join('')}</div>
        <span class="tp-lab">${w.prog === 'c25k' ? 'Longest session on' : 'Long run on'}</span>
        <div class="tp-days">${sched.run.map(d => `<button type="button" data-sd="long" data-v="${d}" aria-pressed="${d === sched.long}">${DAY[d]}</button>`).join('')}</div>
        ${w.prog === '10k' ? weekFields().split('<span class="tp-lab">Club runs')[1] ? '<span class="tp-lab">Club runs' + weekFields().split('<span class="tp-lab">Club runs')[1] : '' : ''}
        <button type="submit" class="btn pk" style="margin-top:14px">Start ${esc(P.name)}</button>
        <button type="button" class="tp-link" data-tp="cancel">Not now</button>
      </form>`;
    return;
  }
  if (w.fit) {
    box.innerHTML = `
      <div class="tp-head"><span class="tp-ico" aria-hidden="true">💪</span><div><b>Start a Keep fit plan</b><span>No race needed. A steady week of runs that keeps you fit and ready for whatever comes next.</span></div></div>
      <form id="tp-form" class="tp-form" novalidate>
        ${recentLong ? `<p class="tp-small">Your longest run in the last 6 weeks: <b>${recentLong} km</b>.</p>` : ''}
        <span class="tp-lab">Long run of about</span>
        <div class="tp-days">${[5, 8, 10, 15].map(v => `<button type="button" data-sd="fitKm" data-v="${v}" aria-pressed="${v === sched.fitKm}">${v} km</button>`).join('')}</div>
        ${weekFields()}
        <button type="submit" class="btn pk" style="margin-top:14px">Start keeping fit</button>
        <button type="button" class="tp-link" data-tp="cancel">Not now</button>
      </form>`;
    return;
  }
  const raceTxt = esc(w.name) + ' · ' + esc(w.label || w.km + ' km') + ' · ' + nice(w.date);
  /* still recovering from the last race? the new plan starts after recovery */
  const recNote = plan && plan.race && today() > plan.race.date && today() <= recoveryEnd(plan) ? `<p class="tp-small">You're still in recovery from ${esc(plan.race.name)}, so your new plan starts on ${nice(addDays(recoveryEnd(plan), 1))}.</p>` : '';
  box.innerHTML = `
    <div class="tp-head"><span class="tp-ico" aria-hidden="true">🤝</span><div><b>Start your training plan</b><span>${raceTxt}</span></div></div>
    <form id="tp-form" class="tp-form" novalidate>
      ${recNote}
      ${RACE_PLANS[w.id] && w.id === 'comrades' ? '<p class="tp-small">🏅 A Comrades plan: a slow build to one 50 km run, hills for the Down Run, walk breaks and race eating practice, with the cut-offs as your targets. Best with <b>4 run days</b> a week or more.</p>' : ''}
      ${recentLong ? `<p class="tp-small">Your longest run in the last 6 weeks: <b>${recentLong} km</b>. Your plan builds from there.</p>` : '<p class="tp-small">No recent runs in your diary, so your plan starts gently. Log your runs to keep it on track.</p>'}
      <label class="field">Goal time (optional)<input id="tp-goal" inputmode="numeric" placeholder="${w.km > 60 ? 'e.g. 11:00:00' : 'e.g. 55:00'}" value="${esc(sched.goalTxt || '')}"></label>
      ${weekFields()}
      <button type="submit" class="btn pk" style="margin-top:14px">Start my plan</button>
      <button type="button" class="tp-link" data-tp="cancel">Not now</button>
    </form>`;
};

/* a tap on the week fields: update sched and redraw the setup form */
const tapWeek = b => {
  const k = b.dataset.sd, v = +b.dataset.v, g = $('tp-goal'); if (g) sched.goalTxt = g.value;
  if (k === 'run') {
    const on = sched.run.includes(v);
    if (on && sched.run.length <= 2) return;          /* at least 2 run days */
    if (!on && sched.run.length >= 6) return;          /* keep 1 rest day */
    sched.run = on ? sched.run.filter(d => d !== v) : sched.run.concat(v);
  } else if (k === 'long') sched.long = v;
  else if (k === 'club') {
    const next = { '': 'S', S: 'T', T: '' }[sched.club[v] || ''];
    if (next === 'T') Object.keys(sched.club).forEach(d => { if (sched.club[d] === 'T') sched.club[d] = 'S'; });   /* one time trial a week */
    if (next) sched.club[v] = next; else delete sched.club[v];
  } else if (k === 'tt') sched.tt = v;
  else if (k === 'fitKm') sched.fitKm = v;
  draw();
};

/* reminder line + OneSignal tags for the Daily nudge */
const pushNote = () => {
  const el = $('tp-push'); if (!el) return;
  const P = window.TRP_PUSH;
  el.innerHTML = P && P.on() ? '🔔 Your Daily nudge will tell you each day\'s session.' : '🔔 Want today\'s session as a reminder? <a href="#r-card" data-tp="nudge">Turn on the Daily nudge</a>.';
};
const syncPush = () => {
  const P = window.TRP_PUSH; if (!P || !P.on()) return;
  if (!plan || ended()) { P.tag({ tp_date: 'none', tp_msg: '' }); return; }
  const B = build(plan); let s = today(), x = null;
  for (let i = 0; i < 14; i++, s = addDays(s, 1)) { if (i === 0 && (done(s) || status(s) === 'skip')) continue; x = sessionFor(s, B); if (x) break; }
  if (!x) { P.tag({ tp_date: 'none', tp_msg: '' }); return; }
  P.tag({ tp_date: s, tp_msg: (x.t === 'R' ? '' : 'Today: ') + x.title.replace(/^🏁 /, '🏁 ') + (x.t === 'R' ? '' : ' 🏃') });
};

/* ---------- actions ---------- */
const mark = async (s, v) => { plan.log = plan.log || {}; if (v) plan.log[s] = v; else delete plan.log[s]; draw(); syncPush(); await persist(); };
const fillDiary = x => {
  const set = (id, v) => { const el = $(id); if (el) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
  set('h-date', today()); set('h-d', x.km);
  const eff = $('h-eff-in'); if (eff) { eff.value = { E: 'easy', L: 'steady', Q: 'hard', R: 'race' }[x.t] || ''; eff.dispatchEvent(new Event('change')); }
  const st = $('h-status'); if (st) { st.textContent = 'Nice one! Add your time (and fix the distance if needed), then tap "Save to my diary".'; st.classList.remove('err'); }
  if (location.hash !== '#diary') location.hash = 'diary';
  setTimeout(() => { const m = $('h-m'); if (m) { m.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => m.focus({ preventScroll: true }), 400); } }, 120);
};
box && box.addEventListener('click', async e => {
  const b = e.target.closest('[data-tp],#tp-login,[data-sd]'); if (!b) return;
  if (b.id === 'tp-login') { window.TRP_ACCOUNT && window.TRP_ACCOUNT.open('in'); return; }
  if (b.dataset.sd) { tapWeek(b); return; }
  const t = today(), act = b.dataset.tp;
  if (act === 'done') { const x = sessionFor(t); await mark(t, 'done'); if (x) fillDiary(x); }
  else if (act === 'guide') { const x = sessionFor(t); if (x && window.TRP_GUIDE) window.TRP_GUIDE.open(x, box); }
  else if (act === 'skip') await mark(t, 'skip');
  else if (act === 'undo') await mark(t, null);
  else if (act === 'cancel') { fitSetup = false; progSetup = null; sched = null; try { sessionStorage.removeItem(SETUP); sessionStorage.removeItem(PROG_KEY); } catch (err) {} draw(); }
  else if (act === 'fit') { fitSetup = true; draw(); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  else if (act === 'nudge') { e.preventDefault(); const c = $('r-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  else if (act === 'stop') {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to stop and delete this plan'; return; }
    plan = null; draw(); syncPush(); await persist();
  }
});
box && box.addEventListener('submit', async e => {
  e.preventDefault();
  if (!sched) return;
  fixSched();
  const week = { runDays: sched.run.slice(), long: sched.long, club: { ...sched.club }, tt: sched.tt, days: sched.run.length };
  try { localStorage.setItem(SCHED(), JSON.stringify({ run: sched.run, long: sched.long, club: sched.club, tt: sched.tt })); } catch (err) {}
  const w = progSetup ? null : pending();
  if (progSetup) {
    plan = { mode: 'prog', prog: progSetup, race: null, base: recentLong || 0, ...week, start: today(), created: today(), log: {} };
    progSetup = null; try { sessionStorage.removeItem(PROG_KEY); } catch (err) {}
  } else if (w) {
    const goal = readT($('tp-goal').value);
    /* still recovering from the last race: the new plan starts the day after recovery */
    const rec = plan && plan.race && today() > plan.race.date && today() <= recoveryEnd(plan) ? addDays(recoveryEnd(plan), 1) : '';
    const start = rec && rec < w.date ? rec : today();
    plan = { race: { id: w.id, name: w.name, date: w.date, km: w.km, label: w.label }, goal: goal > 60 ? goal : 0, base: recentLong || 0, ...week, start, created: today(), log: {} };
    try { sessionStorage.removeItem(SETUP); } catch (err) {}
  } else if (fitSetup) {
    plan = { mode: 'fit', race: null, fitKm: sched.fitKm || 8, base: recentLong || 0, ...week, start: today(), created: today(), log: {} };
    fitSetup = false;
  } else return;
  sched = null;
  draw(); syncPush(); await persist();
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* a run saved in the diary on a planned day counts as done */
window.addEventListener('trp-run-saved', e => {
  const r = e.detail; if (!plan || !r || !r.date) return;
  diaryDates.add(r.date);
  if (session(plan, r.date) && status(r.date) !== 'done') mark(r.date, 'done'); else draw();
});
window.addEventListener('trp-nudge', () => { syncPush(); pushNote(); });

/* ---------- login ---------- */
const load = async () => {
  const a = acct();
  if (!a) { uid = null; plan = null; diaryDates = new Set(); draw(); return; }
  uid = a.user.uid;
  try { plan = JSON.parse(localStorage.getItem(LOCAL(uid))); } catch (e) { plan = null; }
  draw();
  try { if (a.plan) { const p = await a.plan(); if (p) { plan = p; keepLocal(); } else if (plan) persist(); } } catch (e) { /* keep the device copy */ }
  try {
    const runs = await a.runs(), cut = addDays(today(), -42);
    diaryDates = new Set(runs.map(r => String(r.date || '')));
    recentLong = Math.max(0, ...runs.filter(r => String(r.date || '') >= cut).map(r => parseFloat(r.km) || 0));
  } catch (e) {}
  draw(); syncPush();
};
window.addEventListener('trp-auth', load);
draw();
setInterval(() => { if (plan && document.visibilityState === 'visible') draw(); }, 10 * 60 * 1000); /* rolls over at midnight */

/* for testing in the browser console */
window.TRP_TRAINING = { build, session, get plan() { return plan; } };
})();
