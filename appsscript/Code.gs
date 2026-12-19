/**
 * 3D Human Anatomy Studio — Quiz & Admin Backend API (Google Apps Script)
 * Spreadsheet ID: 1vuuUtCCO-apu0otcVXkKsIEuZnSEL0i82OYityS1nXU
 *
 * วิธีติดตั้ง (Deploy เป็น Web App):
 * 1. วางโค้ดนี้ทั้งหมดในไฟล์ Code.gs ของโปรเจกต์ Apps Script
 * 2. กดปุ่ม Run ฟังก์ชัน setupDatabase() 1 ครั้ง (อนุญาตสิทธิ์เข้าถึง Google Sheets)
 * 3. กด Deploy > New deployment > Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. คัดลอก Web app URL (ลงท้ายด้วย /exec) ไปวางในปุ่ม "หลังบ้าน (Admin)" บนหน้าเว็บ Anatomy3D
 */

const SPREADSHEET_ID = '1vuuUtCCO-apu0otcVXkKsIEuZnSEL0i82OYityS1nXU';

const SHEET_QUESTIONS = 'Questions';
const SHEET_SETTINGS = 'Settings';
const SHEET_SCORES = 'Scores';

const QUESTION_HEADERS = [
  'id',
  'questionTh',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'correctOption', // A | B | C | D
  'targetOrganId',
  'gender', // both | male | female
  'difficulty', // easy | medium | hard
  'timeLimitSec', // 0 = use global setting
  'explanationTh',
  'funFactTh',
  'active', // TRUE | FALSE
  'order',
  'updatedAt',
];

const SETTINGS_HEADERS = ['key', 'value', 'description'];

const SCORE_HEADERS = [
  'id',
  'timestamp',
  'studentName',
  'studentClass',
  'studentNo',
  'score',
  'total',
  'percentage',
  'passed',
  'timeUsedSec',
  'timerMode',
  'genderView',
  'answersJson',
];

const DEFAULT_SETTINGS = [
  ['quizTitle', 'แบบทดสอบกายวิภาคศาสตร์ 3D', 'ชื่อหัวข้อแบบทดสอบที่แสดงหน้าเริ่มเล่น'],
  ['welcomeMessage', 'เลือกคำตอบที่ถูกต้องที่สุดภายในเวลาที่กำหนด สามารถซูมดูตำแหน่งอวัยวะ 3D ได้หลังตอบ', 'ข้อความต้อนรับก่อนเริ่มทำแบบทดสอบ'],
  ['timerMode', 'per_question', 'โหมดเวลา: per_question | total | none'],
  ['timePerQuestionSec', '25', 'เวลาต่อข้อ (วินาที)'],
  ['totalTimeSec', '300', 'เวลารวมทั้งชุด (วินาที)'],
  ['shuffleQuestions', 'true', 'สุ่มลำดับข้อสอบ (true/false)'],
  ['shuffleOptions', 'true', 'สุ่มลำดับตัวเลือก ก-ง (true/false)'],
  ['requireStudentInfo', 'true', 'บังคับกรอกชื่อ-ชั้น-เลขที่ก่อนเริ่มเล่น (true/false)'],
  ['showExplanation', 'true', 'แสดงเฉลยทันทีหลังตอบแต่ละข้อ (true/false)'],
  ['questionLimit', '0', 'จำนวนข้อต่อรอบ (0 = ใช้ทุกข้อที่เปิดใช้งาน)'],
  ['passPercentage', '60', 'เกณฑ์ผ่านร้อยละ (%)'],
  ['adminPin', '1234', 'รหัส PIN สำหรับเข้าหน้าหลังบ้าน (กรุณาเปลี่ยนหลังติดตั้ง)'],
  ['isQuizOpen', 'true', 'เปิด/ปิดให้นักเรียนเข้าทำแบบทดสอบ (true/false)'],
];

