/* =====================================================================
   THE RUNNERS PLAYGROUND: GUIDED RUN (audio coach)
   Turns today's training-partner session into ONE audio track, with
   every cue at the right moment, so it keeps playing with the phone
   locked (phones pause a website's code when locked, but keep playing audio).
   - Tones: rising beeps = speed up, falling = ease off, ding-dong = halfway
     (turn around), 3 pips = change coming, happy tune = done.
   - Voice (optional): if audio/voice/manifest.json lists clips, the clip for
     each cue plays right after its tone. See audio/voice/README.txt.
   - The track is built on the phone (8 kHz, 8-bit WAV, ~29 MB per hour),
     nothing is uploaded. Distance steps are timed from the runner's pace.
   - Opened from training.js: window.TRP_GUIDE.open(session, anchorEl)
   ===================================================================== */
(() => {
const RATE = 8000, LEAD = 12, MAX_MIN = 150;
const VOICE_DIR = 'audio/voice/';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mmss = t => { t = Math.max(0, Math.round(t)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };

/* ---------- which cue a step gets ---------- */
const FAST = /race pace|tempo|fast|stride|pick-up/i;
const keyFor = what => {
  const w = what.toLowerCase();
  if (/warm/.test(w)) return 'warmup';
  if (/cool/.test(w)) return 'cooldown';
  if (/race pace/.test(w)) return 'racepace';
  if (/tempo/.test(w)) return 'tempo';
  if (/stride/.test(w)) return 'strides';
  if (/fast/.test(w)) return 'fast';
  if (/jog/.test(w) && /recovery/.test(w)) return 'recovery';
  if (/shake/.test(w)) return 'shakeout';
  if (/jog/.test(w)) return 'jog';
  if (/long/.test(w)) return 'longrun';
  return 'easy';
};

/* ---------- the timeline: [{ at, len, what, show, fast, key }] ---------- */
function timeline(steps) {
  const out = []; let at = LEAD;
  const push = (what, show, len, fast, key) => { out.push({ at, len, what, show, fast, key }); at += len; };
  steps.forEach(st => {
    const len = st.sec || st.km * st.est;
    const sm = /(\d+)\s*×\s*(\d+)\s*s strides/i.exec(st.what);
    if (sm) {                                      /* strides: 20 s quick, 40 s easy, repeated */
      const n = +sm[1], on = +sm[2];
      for (let i = 1; i <= n; i++) { push('Stride ' + i + ' of ' + n, 'Quick but relaxed', on, true, 'strides'); if (i < n) push('Easy', 'Walk or jog back', 40, false, 'jog'); }
      return;
    }
    push(st.what, st.show, len, FAST.test(st.what), keyFor(st.what));
  });
  /* halfway (by distance, like the table) */
  const dist = steps.reduce((a, st) => a + (st.km || st.sec / st.est), 0), half = dist / 2;
  let cum = 0, halfAt = null, t = LEAD;
  for (const st of steps) {
    const d = st.km || st.sec / st.est, len = st.sec || st.km * st.est;
    if (halfAt == null && cum + d >= half) halfAt = t + len * ((half - cum) / d);
    cum += d; t += len;
  }
  /* keep the halfway cue clear of a change cue */
  if (halfAt != null) out.forEach(s => { if (Math.abs(s.at - halfAt) < 8) halfAt = s.at + 8; });
  return { steps: out, end: at, halfAt, km: dist };
}

/* ---------- sounds ---------- */
function tone(buf, t, f, dur, vol) {
  const i0 = Math.round(t * RATE), n = Math.round(dur * RATE), fade = Math.min(n / 3, RATE * 0.02);
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    const env = Math.min(1, i / fade, (n - i) / fade);
    buf[i0 + i] += Math.sin(2 * Math.PI * f * i / RATE) * env * (vol || 0.55);
  }
}
const SOUND = {
  go:      (b, t) => { tone(b, t, 880, 0.7); return 0.8; },
  faster:  (b, t) => { [660, 880, 1175].forEach((f, i) => tone(b, t + i * 0.18, f, 0.15)); return 0.7; },
  slower:  (b, t) => { tone(b, t, 880, 0.35); tone(b, t + 0.4, 523, 0.5); return 1.0; },
  halfway: (b, t) => { [988, 784, 988, 784].forEach((f, i) => tone(b, t + i * 0.45, f, 0.42)); return 1.9; },
  ready:   (b, t) => { [0, 1, 2].forEach(i => tone(b, t + i, 1320, 0.07, 0.35)); return 0; },
  done:    (b, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(b, t + i * 0.16, f, i === 3 ? 0.8 : 0.15)); return 1.4; }
};

/* ---------- optional voice clips ---------- */
let voiceList = null;
async function loadVoices(keys) {
  if (voiceList === null) {
    try { const r = await fetch(VOICE_DIR + 'manifest.json', { cache: 'no-cache' }); voiceList = r.ok ? await r.json() : {}; } catch (e) { voiceList = {}; }
  }
  const got = {};
  await Promise.all([...new Set(keys)].filter(k => voiceList[k]).map(async k => {
    try {
      const data = await (await fetch(VOICE_DIR + voiceList[k])).arrayBuffer();
      const ctx = new OfflineAudioContext(1, RATE, RATE);          /* decodes straight to 8 kHz */
      const ab = await ctx.decodeAudioData(data);
      got[k] = ab.getChannelData(0);
    } catch (e) { /* missing or broken clip: tones only for this cue */ }
  }));
  return got;
}
const addClip = (buf, t, clip) => { if (!clip) return 0; const i0 = Math.round(t * RATE); for (let i = 0; i < clip.length && i0 + i < buf.length; i++) buf[i0 + i] += clip[i] * 0.9; return clip.length / RATE; };

/* ---------- build the track ---------- */
async function build(session) {
  const T = timeline(session.steps);
  const keys = ['start', 'halfway', 'done', ...T.steps.map(s => s.key)];
  const V = await loadVoices(keys);
  const total = T.end + 6;
  const buf = new Float32Array(Math.ceil(total * RATE));
  /* lead-in: 3 pips, then go */
  addClip(buf, 1, V.start);
  SOUND.ready(buf, LEAD - 3);
  T.steps.forEach((s, i) => {
    if (i > 0) SOUND.ready(buf, s.at - 3);
    const prev = T.steps[i - 1];
    const len = i === 0 ? SOUND.go(buf, s.at) : s.fast && !(prev && prev.fast) ? SOUND.faster(buf, s.at) : !s.fast && prev && prev.fast ? SOUND.slower(buf, s.at) : SOUND.go(buf, s.at);
    addClip(buf, s.at + len + 0.1, V[s.key]);
  });
  if (T.halfAt != null) { const l = SOUND.halfway(buf, T.halfAt); addClip(buf, T.halfAt + l + 0.1, V.halfway); }
  const l = SOUND.done(buf, T.end); addClip(buf, T.end + l + 0.1, V.done);
  /* 8-bit WAV */
  const n = buf.length, wav = new Uint8Array(44 + n), dv = new DataView(wav.buffer);
  const str = (o, s) => [...s].forEach((c, i) => wav[o + i] = c.charCodeAt(0));
  str(0, 'RIFF'); dv.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, RATE, true); dv.setUint32(28, RATE, true);
  dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); str(36, 'data'); dv.setUint32(40, n, true);
  for (let i = 0; i < n; i++) wav[44 + i] = Math.max(0, Math.min(255, Math.round(128 + 127 * Math.max(-1, Math.min(1, buf[i])))));
  return { url: URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })), T, voice: Object.keys(V).length > 0 };
}

