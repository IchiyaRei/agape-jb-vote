/**
 * Agape CG JB Retreat – vote collector (Google Apps Script, bound to the Google Sheet)
 *
 * Sheets used (created automatically by setup()):
 *   Votes   – one row per participant
 *   Results – summary rebuilt after every vote (group sizes, lunch points, winner / tie)
 *
 * Script properties (Project Settings > Script properties):
 *   VOTE_SECRET  – required, must match Vercel's VOTE_SECRET (spaces at either end are ignored)
 *   ALLOW_EDIT   – "true" lets someone resubmit with the same name to update their vote (default: false)
 *   VOTING_OPEN  – "false" closes voting (default: open)
 */

var SHEET_VOTES = 'Votes';
var SHEET_RESULTS = 'Results';
var SHEET_REMOVED = 'Removed';
var MIN_GROUP = 3;
var LUNCH_POINTS = [3, 2, 1];

// Keep these ids identical to shared/options.js
var MORNING = { 'blue-ice': 'Blue Ice Skating', 'chroma-vr': 'Chroma VR' };
var AFTERNOON = { 'bangkok-thai': 'Bangkok Thai Massage', 'shopping': 'Independent Shopping' };

// Old option ids still found in earlier votes, mapped to their replacement.
var ALIASES = { 'aura-kasih': 'bangkok-thai' };
function canon_(id) { return ALIASES[id] || id; }
var LUNCH = {
  'rusim-thai': 'Rusim Thai Kitchen',
  'manzanita': 'Manzanita',
  'nasi-kukus': 'Nasi Kukus Rasa Laut',
  'kinsahi': 'Kinsahi Japanese',
  'tokyo-japanese': 'Tokyo Japanese Cuisine',
  'sopoong': 'Sopoong',
  'pepper-lunch': 'Pepper Lunch'
};

var HEADERS = ['Submitted at', 'Name', 'Name key', 'Morning', 'Afternoon', 'Lunch 1st', 'Lunch 2nd', 'Lunch 3rd'];
var REMOVED_HEADERS = HEADERS.concat(['Removed at']);

function prop_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// The website sends requests as GET with ?payload=<json>, because some setups
// reject server-side POSTs with HTTP 401. Opening the URL with no payload just
// shows a health check.
function doGet(e) {
  var payload = e && e.parameter && e.parameter.payload;
  if (!payload) return json_({ ok: true, service: 'agape-jb-vote' });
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
    if (data.action === 'ping') {
      return json_({ ok: true, pong: true });
    }
    if (data.action === 'results') {
      return json_({
        ok: true,
        votes: readVotes_(),
        removed: readRemoved_(),
        votingOpen: String(prop_('VOTING_OPEN')).toLowerCase() !== 'false'
      });
    }
    if (data.action === 'remove') return json_(removeVote_(String(data.key || '')));
    if (data.action === 'restore') return json_(restoreVote_(String(data.key || ''), String(data.removedAt || '')));
    if (String(prop_('VOTING_OPEN')).toLowerCase() === 'false') {
      return json_({ ok: false, code: 'CLOSED', message: 'Voting has closed.' });
    }

    var problem = validate_(data);
    if (problem) return json_({ ok: false, code: 'INVALID', message: problem });

    var name = String(data.name).trim().replace(/\s+/g, ' ');
    var key = name.toLowerCase();
    var row = [new Date(), name, key, data.morning, data.afternoon, data.lunch[0], data.lunch[1], data.lunch[2]];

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

function validate_(d) {
  if (!d || typeof d.name !== 'string') return 'Please enter your name.';
  var name = d.name.trim();
  if (name.length < 2 || name.length > 60) return 'Please enter your name (2–60 characters).';
  if (!MORNING[d.morning]) return 'Please choose a morning activity.';
  if (!AFTERNOON[d.afternoon]) return 'Please choose an afternoon activity.';
  if (!(d.lunch instanceof Array) || d.lunch.length !== 3) return 'Please rank exactly 3 restaurants.';
  var seen = {};
  for (var i = 0; i < 3; i++) {
    if (!LUNCH[d.lunch[i]]) return 'Unknown restaurant.';
    if (seen[d.lunch[i]]) return 'Your 3 restaurants must be different.';
    seen[d.lunch[i]] = true;
  }
  return null;
}

function getVotesSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_VOTES);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_VOTES);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

/** All votes as plain objects, for the website dashboard. */
function readVotes_() {
  var sheet = getVotesSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, HEADERS.length).getValues()
    .filter(function (r) { return r[1]; })
    .map(function (r) {
      return {
        at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
        name: String(r[1]),
        key: String(r[2]),
        morning: canon_(r[3]),
        afternoon: canon_(r[4]),
        lunch: [r[5], r[6], r[7]]
      };
    });
}

function getRemovedSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_REMOVED);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_REMOVED);
    sheet.appendRow(REMOVED_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, REMOVED_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

/** Votes moved out by the organiser (kept so they can be restored). */
function readRemoved_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_REMOVED);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, REMOVED_HEADERS.length).getValues()
    .filter(function (r) { return r[1]; })
    .map(function (r) {
      return {
        at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
        name: String(r[1]),
        key: String(r[2]),
        morning: canon_(r[3]),
        afternoon: canon_(r[4]),
        lunch: [r[5], r[6], r[7]],
        removedAt: r[8] instanceof Date ? r[8].toISOString() : String(r[8])
      };
    });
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

/** The removed row for this voter; picks the exact one by removal time when given, else the latest. */
function findRemovedRow_(sheet, key, removedAt) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var rows = sheet.getRange(2, 1, last - 1, REMOVED_HEADERS.length).getValues();
  var match = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][2]) !== key) continue;
    var when = rows[i][8] instanceof Date ? rows[i][8].toISOString() : String(rows[i][8]);
    if (removedAt && when === removedAt) return i + 2;
    match = i + 2;
  }
  return match;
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

/** Rebuilds the Results sheet. Also available from the "Retreat votes" menu. */
function updateResults() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var votesSheet = getVotesSheet_();
  var res = ss.getSheetByName(SHEET_RESULTS) || ss.insertSheet(SHEET_RESULTS);
  res.clear();

  var last = votesSheet.getLastRow();
  var rows = last >= 2 ? votesSheet.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];

  var out = [];
  var bold = [];
  function line(cells) { while (cells.length < 4) cells.push(''); out.push(cells); }
  function heading(text) { bold.push(out.length + 1); line([text]); }

  heading('Agape CG JB Retreat – live results');
  line(['Total voters', rows.length]);
  line(['Last updated', new Date()]);
  line([]);

  groupSection_(rows, 3, MORNING, 'Vote 1 – Morning activity (10:00–11:45 AM)', heading, line);
  groupSection_(rows, 4, AFTERNOON, 'Vote 2 – Afternoon activity (4:30–6:00 PM)', heading, line);
  lunchSection_(rows, heading, line);

  if (out.length) res.getRange(1, 1, out.length, 4).setValues(out);
  bold.forEach(function (r) { res.getRange(r, 1).setFontWeight('bold'); });
  res.getRange(1, 1).setFontSize(13);
  res.setColumnWidth(1, 240);
  res.setColumnWidth(2, 90);
  res.setColumnWidth(3, 90);
  res.setColumnWidth(4, 420);
}

function groupSection_(rows, col, options, title, heading, line) {
  heading(title);
  line(['Option', 'Votes', '%', 'Names']);
  var ids = Object.keys(options);
  var short = [];
  ids.forEach(function (id) {
    var names = rows.filter(function (r) { return canon_(r[col]) === id; }).map(function (r) { return r[1]; });
    var pct = rows.length ? Math.round((names.length / rows.length) * 100) + '%' : '0%';
    if (names.length < MIN_GROUP) short.push(options[id] + ' (' + names.length + ')');
    line([options[id], names.length, pct, names.join(', ')]);
  });
  line(['Status', short.length ? 'WARNING' : 'VALID', '',
    short.length ? 'Fewer than ' + MIN_GROUP + ' people: ' + short.join(', ') : 'Both groups have at least ' + MIN_GROUP + ' people.']);
  line([]);
}

function lunchSection_(rows, heading, line) {
  heading('Vote 3 – Lunch restaurant (12:00–1:30 PM) · 1st = 3 pts, 2nd = 2 pts, 3rd = 1 pt');
  line(['Restaurant', 'Points', '1st choices', 'Picked by (any rank)']);

  var tally = Object.keys(LUNCH).map(function (id) {
    var points = 0, firsts = 0, pickers = [];
    rows.forEach(function (r) {
      for (var i = 0; i < 3; i++) {
        if (r[5 + i] === id) {
          points += LUNCH_POINTS[i];
          if (i === 0) firsts++;
          pickers.push(r[1] + ' (#' + (i + 1) + ')');
        }
      }
    });
    return { id: id, name: LUNCH[id], points: points, firsts: firsts, pickers: pickers };
  });

  tally.sort(function (a, b) { return b.points - a.points || b.firsts - a.firsts || a.name.localeCompare(b.name); });
  tally.forEach(function (t) { line([t.name, t.points, t.firsts, t.pickers.join(', ')]); });

  if (!rows.length) {
    line(['Result', 'NO VOTES YET']);
    return;
  }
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

/** Run once from the editor to create the sheets. */
function setup() {
  getVotesSheet_();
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