const SEED_QUESTIONS = [
  [
    'q1',
    'อวัยวะใดทำหน้าที่เป็น "ปั๊มกล้ามเนื้อ" สูบฉีดเลือดไปหล่อเลี้ยงเซลล์ทั่วร่างกายตลอด 24 ชั่วโมง?',
    'หัวใจ (Heart)',
    'ปอด (Lungs)',
    'ตับ (Liver)',
    'สมอง (Brain)',
    'A',
    'heart',
    'both',
    'easy',
    0,
    'ถูกต้อง! หัวใจทำหน้าที่สูบฉีดเลือดเฉลี่ยประมาณ 100,000 ครั้งต่อวัน เพื่อส่งออกซิเจนและสารอาหารไปยังทุกเซลล์ในร่างกาย',
    'หัวใจของมนุษย์มีแรงสูบฉีดมากพอที่จะพ่นน้ำขึ้นไปได้สูงถึงเกือบ 9 เมตร!',
    'TRUE',
    1,
    new Date().toISOString(),
  ],
  [
    'q2',
    'อวัยวะใดเป็นศูนย์กลางควบคุมสติปัญญา ความคิด ความจำ และการสั่งการเคลื่อนไหว?',
    'กระเพาะอาหาร',
    'สมอง (Brain)',
    'ไขสันหลัง',
    'หัวใจ',
    'B',
    'brain',
    'both',
    'easy',
    0,
    'ถูกต้อง! สมอง (Brain) เป็นศูนย์กลางของระบบประสาท มีเซลล์ประสาทกว่า 86,000 ล้านเซลล์ทำงานประสานกันอย่างซับซ้อน',
    'สมองใช้ออกซิเจนและพลังงาน 20% ของร่างกาย แม้ว่าจะมีน้ำหนักเพียง 2% ของน้ำหนักตัว',
    'TRUE',
    2,
    new Date().toISOString(),
  ],
  [
    'q3',
    'อวัยวะใดภายในร่างกายมนุษย์ที่มีความสามารถในการงอกและสร้างเซลล์ใหม่ทดแทนส่วนที่ถูกตัดออกได้มากถึง 75%?',
    'ปอด',
    'ไต',
    'ตับ (Liver)',
    'ม้าม',
    'C',
    'liver',
    'both',
    'medium',
    0,
    'ถูกต้อง! ตับ (Liver) เป็นอวัยวะเดียวที่มีความสามารถสร้างเซลล์ใหม่ฟื้นฟูกลับมาสมบูรณ์ได้ (Regeneration)',
    'ตับทำหน้าที่มากกว่า 500 อย่าง ทั้งกรองสารพิษ สร้างน้ำดี และกักเก็บวิตามิน',
    'TRUE',
    3,
    new Date().toISOString(),
  ],
  [
    'q4',
    'กระดูกชิ้นใดมีขนาดยาว หนา และแข็งแรงที่สุดในร่างกายมนุษย์?',
    'กระดูกสันหลัง',
    'กระดูกต้นขา (Femur)',
    'กระดูกซี่โครง',
    'กระดูกกะโหลกศีรษะ',
    'B',
    'femur',
    'both',
    'easy',
    0,
    'ถูกต้อง! กระดูกต้นขา (Femur) สามารถรับแรงกดได้มากถึง 30 เท่าของน้ำหนักตัว แข็งแกร่งยิ่งกว่าคอนกรีตเสริมเหล็กในน้ำหนักเท่ากัน',
    'โพรงกระดูกภายในเป็นแหล่งผลิตเซลล์เม็ดเลือดแดงและเม็ดเลือดขาว',
    'TRUE',
    4,
    new Date().toISOString(),
  ],
  [
    'q5',
    'กรงกระดูกรูปกรวยที่ทำหน้าที่ปกป้องหัวใจและปอดจากการกระแทกภายนอกคือข้อใด?',
    'กระดูกเชิงกราน',
    'กระดูกซี่โครงและกระดูกอก (Rib Cage)',
    'กะโหลกศีรษะ',
    'กระดูกสันหลัง',
    'B',
    'ribcage',
    'both',
    'easy',
    0,
    'ถูกต้อง! กรงกระดูกซี่โครง (Rib Cage) มี 12 คู่ ยึดติดกับกระดูกสันอกและกระดูกสันหลัง ยืดหยุ่นเพื่อช่วยขยายปอดขณะหายใจ',
    'ทั้งเพศชายและเพศหญิงมีกระดูกซี่โครง 12 คู่เท่ากัน',
    'TRUE',
    5,
    new Date().toISOString(),
  ],
  [
    'q6',
    'อวัยวะที่มีฮอร์โมน "อินซูลิน" คอยควบคุมลดระดับน้ำตาลในกระแสเลือดคืออวัยวะใด?',
    'ตับอ่อน (Pancreas)',
    'ตับ',
    'กระเพาะอาหาร',
    'ม้าม',
    'A',
    'pancreas',
    'both',
    'medium',
    0,
    'ถูกต้อง! กลุ่มเบต้าเซลล์ในตับอ่อน (Islets of Langerhans) จะหลั่งอินซูลินเข้าสู่กระแสเลือดเพื่อนำน้ำตาลเข้าสู่เซลล์เปลี่ยนเป็นพลังงาน',
    'เบต้าเซลล์ในตับอ่อนมีน้ำหนักรวมกันเพียงประมาณ 1 กรัม แต่สำคัญยิ่งต่อชีวิต!',
    'TRUE',
    6,
    new Date().toISOString(),
  ],
  [
    'q7',
    'อวัยวะสืบพันธุ์เพศหญิงส่วนใดที่เป็นตำแหน่งหลักในการเกิดการปฏิสนธิระหว่างเซลล์ไข่กับอสุจิ?',
    'มดลูก (Uterus)',
    'ท่อนำไข่ (Fallopian Tube / Ampulla)',
    'ปากมดลูก (Cervix)',
    'ช่องคลอด (Vagina)',
    'B',
    'uterus',
    'female',
    'medium',
    0,
    'ถูกต้อง! การปฏิสนธิมักเกิดขึ้นที่ส่วน Ampulla ของท่อนำไข่ (Fallopian Tube) จากนั้นตัวอ่อนจะเคลื่อนที่ไปฝังตัวที่เยื่อบุโพรงมดลูก',
    'ขณะตั้งครรภ์ มดลูกสามารถขยายความจุได้มากกว่า 500 เท่าของขนาดปกติ!',
    'TRUE',
    7,
    new Date().toISOString(),
  ],
  [
    'q8',
    'ฮอร์โมนใดทำหน้าที่กระตุ้นการสร้างน้ำนมในต่อมน้ำนม (Mammary Glands) ของเพศหญิง?',
    'อินซูลิน (Insulin)',
    'โพรแลกติน (Prolactin)',
    'เทสโทสเตอโรน (Testosterone)',
    'อะดรีนาลีน (Adrenaline)',
    'B',
    'mammary',
    'female',
    'hard',
    0,
    'ถูกต้อง! ฮอร์โมนโพรแลกติน (Prolactin) กระตุ้นการสร้างน้ำนม ส่วนออกซิโทซิน (Oxytocin) กระตุ้นการหลั่งน้ำนม',
    'น้ำนมเหลืองหยดแรก (Colostrum) อุดมด้วยภูมิคุ้มกัน IgA สำหรับทารกแรกเกิด',
    'TRUE',
    8,
    new Date().toISOString(),
  ],
];

