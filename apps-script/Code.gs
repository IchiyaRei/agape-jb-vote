/**
 * Agape CG JB Retreat – vote collector (Google Apps Script, bound to the Google Sheet)
 *
 * Tabs (created automatically):
 *   Votes    – one row per participant
 *   Removed  – votes taken out by the organiser (kept, can be restored)
 *   Results  – summary, rebuilt after every vote / remove / restore
 * If an older Votes or Removed tab with different columns exists, it is renamed
 * to "... (old <date>)" and a fresh tab is started. Nothing is deleted.
 *
 * Script properties (Project Settings > Script properties):
 *   VOTE_SECRET  – required, must match Vercel's VOTE_SECRET
 *   ALLOW_EDIT   – "true" lets someone resubmit with the same name to update their vote (default false)
 *   VOTING_OPEN  – "false" closes voting (default open)
 */

var SHEET_VOTES = 'Votes';
var SHEET_RESULTS = 'Results';
var SHEET_REMOVED = 'Removed';
var LUNCH_POINTS = [3, 2, 1];

// Keep ids identical to shared/options.js
var ACTIVITY_VOTES = [
  { key: 'morning', number: 1, title: 'Morning activity (10:00–11:45 AM)', minGroup: 3,
    options: { 'blue-ice': 'Blue Ice Skating', 'chroma-vr': 'Chroma VR' } },
  { key: 'midday', number: 2, title: 'Archery or arcade (1:30–2:15 PM)', minGroup: 0,
    options: { 'stars-archery': 'Stars Archery', 'aurora-games': 'Aurora Games Arcade' } },
  { key: 'late', number: 3, title: 'Late afternoon (3:20–4:50 PM)', minGroup: 0,
    options: { 'bangkok-thai': 'Bangkok Thai Massage', 'singcube-ktv': 'Singcube KTV', 'shopping': 'Independent Shopping' } }
];
var LUNCH = {
  'rusim-thai': 'Rusim Thai Kitchen',
  'nasi-kukus': 'Nasi Kukus Rasa Laut',
  'kinsahi': 'Kinsahi Japanese',
  'tokyo-japanese': 'Tokyo Japanese Cuisine',
  'sopoong': 'Sopoong',
  'pepper-lunch': 'Pepper Lunch'
};

// Column layout: A time, B name, C name key, D-F activity votes 1-3, G-I lunch 1st-3rd
var COL_FIRST_VOTE = 3;              // 0-based index of Vote 1
var COL_FIRST_LUNCH = 3 + ACTIVITY_VOTES.length;
var HEADERS = ['Submitted at', 'Name', 'Name key']
  .concat(ACTIVITY_VOTES.map(function (g) { return 'Vote ' + g.number + ' – ' + g.title; }))
  .concat(['Lunch 1st', 'Lunch 2nd', 'Lunch 3rd']);
var REMOVED_HEADERS = HEADERS.concat(['Removed at']);

function prop_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// The website sends GET ?payload=<json>. With no payload this is a health check.
function doGet(e) {
  var payload = e && e.parameter && e.parameter.payload;
  if (!payload) return json_({ ok: true, service: 'agape-jb-vote', votes: 4 });
  return handle_(payload);
}

function doPost(e) {
  return handle_(e && e.postData ? e.postData.contents : '');
}

function handle_(raw) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, code: 'BUSY', message: 'Lots of people are voting right now. Please try again.' });
  }

  try {
    var data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      return json_({ ok: false, code: 'INVALID', message: 'Bad request.' });
    }

    var secret = String(prop_('VOTE_SECRET') || '').trim();
    if (!secret || String(data.secret || '').trim() !== secret) {
      return json_({ ok: false, code: 'UNAUTHORISED', message: 'Voting is not configured correctly.' });
    }

    if (data.action === 'ping') return json_({ ok: true, pong: true, version: 4 });
    if (data.action === 'results') {
      return json_({ ok: true, votes: readRows_(getVotesSheet_(), false), removed: readRows_(getRemovedSheet_(), true), votingOpen: votingOpen_() });
    }
    if (data.action === 'remove') return json_(removeVote_(String(data.key || '')));
    if (data.action === 'restore') return json_(restoreVote_(String(data.key || ''), String(data.removedAt || '')));

    if (!votingOpen_()) return json_({ ok: false, code: 'CLOSED', message: 'Voting has closed.' });

    var problem = validate_(data);
    if (problem) return json_({ ok: false, code: 'INVALID', message: problem });

    var name = String(data.name).trim().replace(/\s+/g, ' ');
    var key = name.toLowerCase();
    var row = [new Date(), name, key]
      .concat(ACTIVITY_VOTES.map(function (g) { return data[g.key]; }))
      .concat([data.lunch[0], data.lunch[1], data.lunch[2]]);

    var sheet = getVotesSheet_();
    var existing = findRowByKey_(sheet, key);
    var updated = false;
    if (existing) {
      if (String(prop_('ALLOW_EDIT')).toLowerCase() !== 'true') {
        return json_({
          ok: false,
          code: 'DUPLICATE',
          message: 'Someone named "' + name + '" has already voted. If that was you and you need a change, please ask the organiser.'
        });
      }
      sheet.getRange(existing, 1, 1, row.length).setValues([row]);
      updated = true;
    } else {
      sheet.appendRow(row);
    }

    updateResults();
    return json_({ ok: true, updated: updated });
  } finally {
    lock.releaseLock();
  }
}

