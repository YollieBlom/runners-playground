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

/* ---------- the plan ----------
   Weekly layout, by runs per week and long-run day (0 = Mon … 6 = Sun):
   Q = quality (tempo or intervals, alternating weeks), E = easy, L = long. */
const LAYOUT = {
  5: { 3: { 1: 'Q', 3: 'E', 5: 'L' }, 4: { 0: 'E', 1: 'Q', 3: 'E', 5: 'L' }, 5: { 0: 'E', 1: 'Q', 2: 'E', 3: 'E', 5: 'L' } },
  6: { 3: { 1: 'Q', 3: 'E', 6: 'L' }, 4: { 1: 'Q', 3: 'E', 5: 'E', 6: 'L' }, 5: { 0: 'E', 1: 'Q', 3: 'E', 5: 'E', 6: 'L' } }
};
const MAX_WEEKS = 20;
const peakLong = D => D <= 5 ? 8 : D <= 10 ? 14 : D <= 21.1 ? 19 : D <= 42.2 ? 32 : 42;

/* ---------- after race day: recovery ----------
   Days after the race, by race distance: a few short, very easy jogs, then "Plan complete". */
const RECOVERY = D => D <= 10 ? { days: 7, runs: { 3: 3, 5: 4, 7: 5 } }
  : D <= 21.1 ? { days: 10, runs: { 3: 3, 5: 4, 7: 5, 9: 6 } }
  : { days: 14, runs: { 4: 3, 6: 4, 8: 5, 10: 5, 12: 6, 14: 8 } };
const recoveryEnd = p => addDays(p.race.date, RECOVERY(p.race.km).days);

/* ---------- Keep fit: no race, a steady repeating 4-week cycle ----------
   Long run around the size the runner picked (easier every 4th week), one quality
   session, the rest easy. Paces by feel, since there's no goal time. */
const FIT_LONG = [0.85, 0.92, 1, 0.75];
function buildFit(p) {
  return { fit: true, first: monday(p.start || today()), layout: LAYOUT[p.long][p.days], Lf: p.fitKm || 8 };
}
function fitSession(p, s, B) {
  if (s < B.first) return null;
  const w = daysBetween(B.first, monday(s)) / 7, kind = B.layout[dow(s)];
  if (!kind) return null;
  const L = r05(B.Lf * FIT_LONG[w % 4]), E = r05(Math.min(10, Math.max(3, B.Lf * 0.5)));
  if (kind === 'L') return { t: 'L', km: L, title: `Long run: ${L} km`, text: 'Slow and steady, at a pace where you could chat the whole way. Walk breaks are fine.' };
  if (kind === 'E') return { t: 'E', km: E, title: `Easy ${E} km`, text: 'Chatting pace. If it feels hard, slow down. Easy runs are meant to feel easy.' };
  if (w % 4 === 3) return { t: 'E', km: E, title: `Easy ${E} km + 6 strides`, text: 'An easier week. Chatting pace, then 6 × 20 s quick-but-relaxed strides at the end.' };
  if (w % 2 === 0) {
    const mins = [15, 20, 25][w % 4 === 0 ? 0 : 2] || 20;
    return { t: 'Q', km: r05(3 + mins / 6), title: `Tempo run: ${mins} min comfortably hard`, text: `2 km easy, then ${mins} min comfortably hard (you can talk in short bursts), then 1 km easy.` };
  }
  const reps = w % 4 === 1 ? 6 : 5, m = w % 4 === 1 ? 400 : 600;
  return { t: 'Q', km: r05(3 + reps * m / 1000 * 1.6), title: `Intervals: ${reps} × ${m} m`, text: `2 km easy, then ${reps} × ${m} m fast but controlled, with 90 s easy jog between, then 1 km easy.` };
}

function build(p) {
  if (p.mode === 'fit') return buildFit(p);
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
  return { first, W, P, D, G, raceDay, longKm, layout: LAYOUT[p.long][p.days] };
}

