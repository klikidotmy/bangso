/**
 * bangso. API (Google Apps Script, terikat pada Sheet "Bangso TikTok DB")
 *
 * Setup:
 *  1. Buka Sheet > Extensions > Apps Script, tampal fail ni sebagai Code.gs.
 *  2. Pilih fungsi setup dan tekan Run. Luluskan kebenaran. Salin token dari Execution log.
 *  3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *  4. Dalam app: Settings > Sambungan bertoken, tampal URL web app (/exec) dan token.
 *     Atau buka sekali di phone: https://klikidotmy.github.io/bangso/#setup=URL_EXEC|TOKEN
 *  5. Bila semua peranti dah sambung, tutup perkongsian Sheet (Share > General access > Restricted).
 *     Lepas tu CSV terbuka berhenti jalan dan angka RM tak lagi boleh dibaca orang luar.
 *  Kemas kini kod nanti: Deploy > Manage deployments > edit > Version: New version (URL kekal).
 *
 * API ni baca sahaja. Setiap tab Sheet jadi satu senarai: baris 1 ialah nama lajur.
 */

const TZ = 'Asia/Kuala_Lumpur';

function setup() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('API_TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty('API_TOKEN', token);
  }
  Logger.log('API token: ' + token);
  return token;
}

/** Jalankan kalau token bocor. Peranti lama perlukan token baru. */
function rotateToken() {
  PropertiesService.getScriptProperties().deleteProperty('API_TOKEN');
  return setup();
}

function doGet() {
  return json_({ ok: true, app: 'bangso. API' });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Bad JSON' });
  }
  const token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!token || body.token !== token) return json_({ ok: false, error: 'Unauthorized' });
  if (body.action !== 'bootstrap') return json_({ ok: false, error: 'Unknown action' });
  try {
    return json_({ ok: true, data: readAll_(), serverTime: new Date().toISOString() });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function readAll_() {
  const out = {};
  SpreadsheetApp.getActive().getSheets().forEach(function (sh) {
    const values = sh.getDataRange().getValues();
    if (!values.length) return;
    const head = values[0].map(function (h) { return String(h).trim(); });
    out[sh.getName()] = values.slice(1)
      .filter(function (r) { return r.some(function (c) { return c !== ''; }); })
      .map(function (r) {
        const o = {};
        head.forEach(function (k, i) {
          if (!k) return;
          let c = r[i];
          if (c instanceof Date) c = Utilities.formatDate(c, TZ, 'yyyy-MM-dd');
          o[k] = c === '' ? null : c;
        });
        return o;
      });
  });
  return out;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
