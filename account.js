/* =====================================================================
   THE RUNNERS PLAYGROUND — MEMBER LOGIN (Firebase)
   - Email + password accounts (Firebase Authentication)
   - Profile: first name, optional cell number
   - Run Diary saved to the account, so it follows the runner to any device
   Data lives in Firestore:
     users/{uid}            { name, cell, created, updated }
     users/{uid}/runs/{id}  one saved run each
   Only the signed-in runner can read or write their own documents
   (see the security rules in firestore.rules).
   Settings: firebase-config.js. Nothing here runs until that is filled in.
   ===================================================================== */
const CFG = window.TRP_FIREBASE;
const V = '10.12.2';
const SDK = 'https://www.gstatic.com/firebasejs/' + V + '/';
/* the race pacer (pacer.runnersplayground.com) loads this same file; links then point back to the main site */
const HOME = /^pacer\./.test(location.hostname) || window.TRP_ACCT_REMOTE ? 'https://runnersplayground.com/' : '';

if (CFG && CFG.apiKey) start().catch(err => console.warn('Login could not start', err));

async function start() {
  /* SPEED: start downloading Firebase straight away, but draw the button first (don't wait for it) */
  const sdk = Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
  ]);
  let A, F, auth, db, ready = false, wantOpen = null;
  /* SPEED: who was logged in on this phone last time (name only). Shown at once, confirmed by Firebase a moment later */
  const HINT = 'trp-acct-hint';
  let hint = null; try { hint = JSON.parse(localStorage.getItem(HINT)); } catch (e) {}
  const keepHint = () => { try { if (user) localStorage.setItem(HINT, JSON.stringify({ uid: user.uid, name: (profile && profile.name) || user.displayName || '' })); else localStorage.removeItem(HINT); } catch (e) {} };
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
.acct-btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px 6px 8px;border:3px solid var(--ink);border-radius:999px;background:#fff;font:800 15px 'Nunito',sans-serif;color:var(--ink);cursor:pointer;white-space:nowrap}
.acct-btn i{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--tq);border:2px solid var(--ink);font:700 14px/1 'Fredoka',sans-serif;font-style:normal}
.acct-btn.in i{background:var(--ye)}
@media(max-width:560px){.acct-btn{padding:4px}.acct-btn span{display:none}header .nav{gap:8px}header .gopro{white-space:nowrap;min-height:44px;padding:8px 14px;font-size:15px}}
.acct{position:fixed;inset:0;z-index:90;background:rgba(15,34,54,.55);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:640px){.acct{align-items:center;padding:16px}}
.acct-box{background:#fff;border:3px solid var(--ink);border-radius:26px 26px 0 0;width:min(480px,100%);max-height:92vh;overflow:auto;padding:22px 20px 26px;box-shadow:0 -4px 0 var(--ye)}
@media(min-width:640px){.acct-box{border-radius:26px;box-shadow:7px 7px 0 var(--ye)}}
.acct-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}
.acct-top h2{font-size:28px}
.acct-x{width:44px;height:44px;border:2px solid var(--ink);border-radius:50%;background:#fff;font-weight:900;font-size:18px;cursor:pointer}
.acct-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border:3px solid var(--ink);border-radius:16px;margin-bottom:14px}
.acct-seg button{min-height:42px;border:0;border-radius:12px;background:none;font:800 15px 'Nunito',sans-serif;cursor:pointer;color:var(--ink)}
.acct-seg button[aria-pressed=true]{background:var(--ink);color:#fff}
.acct label{display:block;font-weight:800;font-size:14px;margin:12px 0 6px}
.acct input{width:100%;min-height:48px;padding:10px 14px;border:3px solid var(--ink);border-radius:14px;font:700 16px 'Nunito',sans-serif;background:#fff;color:var(--ink)}
.acct .acct-go{width:100%;margin-top:18px}
.acct .acct-link{border:0;background:none;padding:8px 0;font:800 14px 'Nunito',sans-serif;color:var(--ink);text-decoration:underline;text-decoration-color:var(--pk);text-decoration-thickness:3px;cursor:pointer}
.acct .acct-msg{min-height:1.4em;margin:12px 0 0;font-weight:800;font-size:15px}
.acct .acct-msg.err{color:var(--pk-d)}
.acct .acct-note{margin:10px 0 0;font-size:14px;color:var(--slate)}
.acct .acct-card{border:2px solid var(--ink);border-radius:16px;padding:12px 14px;background:var(--tq-l);font-weight:700;font-size:15px}
.acct .acct-card.ye{background:var(--ye-l)}
.acct .acct-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.acct .acct-row .btn{flex:1 1 140px;min-height:46px;padding:8px 16px;font-size:16px}
.acct .acct-g{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:50px;border:3px solid var(--ink);border-radius:999px;background:#fff;font:800 16px 'Nunito',sans-serif;color:var(--ink);cursor:pointer;box-shadow:4px 4px 0 var(--tq)}
.acct .acct-or{display:flex;align-items:center;gap:10px;margin:16px 0 0;font-weight:800;font-size:13px;color:var(--slate)}
.acct .acct-or::before,.acct .acct-or::after{content:"";flex:1;border-top:2px solid #CFE3F2}
.acct .acct-danger{margin-top:22px;padding-top:14px;border-top:2px dashed #CFE3F2}`;
  document.head.appendChild(css);
  document.querySelectorAll('[data-acct]').forEach(el => { el.hidden = false; });

  /* ---------- header button ---------- */
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'acct-btn'; btn.id = 'acct-btn';
  const PERSON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
  btn.innerHTML = '<i aria-hidden="true">' + PERSON + '</i><span>Log in</span>';
  const sup = document.querySelector('header .gopro'), pacerNav = document.querySelector('.trp-nav .in');
  if (sup) sup.before(btn); else if (pacerNav) pacerNav.append(btn); else document.querySelector('header .nav').append(btn);

  /* ---------- dialog ---------- */
  const box = document.createElement('div');
  box.className = 'acct'; box.id = 'acct'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'acct-h');
  document.body.appendChild(box);
  let tab = 'in', user = null, profile = null, creating = false;

  const open = t => { if (!ready) { wantOpen = t || ''; return; } if (t) tab = t; draw(); box.hidden = false; const f = box.querySelector('input,button.btn'); if (f) f.focus(); };
  const close = () => { box.hidden = true; btn.focus(); };
  btn.addEventListener('click', () => open());
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('.acct-x')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) close(); });
  window.TRP_ACCOUNT = { open: t => open(t), get user() { return user; } };

  const say = (m, err) => { const el = box.querySelector('.acct-msg'); if (el) { el.textContent = m; el.className = 'acct-msg' + (err ? ' err' : ''); } };
  const nice = e => ({
    'auth/invalid-email': 'That email address doesn\'t look right.',
    'auth/missing-password': 'Please type your password.',
    'auth/invalid-credential': 'Wrong email or password. Try again, or tap "Forgot password?".',
    'auth/wrong-password': 'Wrong email or password. Try again, or tap "Forgot password?".',
    'auth/user-not-found': 'Wrong email or password. Try again, or tap "Forgot password?".',
    'auth/email-already-in-use': 'There is already an account with this email. Tap "Log in" instead.',
    'auth/weak-password': 'Please use a password of at least 8 characters.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/requires-recent-login': 'For safety, please type your password again.'
  }[e && e.code] || 'Something went wrong. Please try again.');

  const draw = () => {
    if (user) { drawIn(); return; }
    const reset = tab === 'reset';
    box.innerHTML = `<div class="acct-box">
  <div class="acct-top"><h2 id="acct-h">${reset ? 'Reset password' : tab === 'up' ? 'Join the Playground' : 'Welcome back'}</h2><button type="button" class="acct-x" aria-label="Close">✕</button></div>
  ${reset ? '' : `<div class="acct-seg" role="group" aria-label="Log in or create an account"><button type="button" data-t="in" aria-pressed="${tab === 'in'}">Log in</button><button type="button" data-t="up" aria-pressed="${tab === 'up'}">Create account</button></div>`}
  ${reset ? '' : `<button type="button" class="acct-g" id="a-google"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button><p class="acct-or">or with email</p>`}
  <form id="acct-form" novalidate>
   ${tab === 'up' ? '<label for="a-name">First name or nickname</label><input id="a-name" maxlength="40" autocomplete="given-name" required>' : ''}
   <label for="a-mail">Email</label><input id="a-mail" type="email" inputmode="email" autocomplete="email" required>
   ${reset ? '' : `<label for="a-pass">Password${tab === 'up' ? ' (at least 8 characters)' : ''}</label><input id="a-pass" type="password" autocomplete="${tab === 'up' ? 'new-password' : 'current-password'}" minlength="${tab === 'up' ? 8 : 1}" required>`}
   <button type="submit" class="btn dark acct-go">${reset ? 'Send me a reset link' : tab === 'up' ? 'Create my account' : 'Log in'}</button>
  </form>
  ${tab === 'in' ? '<button type="button" class="acct-link" data-t="reset">Forgot password?</button>' : ''}
  ${reset ? '<button type="button" class="acct-link" data-t="in">Back to log in</button>' : ''}
  <p class="acct-msg" aria-live="polite"></p>
  ${tab === 'up' ? '<p class="acct-note">Your account keeps your Run Diary safe and the same on every phone and computer. <a href="' + HOME + 'privacy.html">Privacy policy</a></p>' : ''}
 </div>`;
    box.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; draw(); const f = box.querySelector('input'); if (f) f.focus(); }));
    $('acct-form').addEventListener('submit', submit);
    if ($('a-google')) $('a-google').addEventListener('click', google);
  };

  /* Sign in with Google: one tap, no new password. First time = new account + profile */
  const google = async () => {
    const g = $('a-google'); g.disabled = true; say('');
    creating = true;
    try {
      const res = await A.signInWithPopup(auth, new A.GoogleAuthProvider());
      const ref = F.doc(db, 'users', res.user.uid);
      let fresh = false;
      try {
        const snap = await F.getDoc(ref);
        if (snap.exists()) profile = snap.data();
        else {
          const name = String(res.user.displayName || '').trim().split(/\s+/)[0].slice(0, 40) || 'Runner';
          await F.setDoc(ref, { name, cell: '', created: F.serverTimestamp(), updated: F.serverTimestamp() });
          profile = { name, cell: '' }; fresh = true;
        }
      } catch (err) { profile = { name: res.user.displayName || '', cell: '' }; }
      creating = false;
      await signedIn(res.user, fresh);
      if (!fresh) close();
    } catch (err) {
      creating = false;
      if (!/popup-closed|cancelled-popup/.test(err && err.code)) say(err && err.code === 'auth/popup-blocked' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : err && err.code === 'auth/account-exists-with-different-credential' ? 'This email already has an account. Log in with your email and password.' : nice(err), true);
    } finally { if (g.isConnected) g.disabled = false; }
  };
  const isGoogle = () => user && user.providerData.some(p => p.providerId === 'google.com') && !user.providerData.some(p => p.providerId === 'password');

  const submit = async e => {
    e.preventDefault();
    const mail = $('a-mail').value.trim(), pass = $('a-pass') ? $('a-pass').value : '', name = $('a-name') ? $('a-name').value.trim() : '';
    const go = box.querySelector('.acct-go'); const label = go.textContent;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { say('Please check your email address.', true); return; }
    if (tab === 'up' && name.length < 2) { say('Please add your first name or a nickname.', true); return; }
    if (tab === 'up' && pass.length < 8) { say('Please use a password of at least 8 characters.', true); return; }
    go.disabled = true; go.textContent = 'One moment…'; say('');
    try {
      if (tab === 'reset') {
        await A.sendPasswordResetEmail(auth, mail);
        say('If there is an account for ' + mail + ', a reset link is on its way. Check your spam folder too.');
      } else if (tab === 'up') {
        creating = true; /* the login listener waits until the profile is saved */
        const cred = await A.createUserWithEmailAndPassword(auth, mail, pass);
        try {
          await A.updateProfile(cred.user, { displayName: name });
          await F.setDoc(F.doc(db, 'users', cred.user.uid), { name, cell: '', created: F.serverTimestamp(), updated: F.serverTimestamp() });
        } catch (err) { console.warn('Profile not saved yet', err); }
        profile = { name, cell: '' }; creating = false;
        A.sendEmailVerification(cred.user).catch(() => {});
        await signedIn(cred.user, true);
      } else {
        await A.signInWithEmailAndPassword(auth, mail, pass);
        close();
      }
    } catch (err) { creating = false; say(nice(err), true); }
    finally { if (go.isConnected) { go.disabled = false; go.textContent = label; } }
  };

  const drawIn = (msg) => {
    const p = profile || {};
    box.innerHTML = `<div class="acct-box">
  <div class="acct-top"><h2 id="acct-h">Hi, ${esc(p.name || user.displayName || 'runner')}!</h2><button type="button" class="acct-x" aria-label="Close">✕</button></div>
  <div class="acct-card">${esc(user.email)}<br>${user.emailVerified ? '✅ Email confirmed' : '📬 Please confirm your email: we sent you a link. <button type="button" class="acct-link" id="a-resend">Send it again</button>'}</div>
  <form id="acct-prof">
   <label for="a-name">First name or nickname</label><input id="a-name" maxlength="40" autocomplete="given-name" value="${esc(p.name || '')}">
   <label for="a-cell">Cell number (optional)</label><input id="a-cell" type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="e.g. 082 123 4567" value="${esc(p.cell || '')}">
   <p class="acct-note">Only you can see your cell number. We'll only use it if you ask us to (for example, race-day reminders later).</p>
   <button type="submit" class="btn dark acct-go">Save my details</button>
  </form>
  <p class="acct-msg" aria-live="polite">${esc(msg || '')}</p>
  <div class="acct-row"><a class="btn" href="${HOME}#diary" id="a-diary">📓 My Run Diary</a><button type="button" class="btn" id="a-out">Log out</button></div>
  <div class="acct-danger">
   <button type="button" class="acct-link" id="a-del-show">Delete my account</button>
   <div id="a-del" hidden>
    <p class="acct-note" style="font-weight:700;color:var(--ink)">This deletes your account, your details and every run in your diary. It can't be undone.</p>
    ${isGoogle() ? '<p class="acct-note">Google will ask you to confirm it\'s you.</p>' : '<label for="a-del-pass">Type your password to confirm</label><input id="a-del-pass" type="password" autocomplete="current-password">'}
    <button type="button" class="btn acct-go" id="a-del-go" style="background:var(--pk)">Delete everything</button>
   </div>
  </div>
 </div>`;
    if ($('a-resend')) $('a-resend').addEventListener('click', async () => { try { await A.sendEmailVerification(user); say('Sent! Check your inbox (and spam folder).'); } catch (err) { say(nice(err), true); } });
    $('acct-prof').addEventListener('submit', saveProfile);
    $('a-out').addEventListener('click', async () => { await A.signOut(auth); close(); });
    $('a-diary').addEventListener('click', () => close());
    $('a-del-show').addEventListener('click', () => { $('a-del').hidden = false; ($('a-del-pass') || $('a-del-go')).focus(); });
    $('a-del-go').addEventListener('click', deleteAll);
  };

  const saveProfile = async e => {
    e.preventDefault();
    const name = $('a-name').value.trim().replace(/\s+/g, ' '), cell = $('a-cell').value.trim();
    if (name.length < 2) { say('Please add your first name or a nickname.', true); return; }
    if (cell && !/^\+?[\d\s()-]{9,16}$/.test(cell)) { say('That cell number doesn\'t look right.', true); return; }
    try {
      await F.setDoc(F.doc(db, 'users', user.uid), { name, cell, updated: F.serverTimestamp() }, { merge: true });
      if (user.displayName !== name) await A.updateProfile(user, { displayName: name });
      profile = { ...(profile || {}), name, cell }; delete profile.guess; keepHint();
      paintButton(); greet(); if (window.TRP_DIARY) window.TRP_DIARY.rename(name);
      drawIn('Saved!');
    } catch (err) { say(nice(err), true); }
  };

  const deleteAll = async () => {
    const pass = $('a-del-pass') ? $('a-del-pass').value : '';
    if (!isGoogle() && !pass) { say('Type your password to confirm.', true); return; }
    $('a-del-go').disabled = true; say('Deleting…');
    try {
      if (isGoogle()) await A.reauthenticateWithPopup(user, new A.GoogleAuthProvider());
      else await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(user.email, pass));
      const snap = await F.getDocs(F.collection(db, 'users', user.uid, 'runs')), snap2 = await F.getDocs(F.collection(db, 'users', user.uid, 'entries'));
      let batch = F.writeBatch(db), n = 0;
      for (const d of snap.docs.concat(snap2.docs)) { batch.delete(d.ref); if (++n % 400 === 0) { await batch.commit(); batch = F.writeBatch(db); } }
      batch.delete(F.doc(db, 'users', user.uid, 'plan', 'current')); /* training partner plan */
      batch.delete(F.doc(db, 'users', user.uid));
      await batch.commit();
      try { localStorage.removeItem('trp-plan-' + user.uid); } catch (e) {}
      await A.deleteUser(user);
      close(); toast('Your account and diary have been deleted.');
    } catch (err) { say(nice(err), true); if ($('a-del-go')) $('a-del-go').disabled = false; }
  };

  const toast = m => {
    const t = document.createElement('div'); t.textContent = m; t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:95;background:#0F2236;color:#fff;padding:12px 18px;border-radius:14px;border:2px solid #FFD23F;font-weight:800;max-width:90vw';
    document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
  };

  const paintButton = () => {
    const early = !user && !ready && hint && hint.name; /* page just opened: show last login until Firebase confirms */
    const on = !!user || !!early;
    const n = user ? (profile && profile.name) || user.displayName || user.email : early ? hint.name : '';
    btn.classList.toggle('in', on);
    if (on) btn.querySelector('i').textContent = (n.trim()[0] || '★').toUpperCase(); else btn.querySelector('i').innerHTML = PERSON;
    btn.querySelector('span').textContent = on ? n.split(' ')[0] : 'Log in';
    btn.setAttribute('aria-label', on ? 'My account (' + n + ')' : 'Log in or create an account');
  };
  const greet = () => {
    const h = $('hello'); if (!h) return;
    const n = user ? (profile && profile.name) || user.displayName : (!ready && hint && hint.name); if (!n) return;
    h.textContent = h.textContent.replace(/,\s.*!$/, ', ' + n.split(' ')[0] + '!');
  };

  /* ---------- Run Diary in the account ---------- */
  const runsCol = () => F.collection(db, 'users', user.uid, 'runs');
  const clean = r => JSON.parse(JSON.stringify(r)); /* Firestore won't take undefined values */
  const diaryApi = {
    add: async r => { runsP = null; await F.setDoc(F.doc(runsCol(), String(r.id)), clean(r)); },
    remove: async id => { runsP = null; await F.deleteDoc(F.doc(runsCol(), String(id))); },
    addMany: async list => {
      runsP = null;
      let batch = F.writeBatch(db), n = 0;
      for (const r of list) { batch.set(F.doc(runsCol(), String(r.id)), clean(r)); if (++n % 400 === 0) { await batch.commit(); batch = F.writeBatch(db); } }
      await batch.commit();
    }
  };
  /* SPEED: runs are kept on the phone too, so the diary shows at once; the internet copy follows */
  let runsP = null;
  const getRuns = () => runsP || (runsP = F.getDocs(runsCol()).then(s => s.docs.map(d => d.data())).catch(err => { runsP = null; throw err; }));
  const loadDiary = async () => {
    if (!window.TRP_DIARY) return;
    const show = runs => window.TRP_DIARY.on({ ...diaryApi, name: (profile && profile.name) || user.displayName || 'runner', runs });
    try { const c = await F.getDocsFromCache(runsCol()); if (!c.empty) show(c.docs.map(d => d.data())); } catch (e) { /* nothing on the phone yet */ }
    try { show(await getRuns()); } catch (err) { console.warn('Could not load the diary', err); }
  };

  /* for other pages (race pacer): the member's diary runs and leaderboard entries */
  const entriesCol = () => F.collection(db, 'users', user.uid, 'entries');
  Object.defineProperty(window.TRP_ACCOUNT, 'profile', { get: () => profile });
  Object.assign(window.TRP_ACCOUNT, {
    runs: async () => user ? getRuns() : [],
    entries: async () => user ? (await F.getDocs(entriesCol())).docs.map(d => d.data()) : [],
    saveEntry: async e => { if (user) await F.setDoc(F.doc(entriesCol(), String(e.id)), { id: String(e.id), key: String(e.key), race: String(e.race || ''), added: F.serverTimestamp() }); },
    removeEntry: async id => { if (user) await F.deleteDoc(F.doc(entriesCol(), String(id))); },
    /* training partner plan (training.js) */
    plan: async () => { if (!user) return null; const d = await F.getDoc(F.doc(db, 'users', user.uid, 'plan', 'current')); return d.exists() ? d.data() : null; },
    savePlan: async p => { if (user) await F.setDoc(F.doc(db, 'users', user.uid, 'plan', 'current'), clean(p)); },
    dropPlan: async () => { if (user) await F.deleteDoc(F.doc(db, 'users', user.uid, 'plan', 'current')); },
    /* saved races ("My races" in the Run Diary): users/{uid}/saved/{raceId}, saved from the race pacer */
    saved: async () => { if (!user) return []; const c = F.collection(db, 'users', user.uid, 'saved'); return (await F.getDocs(c)).docs.map(d => d.data()); },
    saveRace: async r => { if (!user) return; await F.setDoc(F.doc(db, 'users', user.uid, 'saved', String(r.id)), clean({ ...r, id: String(r.id), added: Date.now() })); window.dispatchEvent(new Event('trp-saved')); },
    unsaveRace: async id => { if (!user) return; await F.deleteDoc(F.doc(db, 'users', user.uid, 'saved', String(id))); window.dispatchEvent(new Event('trp-saved')); }
  });
  const tell = () => window.dispatchEvent(new CustomEvent('trp-auth', { detail: { user, profile } }));

  /* SPEED: show "logged in" as soon as Firebase knows who you are; profile and diary load side by side after */
  const signedIn = async (u, fresh) => {
    user = u; runsP = null;
    if (!profile && hint && hint.uid === u.uid && hint.name) profile = { name: hint.name, cell: '', guess: true };
    paintButton(); greet(); tell();
    const prof = (async () => {
      if (profile && !profile.guess) return;
      try {
        const ref = F.doc(db, 'users', u.uid);
        let s = null; try { s = await F.getDocFromCache(ref); } catch (e) {}
        if (!s || !s.exists()) s = await F.getDoc(ref);
        else F.getDoc(ref).then(x => { if (x.exists() && user === u) { profile = x.data(); paintButton(); greet(); keepHint(); } }).catch(() => {});
        profile = s.exists() ? s.data() : { name: u.displayName || '', cell: '' };
      } catch (err) { if (!profile) profile = { name: u.displayName || '', cell: '' }; }
      if (user === u) { paintButton(); greet(); keepHint(); if (window.TRP_DIARY && profile.name) window.TRP_DIARY.rename(profile.name); }
    })();
    keepHint();
    await Promise.all([prof, loadDiary()]);
    if (fresh) { drawIn('Welcome to the Playground! Check your inbox to confirm your email.'); }
    else if (!box.hidden) drawIn();
  };

  paintButton(); greet(); /* instant: last login on this phone, before Firebase has even arrived */

  /* ---------- Firebase arrives ---------- */
  const [{ initializeApp }, AA, FF] = await sdk;
  A = AA; F = FF;
  const app = initializeApp(CFG);
  auth = A.getAuth(app); auth.languageCode = 'en';
  /* keep a copy of profile + runs on the phone (falls back to normal if the browser can't, e.g. private mode) */
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch (e) { db = F.getFirestore(app); }

  A.onAuthStateChanged(auth, u => {
    const first = !ready; ready = true;
    if (u) { if (!creating && (!user || user.uid !== u.uid)) { profile = null; signedIn(u); } }
    else { user = null; profile = null; tab = 'in'; keepHint(); paintButton(); if (window.TRP_DIARY) window.TRP_DIARY.off(); if (!box.hidden) draw(); tell(); }
    if (first && wantOpen !== null) { const t = wantOpen; wantOpen = null; open(t || undefined); }
  });
}