/* the session on one day (null = rest) */
function session(p, s, B) {
  B = B || build(p);
  if (p.start && s < p.start) return null;            /* nothing before the plan began */
  if (B.fit) return fitSession(p, s, B);
  if (s > B.raceDay) {
    const n = daysBetween(B.raceDay, s), R = RECOVERY(B.D), km = R.runs[n];
    if (n > R.days || !km) return null;
    return { t: 'E', km, rec: true, title: `Recovery jog: ${km} km`, text: 'Very easy, no watch-watching. If your legs still feel the race, walk it or take another rest day. That\'s fine.' };
  }
  if (s === B.raceDay) return { t: 'R', km: B.D, title: '🏁 Race day: ' + p.race.name, text: `${p.race.label || B.D + ' km'}. Start easy, run your plan${p.goal ? ', and go get ' + dur(p.goal) : ''}! Log your result in the diary afterwards.` };
  if (s > B.raceDay || s < B.first) return null;
  if (daysBetween(s, B.raceDay) === 1) return { t: 'E', km: 3, title: 'Shake-out: 3 km very easy', text: '15 to 20 minutes, super relaxed, plus 4 short strides. Lay out your kit tonight.' };
  const w = daysBetween(B.first, monday(s)) / 7, kind = B.layout[dow(s)];
  if (!kind) return null;
  const L = B.longKm(w), E = r05(Math.min(12, Math.max(3, (L || B.D) * 0.45))), raceWeek = w >= B.W - 1;
  if (raceWeek) {
    if (kind === 'L' || daysBetween(s, B.raceDay) === 2) return null;             // rest 2 days out
    return kind === 'Q'
      ? { t: 'Q', km: 5, title: `Sharpener: 5 km with race-pace bits`, text: `2 km easy, then 4 × 1 min at ${pace(B.G / B.D)}/km (your race pace) with 1 min jog, then easy home.` }
      : { t: 'E', km: Math.min(5, E), title: `Easy ${Math.min(5, E)} km`, text: `Nice and easy at about ${pace(B.P.easy)}/km. Legs fresh for race day.` };
  }
  if (kind === 'L') return { t: 'L', km: L, title: `Long run: ${L} km`, text: `Slow and steady at about ${pace(B.P.long)}/km. Walk breaks are fine. Time on your feet is the point.` };
  if (kind === 'E') return { t: 'E', km: E, title: `Easy ${E} km`, text: `Chatting pace, about ${pace(B.P.easy)}/km. If it feels hard, slow down.` };
  /* quality: tempo on even weeks, intervals on odd weeks */
  if (w % 2 === 0) {
    const mins = Math.round(Math.min(35, 12 + w * 2) * (B.D <= 5 ? 0.7 : 1)), km = r05(3 + mins * 60 / B.P.tempo);
    return { t: 'Q', km, title: `Tempo run: ${mins} min comfortably hard`, text: `2 km easy, then ${mins} min at about ${pace(B.P.tempo)}/km (you can talk in short bursts), then 1 km easy.` };
  }
  const reps = Math.min(8, 4 + Math.floor(w / 2)), m = B.D >= 21.1 ? 800 : 400 + 100 * Math.min(4, Math.floor(w / 3));
  const km = r05(3 + reps * m / 1000 * 1.6);
  return { t: 'Q', km, title: `Intervals: ${reps} × ${m} m`, text: `2 km easy, then ${reps} × ${m} m at about ${pace(B.P.fast)}/km with 90 s easy jog between, then 1 km easy.` };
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
  const x = session(plan, s, B); if (!x || x.t === 'R' || x.rec) return x;
  const f = ease(); if (f === 1 || s < today()) return x;
  const km = r05(x.km * f);
  return { ...x, km, title: x.title.replace(/\d+(\.\d+)? km/, km + ' km'), eased: true };
};

/* ---------- setup link from the race pacer ---------- */
const SETUP = 'trp-tp-setup';
(() => {
  const q = new URLSearchParams(location.search);
  if (!q.get('tp')) return;
  const s = { id: q.get('race') || '', name: q.get('rn') || 'your race', date: q.get('rd') || '', km: parseFloat(q.get('km')) || 0, label: q.get('dl') || '', goal: parseInt(q.get('goal'), 10) || 0 };
  if (/^\d{4}-\d\d-\d\d$/.test(s.date) && s.km > 0) { try { sessionStorage.setItem(SETUP, JSON.stringify(s)); } catch (e) {} }
  history.replaceState(null, '', location.pathname + '#diary');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
})();
const pending = () => { try { return JSON.parse(sessionStorage.getItem(SETUP)); } catch (e) { return null; } };