/* ---------- player (kept outside the training card, so redrawing it never stops the run) ---------- */
let audio = null, track = null, panel = null, tick = null;
const stepAt = t => { if (!track) return null; let cur = null; track.T.steps.forEach(s => { if (t >= s.at) cur = s; }); return cur; };
const stop = () => {
  if (audio) { audio.pause(); audio.src = ''; }
  if (track) URL.revokeObjectURL(track.url);
  clearInterval(tick); audio = track = null;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  if (panel) panel.remove(); panel = null;
};
const paint = () => {
  if (!panel || !audio) return;
  const t = audio.currentTime, s = stepAt(t), nxt = track.T.steps.find(x => x.at > t);
  const head = t < LEAD ? 'Get ready… phone in your pocket' : t >= track.T.end ? '🎉 Done. Lekker run!' : s ? esc(s.what) : '';
  panel.querySelector('.gd-now').innerHTML = `<b>${head}</b>${s && t >= LEAD && t < track.T.end ? '<span>' + esc(s.show) + '</span>' : ''}`;
  panel.querySelector('.gd-next').textContent = nxt && t < track.T.end ? 'Next in ' + mmss(nxt.at - t) + ': ' + nxt.what : '';
  panel.querySelector('.gd-time').textContent = mmss(Math.max(0, t - LEAD)) + ' / ' + mmss(track.T.end - LEAD);
  panel.querySelector('.gd-bar i').style.width = Math.min(100, t / track.T.end * 100) + '%';
  panel.querySelector('[data-g="play"]').textContent = audio.paused ? (t > 0.5 ? '▶️ Carry on' : '▶️ Start my run') : '⏸ Pause';
};