function getSpreadsheet() {
  try {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {
    return SpreadsheetApp.getActiveSpreadsheet();
  }
}

function ensureSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#1E3A8A');
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    headerRange.setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * เรียกใช้ครั้งแรกเพื่อสร้างชีต Questions, Settings, Scores พร้อมข้อมูลเริ่มต้น
 */
function setupDatabase() {
  const ss = getSpreadsheet();
  const qSheet = ensureSheet(ss, SHEET_QUESTIONS, QUESTION_HEADERS);
  const sSheet = ensureSheet(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
  ensureSheet(ss, SHEET_SCORES, SCORE_HEADERS);

  if (sSheet.getLastRow() === 1) {
    sSheet.getRange(2, 1, DEFAULT_SETTINGS.length, SETTINGS_HEADERS.length).setValues(DEFAULT_SETTINGS);
  }
  if (qSheet.getLastRow() === 1) {
    qSheet.getRange(2, 1, SEED_QUESTIONS.length, QUESTION_HEADERS.length).setValues(SEED_QUESTIONS);
  }

  return { ok: true, message: 'สร้างฐานข้อมูล Google Sheets ครบทั้ง 3 ชีตเรียบร้อยแล้ว' };
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function readSettingsRaw(ss, cachedSheet) {
  const sheet = cachedSheet || ensureSheet(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
  const rows = sheet.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    const key = String(rows[i][0] || '').trim();
    if (key) {
      map[key] = rows[i][1];
    }
  }
  return map;
}

function toBool(v, fallback) {
  if (typeof v === 'boolean') return v;
  const s = String(v || '').trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  return fallback;
}

function buildPublicSettings(raw) {
  return {
    quizTitle: String(raw.quizTitle || 'แบบทดสอบกายวิภาคศาสตร์ 3D'),
    welcomeMessage: String(
      raw.welcomeMessage || 'เลือกคำตอบที่ถูกต้องที่สุดภายในเวลาที่กำหนด'
    ),
    timerMode: String(raw.timerMode || 'per_question'), // per_question | total | none
    timePerQuestionSec: Number(raw.timePerQuestionSec) || 25,
    totalTimeSec: Number(raw.totalTimeSec) || 300,
    shuffleQuestions: toBool(raw.shuffleQuestions, true),
    shuffleOptions: toBool(raw.shuffleOptions, true),
    requireStudentInfo: toBool(raw.requireStudentInfo, true),
    showExplanation: toBool(raw.showExplanation, true),
    questionLimit: Number(raw.questionLimit) || 0,
    passPercentage: Number(raw.passPercentage) || 60,
    isQuizOpen: toBool(raw.isQuizOpen, true),
  };
}

function getPublicSettings(ss, rawOverride) {
  return buildPublicSettings(rawOverride || readSettingsRaw(ss));
}

function verifyPin(ss, pin, rawOverride) {
  const raw = rawOverride || readSettingsRaw(ss);
  const expected = String(raw.adminPin || '1234').trim();
  return String(pin || '').trim() === expected;
}

function readQuestions(ss, includeInactive) {
  const sheet = ensureSheet(ss, SHEET_QUESTIONS, QUESTION_HEADERS);
  const rows = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0] && !r[1]) continue;
    const isActive = toBool(r[13], true);
    if (!includeInactive && !isActive) continue;
    list.push({
      id: String(r[0]),
      questionTh: String(r[1] || ''),
      optionA: String(r[2] || ''),
      optionB: String(r[3] || ''),
      optionC: String(r[4] || ''),
      optionD: String(r[5] || ''),
      correctOption: String(r[6] || 'A').toUpperCase(),
      targetOrganId: String(r[7] || 'heart'),
      gender: String(r[8] || 'both'),
      difficulty: String(r[9] || 'medium'),
      timeLimitSec: Number(r[10]) || 0,
      explanationTh: String(r[11] || ''),
      funFactTh: String(r[12] || ''),
      active: isActive,
      order: Number(r[14]) || i,
      updatedAt: String(r[15] || ''),
    });
  }
  list.sort(function (a, b) {
    return a.order - b.order;
  });
  return list;
}

