/* =====================================================================
   THE RUNNERS PLAYGROUND — DAILY NUDGE SENDER (Reminders.gs)
   Apps Script project "Playground Reminders" (script.google.com).

   HOW TO UPDATE (once):
   1. Open the "Playground Reminders" project, select all the code in
      the existing file and replace it with this whole file. Save.
   2. Pick "setup" in the function list at the top and press Run.
      (It replaces the old 15-minute trigger with a new one.)
   3. Optional: pick "testNow" and Run to send the current half-hour's
      nudges straight away.

   Script Properties (Project Settings > Script Properties), unchanged:
     ONESIGNAL_APP_ID   the OneSignal App ID
     ONESIGNAL_API_KEY  the "Reminders" REST API key (never put it in GitHub)

   WHAT IT SENDS, every half hour (SA time), to members whose chosen
   time (tag remind_at) is now:
   - Training partner members with a session today (tag tp_date = today):
     that day's session, e.g. "Today: Easy 6 km 🏃" (tag tp_msg).
   - Everyone else: one of the MESSAGES below, skipping people who
     ticked "skip days I've logged" and already logged a run today.
   Functions: setup (switch on), testNow (send now), stopAll (switch off).
   ===================================================================== */

const SITE = 'https://runnersplayground.com/#diary';
const TZ = 'Africa/Johannesburg';
const MESSAGES = [
  'Did you run today? Log it in your diary 🏃',
  'Quick one: add today\'s run to your Run Diary 📓',
  'Every km counts. Log today\'s run and move your Quest runner 🗺️',
  'Rest day or run day? Either way, your diary is waiting 💛',
  'Pip says hi! 👋 Log your run while it\'s fresh.'
];

function setup() {
  stopAll();
  ScriptApp.newTrigger('sendNudges').timeBased().everyMinutes(15).create();
  Logger.log('Daily nudges switched on (every 15 minutes).');
}

function stopAll() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  Logger.log('All triggers removed.');
}

function testNow() { sendNudges(true); }

/* runs every 15 minutes; each half-hour slot is sent once */
function sendNudges(force) {
  const now = new Date();
  const hh = Utilities.formatDate(now, TZ, 'HH'), mm = +Utilities.formatDate(now, TZ, 'mm');
  const slot = hh + ':' + (mm < 30 ? '00' : '30');
  const day = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  const props = PropertiesService.getScriptProperties();
  const key = day + ' ' + slot;
  if (force !== true && props.getProperty('LAST_SLOT') === key) return;
  props.setProperty('LAST_SLOT', key);

  /* 1. training partner: today's session */
  send_({
    headings: { en: 'Your training partner 🤝' },
    contents: { en: "{{ tp_msg | default: 'Your session for today is ready. Tap to see it.' }}" },
    filters: [tag_('remind_at', '=', slot), tag_('tp_date', '=', day)]
  }, 'training ' + key);

  /* 2. everyone else: the usual nudge
     (tp_date missing or not today) AND (skip_logged not 1, or last_log missing or not today) */
  const notToday = [[tag_('tp_date', 'not_exists')], [tag_('tp_date', '!=', day)]];
  const notSkipped = [[tag_('skip_logged', '!=', '1')], [tag_('skip_logged', 'not_exists')], [tag_('last_log', 'not_exists')], [tag_('last_log', '!=', day)]];
  const filters = [];
  notToday.forEach(function (a) {
    notSkipped.forEach(function (b) {
      if (filters.length) filters.push({ operator: 'OR' });
      [tag_('remind_at', '=', slot)].concat(a, b).forEach(function (f) { filters.push(f); });
    });
  });
  send_({
    headings: { en: 'The Runners Playground' },
    contents: { en: MESSAGES[Math.floor(Math.random() * MESSAGES.length)] },
    filters: filters
  }, 'nudge ' + key);
}

function tag_(key, relation, value) {
  const f = { field: 'tag', key: key, relation: relation };
  if (value !== undefined) f.value = value;
  return f;
}

function send_(msg, label) {
  const props = PropertiesService.getScriptProperties();
  const appId = props.getProperty('ONESIGNAL_APP_ID'), apiKey = props.getProperty('ONESIGNAL_API_KEY');
  if (!appId || !apiKey) { Logger.log('Missing ONESIGNAL_APP_ID or ONESIGNAL_API_KEY in Script Properties.'); return; }
  const body = Object.assign({ app_id: appId, target_channel: 'push', url: SITE }, msg);
  /* new OneSignal keys use "Key …"; older ones use "Basic …" */
  const auth = ['Key ', 'Basic '];
  for (let i = 0; i < auth.length; i++) {
    const res = UrlFetchApp.fetch('https://api.onesignal.com/notifications', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: auth[i] + apiKey }, payload: JSON.stringify(body)
    });
    const code = res.getResponseCode();
    if (code === 401 || code === 403) continue;
    Logger.log(label + ': ' + code + ' ' + res.getContentText().slice(0, 300));
    return;
  }
  Logger.log(label + ': the API key was refused. Check ONESIGNAL_API_KEY.');
}