function votingOpen_() {
  return String(prop_('VOTING_OPEN')).toLowerCase() !== 'false';
}

function validate_(d) {
  if (!d || typeof d.name !== 'string') return 'Please enter your name.';
  var name = d.name.trim();
  if (name.length < 2 || name.length > 60) return 'Please enter your name (2–60 characters).';
  for (var g = 0; g < ACTIVITY_VOTES.length; g++) {
    if (!ACTIVITY_VOTES[g].options[d[ACTIVITY_VOTES[g].key]]) return 'Please answer Vote ' + ACTIVITY_VOTES[g].number + '.';
  }
  if (!(d.lunch instanceof Array) || d.lunch.length !== 3) return 'Please rank exactly 3 restaurants.';
  var seen = {};
  for (var i = 0; i < 3; i++) {
    if (!LUNCH[d.lunch[i]]) return 'Unknown restaurant.';
    if (seen[d.lunch[i]]) return 'Your 3 restaurants must be different.';
    seen[d.lunch[i]] = true;
  }
  return null;
}

// ---------- Sheets ----------

function ensureSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (sheet) {
    var current = sheet.getLastColumn() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
    var same = current.length === headers.length && headers.every(function (h, i) { return String(current[i]) === h; });
    if (same) return sheet;
    // Old layout: keep it, out of the way, and start fresh.
    sheet.setName(name + ' (old ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'd MMM HH:mm') + ')');
  }
  sheet = ss.insertSheet(name);
  sheet.appendRow(headers);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  return sheet;
}

function getVotesSheet_() { return ensureSheet_(SHEET_VOTES, HEADERS); }
function getRemovedSheet_() { return ensureSheet_(SHEET_REMOVED, REMOVED_HEADERS); }

function iso_(v) { return v instanceof Date ? v.toISOString() : String(v); }

/** Rows as plain objects for the website dashboard. */
function readRows_(sheet, withRemovedAt) {
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var width = withRemovedAt ? REMOVED_HEADERS.length : HEADERS.length;
  return sheet.getRange(2, 1, last - 1, width).getValues()
    .filter(function (r) { return r[1]; })
    .map(function (r) {
      var o = { at: iso_(r[0]), name: String(r[1]), key: String(r[2]) };
      ACTIVITY_VOTES.forEach(function (g, i) { o[g.key] = r[COL_FIRST_VOTE + i]; });
      o.lunch = [r[COL_FIRST_LUNCH], r[COL_FIRST_LUNCH + 1], r[COL_FIRST_LUNCH + 2]];
      if (withRemovedAt) o.removedAt = iso_(r[HEADERS.length]);
      return o;
    });
}

function findRowByKey_(sheet, key) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var keys = sheet.getRange(2, 3, last - 1, 1).getValues();
  for (var i = 0; i < keys.length; i++) {
    if (String(keys[i][0]) === key) return i + 2;
  }
  return null;
}

/** The removed row for this voter: the exact one by removal time if given, else the latest. */
function findRemovedRow_(sheet, key, removedAt) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var rows = sheet.getRange(2, 1, last - 1, REMOVED_HEADERS.length).getValues();
  var match = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][2]) !== key) continue;
    if (removedAt && iso_(rows[i][HEADERS.length]) === removedAt) return i + 2;
    match = i + 2;
  }
  return match;
}

/** Moves one vote from Votes to Removed. Nothing is deleted for good. */
function removeVote_(key) {
  key = key.trim().toLowerCase();
  if (!key) return { ok: false, code: 'INVALID', message: 'No voter given.' };
  var votes = getVotesSheet_();
  var row = findRowByKey_(votes, key);
  if (!row) return { ok: false, code: 'NOT_FOUND', message: 'That vote was not found. It may already be removed.' };
  var values = votes.getRange(row, 1, 1, HEADERS.length).getValues()[0];
  getRemovedSheet_().appendRow(values.concat([new Date()]));
  votes.deleteRow(row);
  updateResults();
  return { ok: true };
}

/** Moves a removed vote back into Votes, unless that name has voted again since. */
function restoreVote_(key, removedAt) {
  key = key.trim().toLowerCase();
  if (!key) return { ok: false, code: 'INVALID', message: 'No voter given.' };
  var removed = getRemovedSheet_();
  var row = findRemovedRow_(removed, key, removedAt);
  if (!row) return { ok: false, code: 'NOT_FOUND', message: 'That removed vote was not found.' };
  var votes = getVotesSheet_();
  if (findRowByKey_(votes, key)) {
    return { ok: false, code: 'CONFLICT', message: 'This person has a current vote. Remove that one first if you want to restore the old one.' };
  }
  var values = removed.getRange(row, 1, 1, HEADERS.length).getValues()[0];
  votes.appendRow(values);
  removed.deleteRow(row);
  updateResults();
  return { ok: true };
}