function readScores(ss) {
  const sheet = ensureSheet(ss, SHEET_SCORES, SCORE_HEADERS);
  const rows = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    list.push({
      id: String(r[0]),
      timestamp: String(r[1] || ''),
      studentName: String(r[2] || 'ไม่ระบุชื่อ'),
      studentClass: String(r[3] || '-'),
      studentNo: String(r[4] || '-'),
      score: Number(r[5]) || 0,
      total: Number(r[6]) || 0,
      percentage: Number(r[7]) || 0,
      passed: toBool(r[8], false),
      timeUsedSec: Number(r[9]) || 0,
      timerMode: String(r[10] || 'per_question'),
      genderView: String(r[11] || 'male'),
    });
  }
  list.reverse(); // newest first
  return list;
}

function upsertSettingsBatch(ss, updates) {
  const sheet = ensureSheet(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
  const rows = sheet.getDataRange().getValues();
  const rowIndexByKey = {};
  for (let i = 1; i < rows.length; i++) {
    const k = String(rows[i][0] || '').trim();
    if (k) rowIndexByKey[k] = i; // 0-based index into rows
  }
  const toAppend = [];
  Object.keys(updates).forEach(function (key) {
    const val = String(updates[key]);
    if (rowIndexByKey[key] !== undefined) {
      rows[rowIndexByKey[key]][1] = val;
    } else {
      toAppend.push([key, val, '']);
    }
  });
  if (rows.length > 1) {
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, 3).setValues(toAppend);
  }
  const merged = {};
  for (let i = 1; i < rows.length; i++) {
    const k = String(rows[i][0] || '').trim();
    if (k) merged[k] = rows[i][1];
  }
  toAppend.forEach(function (r) {
    merged[r[0]] = r[1];
  });
  return merged;
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'getQuizData';
    const ss = getSpreadsheet();

    if (action === 'ping') {
      return jsonResponse({ ok: true, status: 'connected', sheetName: ss.getName(), timestamp: new Date().toISOString() });
    }

    if (action === 'getQuizData') {
      return jsonResponse({
        ok: true,
        settings: getPublicSettings(ss),
        questions: readQuestions(ss, false),
      });
    }

    if (action === 'getAdminData') {
      const pin = e && e.parameter && e.parameter.pin;
      const rawSettings = readSettingsRaw(ss);
      if (!verifyPin(ss, pin, rawSettings)) {
        return jsonResponse({ ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' });
      }
      return jsonResponse({
        ok: true,
        settings: getPublicSettings(ss, rawSettings),
        questions: readQuestions(ss, true),
        scores: readScores(ss),
        sheetUrl: ss.getUrl(),
      });
    }

    if (action === 'getScores') {
      return jsonResponse({ ok: true, scores: readScores(ss).slice(0, 100) });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return jsonResponse({ ok: false, error: 'ระบบกำลังบันทึกข้อมูลจากผู้ใช้อื่น กรุณาลองอีกครั้งในอีกสักครู่' });
  }
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';
    const ss = getSpreadsheet();

    // Public: Submit student quiz score
    if (action === 'submitScore') {
      const sheet = ensureSheet(ss, SHEET_SCORES, SCORE_HEADERS);
      const id = 'sc_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      const row = [
        id,
        new Date().toISOString(),
        String(body.studentName || 'ไม่ระบุชื่อ').slice(0, 120),
        String(body.studentClass || '-').slice(0, 40),
        String(body.studentNo || '-').slice(0, 20),
        Number(body.score) || 0,
        Number(body.total) || 0,
        Number(body.percentage) || 0,
        body.passed ? 'TRUE' : 'FALSE',
        Number(body.timeUsedSec) || 0,
        String(body.timerMode || 'per_question'),
        String(body.genderView || 'male'),
        JSON.stringify(body.answers || []).slice(0, 45000),
      ];
      sheet.appendRow(row);
      return jsonResponse({ ok: true, id: id });
    }

    // Read Settings ONCE per admin request (saves ~1.5s latency!)
    const rawSettings = readSettingsRaw(ss);
    if (!verifyPin(ss, body.pin, rawSettings)) {
      return jsonResponse({ ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' });
    }

    if (action === 'verifyPin') {
      return jsonResponse({
        ok: true,
        settings: getPublicSettings(ss, rawSettings),
        questions: readQuestions(ss, true),
        scores: readScores(ss),
        sheetUrl: ss.getUrl(),
      });
    }

    if (action === 'seedDatabase') {
      const qSheet = ensureSheet(ss, SHEET_QUESTIONS, QUESTION_HEADERS);
      const sSheet = ensureSheet(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
      ensureSheet(ss, SHEET_SCORES, SCORE_HEADERS);
      if (sSheet.getLastRow() === 1) {
        sSheet.getRange(2, 1, DEFAULT_SETTINGS.length, SETTINGS_HEADERS.length).setValues(DEFAULT_SETTINGS);
      }
      if (qSheet.getLastRow() === 1) {
        qSheet.getRange(2, 1, SEED_QUESTIONS.length, QUESTION_HEADERS.length).setValues(SEED_QUESTIONS);
      }
      return jsonResponse({
        ok: true,
        questions: readQuestions(ss, true),
        settings: getPublicSettings(ss),
      });
    }

    if (action === 'saveQuestion') {
      const sheet = ensureSheet(ss, SHEET_QUESTIONS, QUESTION_HEADERS);
      const q = body.question || {};
      const id = q.id ? String(q.id) : 'q_' + Date.now();
      const rowData = [
        id,
        String(q.questionTh || ''),
        String(q.optionA || ''),
        String(q.optionB || ''),
        String(q.optionC || ''),
        String(q.optionD || ''),
        String(q.correctOption || 'A').toUpperCase(),
        String(q.targetOrganId || 'heart'),
        String(q.gender || 'both'),
        String(q.difficulty || 'medium'),
        Number(q.timeLimitSec) || 0,
        String(q.explanationTh || ''),
        String(q.funFactTh || ''),
        q.active === false ? 'FALSE' : 'TRUE',
        Number(q.order) || sheet.getLastRow(),
        new Date().toISOString(),
      ];

      const rows = sheet.getDataRange().getValues();
      let updatedRow = -1;
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === id) {
          updatedRow = i + 1;
          break;
        }
      }
      if (updatedRow > 0) {
        sheet.getRange(updatedRow, 1, 1, QUESTION_HEADERS.length).setValues([rowData]);
      } else {
        sheet.appendRow(rowData);
      }
      return jsonResponse({ ok: true, id: id, questions: readQuestions(ss, true) });
    }

    if (action === 'deleteQuestion') {
      const sheet = ensureSheet(ss, SHEET_QUESTIONS, QUESTION_HEADERS);
      const id = String(body.id || '');
      const rows = sheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === id) {
          sheet.deleteRow(i + 1);
          break;
        }
      }
      return jsonResponse({ ok: true, questions: readQuestions(ss, true) });
    }

    if (action === 'saveSettings') {
      const s = body.settings || {};
      const allowedKeys = [
        'quizTitle',
        'welcomeMessage',
        'timerMode',
        'timePerQuestionSec',
        'totalTimeSec',
        'shuffleQuestions',
        'shuffleOptions',
        'requireStudentInfo',
        'showExplanation',
        'questionLimit',
        'passPercentage',
        'isQuizOpen',
      ];
      const updates = {};
      allowedKeys.forEach(function (k) {
        if (s[k] !== undefined) {
          updates[k] = s[k];
        }
      });
      if (body.newAdminPin && String(body.newAdminPin).trim().length >= 4) {
        updates.adminPin = String(body.newAdminPin).trim();
      }
      const nextRaw = upsertSettingsBatch(ss, updates);
      return jsonResponse({ ok: true, settings: getPublicSettings(ss, nextRaw) });
    }

    if (action === 'clearScores') {
      const sheet = ensureSheet(ss, SHEET_SCORES, SCORE_HEADERS);
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.deleteRows(2, lastRow - 1);
      }
      return jsonResponse({ ok: true, scores: [] });
    }

    return jsonResponse({ ok: false, error: 'Unknown POST action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