/* ---------- drawing ---------- */
const box = $('tp');
let fitSetup = false;                      /* showing the Keep fit setup form */
const isFit = () => plan && plan.mode === 'fit';
const ended = () => plan && !isFit() && today() > recoveryEnd(plan);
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
  if (!plan) {
    box.innerHTML = `<div class="tp-row"><span class="tp-ico" aria-hidden="true">🤝</span><div><b>Training partner</b><span>Training for a race? Pick it in the race pacer and tap <b>"Train for this goal"</b>. No race? Start a <b>Keep fit</b> plan.</span></div></div>${startBtns('🏁 Pick a race')}`;
    return;
  }
  const t = today(), B = build(plan);
  if (ended()) {
    box.innerHTML = `<div class="tp-row"><span class="tp-ico" aria-hidden="true">🎉</span><div><b>Plan complete: ${esc(plan.race.name)}</b><span>Race done, recovery done. What's next? Pick your next race, or keep your legs ticking over with a Keep fit plan.</span></div></div>${startBtns('🏁 Next race')}<button type="button" class="tp-link" data-tp="stop">Clear this plan</button>`;
    return;
  }
  const x = sessionFor(t, B), st = done(t) ? 'done' : status(t);
  const startDay = plan.start && plan.start > B.first ? plan.start : B.first;
  const before = t < startDay, after = !isFit() && t > plan.race.date;
  let next = null; for (let i = 1; i <= 14 && !next; i++) { const s = addDays(t, i); const y = sessionFor(s, B); if (y) next = { s, y }; }

  /* header line */
  let head, sub;
  if (isFit()) {
    head = 'Training partner · Keep fit';
    sub = (before ? 'Starts ' + nice(startDay) : 'Week ' + (daysBetween(B.first, monday(t)) / 7 + 1)) + ' · ' + plan.days + ' runs a week';
  } else {
    const toGo = daysBetween(t, plan.race.date), wk = Math.min(B.W, Math.max(1, daysBetween(B.first, monday(t)) / 7 + 1));
    head = 'Training partner · ' + esc(plan.race.name);
    sub = after ? `Recovery · day ${daysBetween(plan.race.date, t)} of ${RECOVERY(B.D).days}`
      : (before ? 'Plan starts ' + nice(startDay) : 'Week ' + wk + ' of ' + B.W) + ' · ' + (toGo === 0 ? 'race day!' : toGo === 1 ? 'race tomorrow' : toGo + ' days to go') + (plan.goal ? ' · goal ' + dur(plan.goal) : '');
  }

  /* the next 7 days, starting today, with dates */
  const lastDay = isFit() ? null : recoveryEnd(plan);
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i)).map(s => {
    const y = sessionFor(s, B);
    const mark = !y ? '' : done(s) ? '✓' : status(s) === 'skip' ? '✗' : '';
    const what = y ? esc(y.title) : lastDay && s > lastDay ? '<i>Plan complete 🎉</i>' : '<i>Rest</i>';
    return `<li class="${s === t ? 'now' : ''}">${shortDay(s)}<span>${what}</span><b>${mark}</b></li>`;
  }).join('');

  /* how the last 7 days went (planned sessions only, since the plan started) */
  let planned = 0, hit = 0;
  for (let i = 1; i <= 7; i++) { const s = addDays(t, -i); if (s < (plan.start || t)) break; if (session(plan, s, B)) { planned++; if (done(s)) hit++; } }
  const recap = planned ? `<p class="tp-small tp-recap">Last 7 days: <b>${hit} of ${planned}</b> sessions done${hit === planned ? ' 🔥' : ''}</p>` : '';

  const recNote = after && x ? '<p class="tp-note">Recovery time. These runs are optional and meant to feel easy.</p>' : '';
  box.innerHTML = `
    <div class="tp-head"><span class="tp-ico" aria-hidden="true">${isFit() ? '💪' : after ? '🛀' : '🤝'}</span><div><b>${head}</b><span>${sub}</span></div></div>
    <div class="tp-today">
      <small>Today · ${nice(t)}</small>
      ${x ? `<h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${recNote}${x.eased ? '<p class="tp-note">You missed a couple of sessions, so I\'ve eased this week back a little. No stress, just keep showing up.</p>' : ''}
        ${st === 'done' ? '<p class="tp-ok">✓ Done. Lekker! See you next session.</p>' : st === 'skip' ? '<p class="tp-ok">No worries. Rest up and go again next time. <button type="button" class="tp-link" data-tp="undo">Undo</button></p>'
          : `<div class="tp-btns"><button type="button" class="btn dark" data-tp="done">✓ I did it</button><button type="button" class="btn" data-tp="skip">Didn't do it</button></div>`}`
      : before ? `<h3>Your plan starts ${nice(startDay)}</h3><p>Until then, keep running easy, 2 to 3 times a week.</p>`
      : `<h3>Rest day 😌</h3><p>${after ? 'Your body is rebuilding after the race. Let it.' : 'Recovery is training too.'}${next ? ' Next: <b>' + esc(next.y.title) + '</b> on ' + nice(next.s) + '.' : ''}</p>`}
    </div>
    <details class="tp-week" open><summary>Next 7 days</summary>${recap}<ul>${week}</ul></details>
    ${after ? `<p class="tp-foot">Already know your next race? <a href="${PACER}">Pick it</a> and your new plan starts after recovery.</p>` : ''}
    ${isFit() ? `<p class="tp-foot">Got a race coming up? <a href="${PACER}">Pick it in the race pacer</a> to switch to a race plan.</p>` : ''}
    <p class="tp-foot" id="tp-push"></p>
    <button type="button" class="tp-link" data-tp="stop">Stop this plan</button>`;
  pushNote();
};