async function open(session, anchor) {
  if (!session || !session.steps || !session.steps.length) return;
  stop();
  const T = timeline(session.steps);
  panel = document.createElement('div'); panel.className = 'gd';
  anchor.after(panel);
  panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if ((T.end - LEAD) / 60 > MAX_MIN) {
    panel.innerHTML = `<p><b>This run is too long for a guided track</b> (over ${MAX_MIN / 60 | 0}½ hours). Use your watch, and turn around at halfway.</p><button type="button" class="tp-link" data-g="close">Close</button>`;
  } else {
    panel.innerHTML = `<p class="gd-wait">🎧 Getting your guided run ready…</p>`;
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    if (b.dataset.g === 'close') return stop();
    if (b.dataset.g === 'play' && audio) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); }
    if (b.dataset.g === 'restart' && audio) { audio.currentTime = 0; audio.play().catch(() => {}); }
  });
  if ((T.end - LEAD) / 60 > MAX_MIN) return;
  try { track = await build(session); }
  catch (e) { panel.innerHTML = `<p>Sorry, this phone couldn't build the guided run. <button type="button" class="tp-link" data-g="close">Close</button></p>`; return; }
  if (!panel) { URL.revokeObjectURL(track.url); track = null; return; }
  audio = new Audio(track.url); audio.preload = 'auto';
  panel.innerHTML = `
    <div class="gd-head"><span aria-hidden="true">🎧</span><b>Guided run · ${esc(session.title)}</b></div>
    <div class="gd-now"></div>
    <div class="gd-bar"><i></i></div>
    <div class="gd-row"><span class="gd-time"></span><span class="gd-next"></span></div>
    <div class="tp-btns"><button type="button" class="btn dark" data-g="play">▶️ Start my run</button><button type="button" class="btn" data-g="close">✕ End</button></div>
    <p class="gd-tip">Volume up, tap Start, lock your phone and pop it in your pocket. Pause from the lock screen.
      <b>Rising beeps</b> = speed up · <b>falling</b> = ease off · <b>ding-dong</b> = halfway, turn around · <b>3 pips</b> = change coming · <b>happy tune</b> = done.
      Times for the km parts are worked out from your easy pace (total about ${Math.round(T.km * 10) / 10} km).</p>`;
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: session.title, artist: 'The Runners Playground', album: 'Guided run', artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.setActionHandler('play', () => audio && audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio && audio.pause());
  }
  ['play', 'pause', 'timeupdate', 'ended'].forEach(ev => audio.addEventListener(ev, paint));
  tick = setInterval(paint, 1000);
  paint();
}
window.TRP_GUIDE = { open, stop };
})();
