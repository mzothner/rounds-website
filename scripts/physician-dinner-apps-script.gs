// Physician dinner interest form -> "Doctor Dinner" tab of The MD Partnership Targets.
//
// Setup (one time):
//   1. Go to script.google.com > New project. Paste this file in, replacing Code.gs.
//      Use a new project: a second doPost in an existing project would clash with the
//      media-kit or Rounds Pay scripts.
//   2. Deploy > New deployment > type "Web app".
//      Execute as: Me. Who has access: Anyone.
//   3. Approve the Google permissions prompt, then copy the web app URL (ends in /exec).
//   4. Paste that URL into DINNER_SHEETS_URL in dinners.html.
//
// To change this script later: Deploy > Manage deployments > edit (pencil) >
// Version: "New version" > Deploy. That keeps the same /exec URL.
//
// Columns are matched by header name, so you can reorder columns in the sheet.
// Any header in COLUMNS that the tab is missing gets added to the end of row 1.

const SPREADSHEET_ID = '1EmkmzmvIeZ9ZFczMjt1rn_WnCuSeKtnFHSSHqFSU-H4';
const SHEET_NAME = 'Doctor Dinner';

// Sheet header -> form field name sent by dinners.html.
const COLUMNS = [
  ['Time', null], // filled in by the script
  ['Email', 'email'],
  ['Source', 'source'],
  ['Location', 'location'],
  ['Date', 'nights'],
  ['Topic Interest', 'topics'],
  ['Notes', 'notes'],
  ['Name', 'name'],
  ['Role', 'role'],
  ['Specialty', 'specialty'],
  ['Practice Setting', 'practice_setting'],
  ['Speaker Interest', 'speaker'],
];

const MAX_FIELD_LENGTH = 1000;

function doPost(e) {
  const params = (e && e.parameter) || {};

  // Honeypot: real visitors never see or fill the "website" field.
  if (params.website) return json_({ ok: true });

  const email = String(params.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json_({ ok: false, error: 'invalid_email' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    // Errors land in the Apps Script project's Executions tab; the website can't see them.
    const sheet = getSheet_();
    const headers = ensureHeaders_(sheet);
    const byHeader = {};
    COLUMNS.forEach(([header, field]) => {
      byHeader[normalize_(header)] = field === null ? new Date() : clean_(params[field]);
    });

    const row = headers.map((header) => {
      const key = normalize_(header);
      return Object.prototype.hasOwnProperty.call(byHeader, key) ? byHeader[key] : '';
    });
    sheet.appendRow(row);
  } catch (err) {
    console.error('Doctor Dinner write failed: ' + (err && err.stack ? err.stack : err));
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }

  return json_({ ok: true });
}

function doGet() {
  return json_({ ok: true, service: 'physician-dinner-interest' });
}

function getSheet_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  return spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
}

// Returns the header row, adding any missing COLUMNS headers to the right of it.
function ensureHeaders_(sheet) {
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(String);
  while (headers.length && !headers[headers.length - 1].trim()) headers.pop();

  const present = new Set(headers.map(normalize_));
  const missing = COLUMNS.map(([header]) => header).filter((h) => !present.has(normalize_(h)));
  if (missing.length) {
    sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
  }
  return headers;
}

function normalize_(header) {
  return String(header).trim().toLowerCase();
}

// Trims, caps length, and stops Sheets from treating text like "=IMPORTXML(...)" as a formula.
function clean_(value) {
  const text = String(value == null ? '' : value).trim().slice(0, MAX_FIELD_LENGTH);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function json_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