const drawSetup = w => {
  if (w.fit) {
    const opts = [5, 8, 10, 15], near = opts.reduce((b, v) => Math.abs(v - (recentLong || 8)) < Math.abs(b - (recentLong || 8)) ? v : b, 8);
    box.innerHTML = `
      <div class="tp-head"><span class="tp-ico" aria-hidden="true">💪</span><div><b>Start a Keep fit plan</b><span>No race needed. A steady week of runs that keeps you fit and ready for whatever comes next.</span></div></div>
      <form id="tp-form" class="tp-form" novalidate>
        ${recentLong ? `<p class="tp-small">Your longest run in the last 6 weeks: <b>${recentLong} km</b>.</p>` : ''}
        <span class="tp-lab">Long run of about</span>
        <div class="tp-seg" data-k="fitKm">${opts.map(v => `<button type="button" data-v="${v}" aria-pressed="${v === near}">${v} km</button>`).join('')}</div>
        <span class="tp-lab">Runs per week</span>
        <div class="tp-seg" data-k="days">${[3, 4, 5].map(n => `<button type="button" data-v="${n}" aria-pressed="${n === 3}">${n}</button>`).join('')}</div>
        <span class="tp-lab">Long run on</span>
        <div class="tp-seg" data-k="long">${[[5, 'Saturday'], [6, 'Sunday']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === 6}">${l}</button>`).join('')}</div>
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
      ${recentLong ? `<p class="tp-small">Your longest run in the last 6 weeks: <b>${recentLong} km</b>. Your plan builds from there.</p>` : '<p class="tp-small">No recent runs in your diary, so your plan starts gently. Log your runs to keep it on track.</p>'}
      <label class="field">Goal time (optional)<input id="tp-goal" inputmode="numeric" placeholder="e.g. 55:00" value="${w.goal ? dur(w.goal) : ''}"></label>
      <span class="tp-lab">Runs per week</span>
      <div class="tp-seg" data-k="days">${[3, 4, 5].map(n => `<button type="button" data-v="${n}" aria-pressed="${n === 4}">${n}</button>`).join('')}</div>
      <span class="tp-lab">Long run on</span>
      <div class="tp-seg" data-k="long">${[[5, 'Saturday'], [6, 'Sunday']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === 6}">${l}</button>`).join('')}</div>
      <button type="submit" class="btn pk" style="margin-top:14px">Start my plan</button>
      <button type="button" class="tp-link" data-tp="cancel">Not now</button>
    </form>`;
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
  const m = $('h-m'); if (m) { m.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => m.focus({ preventScroll: true }), 400); }
};
box && box.addEventListener('click', async e => {
  const b = e.target.closest('[data-tp],#tp-login,.tp-seg button'); if (!b) return;
  if (b.id === 'tp-login') { window.TRP_ACCOUNT && window.TRP_ACCOUNT.open('in'); return; }
  if (b.closest('.tp-seg')) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  const t = today(), act = b.dataset.tp;
  if (act === 'done') { const x = sessionFor(t); await mark(t, 'done'); if (x) fillDiary(x); }
  else if (act === 'skip') await mark(t, 'skip');
  else if (act === 'undo') await mark(t, null);
  else if (act === 'cancel') { fitSetup = false; try { sessionStorage.removeItem(SETUP); } catch (err) {} draw(); }
  else if (act === 'fit') { fitSetup = true; draw(); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  else if (act === 'nudge') { e.preventDefault(); const c = $('r-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  else if (act === 'stop') {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to stop and delete this plan'; return; }
    plan = null; draw(); syncPush(); await persist();
  }
});
box && box.addEventListener('submit', async e => {
  e.preventDefault();
  const pick = k => +box.querySelector(`.tp-seg[data-k="${k}"] [aria-pressed="true"]`).dataset.v;
  const w = pending();
  if (w) {
    const goal = readT($('tp-goal').value);
    /* still recovering from the last race: the new plan starts the day after recovery */
    const rec = plan && plan.race && today() > plan.race.date && today() <= recoveryEnd(plan) ? addDays(recoveryEnd(plan), 1) : '';
    const start = rec && rec < w.date ? rec : today();
    plan = { race: { id: w.id, name: w.name, date: w.date, km: w.km, label: w.label }, goal: goal > 60 ? goal : 0, base: recentLong || 0, days: pick('days'), long: pick('long'), start, created: today(), log: {} };
    try { sessionStorage.removeItem(SETUP); } catch (err) {}
  } else if (fitSetup) {
    plan = { mode: 'fit', race: null, fitKm: pick('fitKm'), base: recentLong || 0, days: pick('days'), long: pick('long'), start: today(), created: today(), log: {} };
    fitSetup = false;
  } else return;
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