// ---------- Results tab ----------

/** Rebuilds the Results tab. Also in the "Retreat votes" menu. */
function updateResults() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var votesSheet = getVotesSheet_();
  var res = ss.getSheetByName(SHEET_RESULTS) || ss.insertSheet(SHEET_RESULTS);
  res.clear();

  var last = votesSheet.getLastRow();
  var rows = last >= 2 ? votesSheet.getRange(2, 1, last - 1, HEADERS.length).getValues().filter(function (r) { return r[1]; }) : [];

  var out = [];
  var bold = [];
  function line(cells) { while (cells.length < 4) cells.push(''); out.push(cells); }
  function heading(text) { bold.push(out.length + 1); line([text]); }

  heading('Agape CG JB Retreat – live results');
  line(['Total voters', rows.length]);
  line(['Last updated', new Date()]);
  line([]);

  ACTIVITY_VOTES.forEach(function (g, i) { groupSection_(rows, COL_FIRST_VOTE + i, g, heading, line); });
  lunchSection_(rows, heading, line);

  if (out.length) res.getRange(1, 1, out.length, 4).setValues(out);
  bold.forEach(function (r) { res.getRange(r, 1).setFontWeight('bold'); });
  res.getRange(1, 1).setFontSize(13);
  res.setColumnWidth(1, 240);
  res.setColumnWidth(2, 90);
  res.setColumnWidth(3, 90);
  res.setColumnWidth(4, 420);
}

function groupSection_(rows, col, group, heading, line) {
  heading('Vote ' + group.number + ' – ' + group.title);
  line(['Option', 'Votes', '%', 'Names']);
  var short = [];
  Object.keys(group.options).forEach(function (id) {
    var names = rows.filter(function (r) { return r[col] === id; }).map(function (r) { return r[1]; });
    var pct = rows.length ? Math.round((names.length / rows.length) * 100) + '%' : '0%';
    if (group.minGroup && names.length < group.minGroup) short.push(group.options[id] + ' (' + names.length + ')');
    line([group.options[id], names.length, pct, names.join(', ')]);
  });
  if (group.minGroup) {
    line(['Status', short.length ? 'WARNING' : 'VALID', '',
      short.length ? 'Fewer than ' + group.minGroup + ' people: ' + short.join(', ') : 'Both groups have at least ' + group.minGroup + ' people.']);
  }
  line([]);
}

function lunchSection_(rows, heading, line) {
  heading('Vote 4 – Lunch (12:00–1:15 PM) · 1st = 3 pts, 2nd = 2 pts, 3rd = 1 pt');
  line(['Restaurant', 'Points', '1st choices', 'Picked by (any rank)']);

  var tally = Object.keys(LUNCH).map(function (id) {
    var points = 0, firsts = 0, pickers = [];
    rows.forEach(function (r) {
      for (var i = 0; i < 3; i++) {
        if (r[COL_FIRST_LUNCH + i] === id) {
          points += LUNCH_POINTS[i];
          if (i === 0) firsts++;
          pickers.push(r[1] + ' (#' + (i + 1) + ')');
        }
      }
    });
    return { name: LUNCH[id], points: points, firsts: firsts, pickers: pickers };
  });
  tally.sort(function (a, b) { return b.points - a.points || b.firsts - a.firsts || a.name.localeCompare(b.name); });
  tally.forEach(function (t) { line([t.name, t.points, t.firsts, t.pickers.join(', ')]); });

  if (!rows.length) { line(['Result', 'NO VOTES YET']); return; }
  var top = tally[0].points;
  var leaders = tally.filter(function (t) { return t.points === top; });
  if (leaders.length > 1) {
    line(['Result', 'TIE', '', 'Tied on ' + top + ' pts: ' + leaders.map(function (t) {
      return t.name + ' (' + t.firsts + ' first choices)';
    }).join(', ') + '. Organiser to decide.']);
  } else {
    line(['Result', 'WINNER', '', tally[0].name + ' with ' + top + ' pts. Confirm it can seat the whole group before booking.']);
  }
}

// ---------- Menu / setup ----------

/** Run once from the editor (creates the tabs, moves old-layout tabs aside). */
function setup() {
  getVotesSheet_();
  getRemovedSheet_();
  updateResults();
}

function explainRemove_() {
  SpreadsheetApp.getUi().alert(
    'To remove a vote safely, use Remove on the website dashboard. It moves the row to the "Removed" tab ' +
    '(nothing is lost) and updates the results. You can Restore it from the dashboard too.\n\n' +
    'If you delete a row by hand instead, run Retreat votes > Refresh results afterwards.'
  );
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Retreat votes')
    .addItem('Refresh results', 'updateResults')
    .addItem('Explain: removing votes', 'explainRemove_')
    .addToUi();
}
