/**
 * S.N.A.X. ARCADE: SAUCE RUSH
 * Backend en Google Apps Script (code.gs) para registrar partidas y cupones
 * en Google Sheets.
 */

const SHEET_NAME = 'Jugadores_Sauce_Rush';

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    const headers = [
      'Fecha y Hora',
      'Juego',
      'Nombre del Jugador',
      'Puntuación',
      'Precisión (%)',
      'Racha Máxima',
      'Rango Alcanzado',
      'Cupón Desbloqueado',
      'Todos los Cupones'
    ];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setBackground('#dc2626')
      .setFontColor('#facc15')
      .setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(raw);

    const sheet = getOrCreateSheet_();
    const timestamp = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || 'America/Mexico_City',
      'yyyy-MM-dd HH:mm:ss'
    );

    sheet.appendRow([
      timestamp,
      data.juego || 'SAUCE RUSH',
      data.jugador || 'INVITADO',
      Number(data.puntuacion || 0),
      data.precision || '0%',
      Number(data.comboMax || 0),
      data.rango || 'APRENDIZ',
      data.cupon || 'NINGUNO',
      data.cuponesPartida || 'NINGUNO'
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'Partida registrada en S.N.A.X. Sheets' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({
      status: 'online',
      app: 'S.N.A.X. Arcade: Sauce Rush',
      sheet: SHEET_NAME
    }))
    .setMimeType(ContentService.MimeType.JSON);
}