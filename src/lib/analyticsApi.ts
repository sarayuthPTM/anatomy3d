import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DailyUsageRecord,
  DeviceCategory,
  Gender,
  UsageAnalyticsBundle,
  UsageSummary,
  UsageVisitLog,
} from '../types/anatomy';
import { db, isFirebaseConfigured } from './firebaseClient';

const DOC_SUMMARY = ['analytics', 'summary'] as const;
const COL_DAILY = 'analytics_daily';
const COL_LOGS = 'analytics_logs';
const DOC_ADMIN_CONFIG = ['config', 'admin'] as const;

const SESSION_KEY_VISIT_LOGGED = 'anatomy3d_visit_logged_v1';
const SESSION_KEY_FEATURES = 'anatomy3d_logged_features_v1';
const SESSION_KEY_ORGANS = 'anatomy3d_logged_organs_v1';
const STORAGE_KEY_VISITOR_ID = 'anatomy3d_visitor_id_v1';
const STORAGE_KEY_LAST_UNIQUE_DAY = 'anatomy3d_last_unique_day_v1';
const STORAGE_KEY_LOCAL_SUMMARY = 'anatomy3d_local_analytics_summary';
const STORAGE_KEY_LOCAL_DAILY = 'anatomy3d_local_analytics_daily';
const STORAGE_KEY_LOCAL_LOGS = 'anatomy3d_local_analytics_logs';
const STORAGE_KEY_LOCAL_PIN = 'anatomy3d_local_admin_pin';

const MAX_ORGAN_WRITES_PER_SESSION = 12;

let cachedPublicSummary: { data: UsageSummary; atMs: number } | null = null;
let sessionVisitInFlight = false;

export function createEmptyUsageSummary(): UsageSummary {
  return {
    totalVisits: 0,
    uniqueVisitors: 0,
    totalHeartDeepOpens: 0,
    totalQuizStarts: 0,
    totalQuizCompletes: 0,
    totalOrganClicks: 0,
    totalSearches: 0,
    maleViews: 0,
    femaleViews: 0,
    deviceCounts: { mobile: 0, tablet: 0, desktop: 0 },
    organViews: {},
    lastVisitAt: '',
  };
}

/** Returns current date key in Thailand timezone (Asia/Bangkok, UTC+7) as YYYY-MM-DD */
export function getBangkokDateKey(dateObj: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dateObj);
    const y = parts.find((p) => p.type === 'year')?.value || '';
    const m = parts.find((p) => p.type === 'month')?.value || '';
    const d = parts.find((p) => p.type === 'day')?.value || '';
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback UTC+7 manual calculation
  }
  const bkk = new Date(dateObj.getTime() + 7 * 60 * 60 * 1000);
  return bkk.toISOString().slice(0, 10);
}

/** Generates consecutive YYYY-MM-DD date keys ending at today (Asia/Bangkok) */
export function getRecentDateKeys(days: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    keys.push(getBangkokDateKey(d));
  }
  return keys;
}

function detectClientInfo(): {
  deviceType: DeviceCategory;
  os: string;
  browser: string;
  screenSize: string;
  source: string;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceType: 'desktop',
      os: 'Unknown',
      browser: 'Unknown',
      screenSize: '-',
      source: 'เข้าตรง',
    };
  }
  const ua = navigator.userAgent || '';
  const w = window.innerWidth || window.screen?.width || 1280;
  const h = window.innerHeight || window.screen?.height || 720;

  // Device category
  let deviceType: DeviceCategory = 'desktop';
  const isIPad =
    /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  if (isIPad || (/Tablet/i.test(ua) && !/Mobile/i.test(ua)) || (w >= 768 && w <= 1024 && (navigator.maxTouchPoints || 0) > 0)) {
    deviceType = 'tablet';
  } else if (/Mobi|Android|iPhone|iPod/i.test(ua) || w < 768) {
    deviceType = 'mobile';
  }

  // OS summary
  let os = 'อื่นๆ';
  if (/iPhone|iPad|iPod/i.test(ua) || isIPad) os = 'iOS / iPadOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  // Browser summary
  let browser = 'อื่นๆ';
  if (/Line\//i.test(ua)) browser = 'LINE';
  else if (/FBAN|FBAV/i.test(ua)) browser = 'Facebook';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome|CriOS/i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  // Traffic source (privacy-safe hostname only)
  let source = 'เข้าตรง (Direct)';
  try {
    if (window.self !== window.top) {
      source = 'ฝังหน้าเว็บ (Embed)';
    } else if (document.referrer) {
      const refUrl = new URL(document.referrer);
      const host = refUrl.hostname.toLowerCase();
      if (host === window.location.hostname.toLowerCase()) source = 'ภายในเว็บ';
      else if (host.includes('google.')) source = 'Google';
      else if (host.includes('facebook.') || host.includes('fb.')) source = 'Facebook';
      else if (host.includes('line.')) source = 'LINE';
      else if (host.includes('youtube.')) source = 'YouTube';
      else if (host.includes('tiktok.')) source = 'TikTok';
      else source = host.replace(/^www\./, '').slice(0, 32);
    }
  } catch {
    source = 'เข้าตรง (Direct)';
  }

  return {
    deviceType,
    os,
    browser,
    screenSize: `${Math.round(w)}×${Math.round(h)}`,
    source,
  };
}

function readLocalSummary(): UsageSummary {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOCAL_SUMMARY);
    if (!raw) return createEmptyUsageSummary();
    return normalizeSummary(JSON.parse(raw));
  } catch {
    return createEmptyUsageSummary();
  }
}

function writeLocalSummary(summary: UsageSummary) {
  try {
    localStorage.setItem(STORAGE_KEY_LOCAL_SUMMARY, JSON.stringify(summary));
  } catch {
    // ignore storage quota errors
  }
}

function readLocalDaily(): DailyUsageRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOCAL_DAILY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDaily(list: DailyUsageRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY_LOCAL_DAILY, JSON.stringify(list.slice(0, 90)));
  } catch {
    // ignore
  }
}

function readLocalLogs(): UsageVisitLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOCAL_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLogs(list: UsageVisitLog[]) {
  try {
    localStorage.setItem(STORAGE_KEY_LOCAL_LOGS, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore
  }
}

function normalizeSummary(raw: Record<string, unknown> | undefined | null): UsageSummary {
  if (!raw || typeof raw !== 'object') return createEmptyUsageSummary();
  const dc = (raw.deviceCounts as Record<string, unknown>) || {};
  const ovRaw = (raw.organViews as Record<string, unknown>) || {};
  const organViews: Record<string, number> = {};
  for (const [k, v] of Object.entries(ovRaw)) {
    const num = Number(v);
    if (Number.isFinite(num) && num > 0) organViews[k] = num;
  }
  return {
    totalVisits: Number(raw.totalVisits) || 0,
    uniqueVisitors: Number(raw.uniqueVisitors) || 0,
    totalHeartDeepOpens: Number(raw.totalHeartDeepOpens) || 0,
    totalQuizStarts: Number(raw.totalQuizStarts) || 0,
    totalQuizCompletes: Number(raw.totalQuizCompletes) || 0,
    totalOrganClicks: Number(raw.totalOrganClicks) || 0,
    totalSearches: Number(raw.totalSearches) || 0,
    maleViews: Number(raw.maleViews) || 0,
    femaleViews: Number(raw.femaleViews) || 0,
    deviceCounts: {
      mobile: Number(dc.mobile ?? raw['deviceCounts.mobile']) || 0,
      tablet: Number(dc.tablet ?? raw['deviceCounts.tablet']) || 0,
      desktop: Number(dc.desktop ?? raw['deviceCounts.desktop']) || 0,
    },
    organViews,
    lastVisitAt: typeof raw.lastVisitAt === 'string' ? raw.lastVisitAt : '',
  };
}

function normalizeDaily(id: string, raw: Record<string, unknown>): DailyUsageRecord {
  return {
    date: typeof raw.date === 'string' ? raw.date : id,
    visits: Number(raw.visits) || 0,
    uniqueVisitors: Number(raw.uniqueVisitors) || 0,
    heartDeepOpens: Number(raw.heartDeepOpens) || 0,
    quizStarts: Number(raw.quizStarts) || 0,
    quizCompletes: Number(raw.quizCompletes) || 0,
    organClicks: Number(raw.organClicks) || 0,
    mobile: Number(raw.mobile) || 0,
    tablet: Number(raw.tablet) || 0,
    desktop: Number(raw.desktop) || 0,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

function sanitizeKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 36) || 'other';
}

function getOrCreateSessionSet(key: string): Set<string> {
  try {
    const raw = sessionStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSessionSet(key: string, s: Set<string>) {
  try {
    sessionStorage.setItem(key, JSON.stringify(Array.from(s)));
  } catch {
    // ignore
  }
}

function bumpLocalDaily(dateKey: string, patch: Partial<Record<keyof Omit<DailyUsageRecord, 'date' | 'updatedAt'>, number>>) {
  const list = readLocalDaily();
  let rec = list.find((d) => d.date === dateKey);
  if (!rec) {
    rec = {
      date: dateKey,
      visits: 0,
      uniqueVisitors: 0,
      heartDeepOpens: 0,
      quizStarts: 0,
      quizCompletes: 0,
      organClicks: 0,
      mobile: 0,
      tablet: 0,
      desktop: 0,
      updatedAt: new Date().toISOString(),
    };
    list.push(rec);
  }
  for (const [k, delta] of Object.entries(patch)) {
    const key = k as keyof Omit<DailyUsageRecord, 'date' | 'updatedAt'>;
    rec[key] = (Number(rec[key]) || 0) + (delta || 0);
  }
  rec.updatedAt = new Date().toISOString();
  list.sort((a, b) => a.date.localeCompare(b.date));
  writeLocalDaily(list);
}

/**
 * Logs ONE visit per browser tab session (privacy-safe, non-blocking, quota-friendly).
 */
export async function trackVisitOncePerSession(initialGender: Gender = 'male'): Promise<void> {
  if (typeof window === 'undefined' || sessionVisitInFlight) return;
  try {
    if (sessionStorage.getItem(SESSION_KEY_VISIT_LOGGED) === '1') return;
    sessionVisitInFlight = true;
    sessionStorage.setItem(SESSION_KEY_VISIT_LOGGED, '1');
  } catch {
    // proceed without session lock if blocked
  }

  const nowIso = new Date().toISOString();
  const dateKey = getBangkokDateKey();
  const client = detectClientInfo();

  let isNewAllTimeVisitor = false;
  let isNewDailyVisitor = false;
  try {
    if (!localStorage.getItem(STORAGE_KEY_VISITOR_ID)) {
      const rand = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(STORAGE_KEY_VISITOR_ID, rand);
      isNewAllTimeVisitor = true;
    }
    if (localStorage.getItem(STORAGE_KEY_LAST_UNIQUE_DAY) !== dateKey) {
      localStorage.setItem(STORAGE_KEY_LAST_UNIQUE_DAY, dateKey);
      isNewDailyVisitor = true;
    }
  } catch {
    // ignore storage errors
  }

  // Always update local fallback immediately
  const localSum = readLocalSummary();
  localSum.totalVisits += 1;
  if (isNewAllTimeVisitor) localSum.uniqueVisitors += 1;
  localSum.deviceCounts[client.deviceType] += 1;
  if (initialGender === 'female') localSum.femaleViews += 1;
  else localSum.maleViews += 1;
  localSum.lastVisitAt = nowIso;
  writeLocalSummary(localSum);

  bumpLocalDaily(dateKey, {
    visits: 1,
    uniqueVisitors: isNewDailyVisitor ? 1 : 0,
    [client.deviceType]: 1,
  });

  const localLogs = readLocalLogs();
  localLogs.unshift({
    id: `loc_${Date.now()}`,
    timestamp: nowIso,
    date: dateKey,
    deviceType: client.deviceType,
    os: client.os,
    browser: client.browser,
    screenSize: client.screenSize,
    source: client.source,
    genderStart: initialGender,
  });
  writeLocalLogs(localLogs);

  if (!isFirebaseConfigured) {
    sessionVisitInFlight = false;
    return;
  }

  try {
    const summaryPatch: Record<string, unknown> = {
      totalVisits: increment(1),
      lastVisitAt: nowIso,
      deviceCounts: {
        [client.deviceType]: increment(1),
      },
      [initialGender === 'female' ? 'femaleViews' : 'maleViews']: increment(1),
    };
    if (isNewAllTimeVisitor) {
      summaryPatch.uniqueVisitors = increment(1);
    }

    const dailyPatch: Record<string, unknown> = {
      date: dateKey,
      visits: increment(1),
      [client.deviceType]: increment(1),
      updatedAt: nowIso,
    };
    if (isNewDailyVisitor) {
      dailyPatch.uniqueVisitors = increment(1);
    }

    await Promise.all([
      setDoc(doc(db, ...DOC_SUMMARY), summaryPatch, { merge: true }),
      setDoc(doc(db, COL_DAILY, dateKey), dailyPatch, { merge: true }),
      addDoc(collection(db, COL_LOGS), {
        timestamp: nowIso,
        createdAtMs: Date.now(),
        date: dateKey,
        deviceType: client.deviceType,
        os: client.os.slice(0, 30),
        browser: client.browser.slice(0, 30),
        screenSize: client.screenSize.slice(0, 20),
        source: client.source.slice(0, 40),
        genderStart: initialGender,
      }),
    ]);
    cachedPublicSummary = null;
  } catch (err) {
    console.warn('Analytics visit log skipped:', err);
  } finally {
    sessionVisitInFlight = false;
  }
}

export type AnalyticsFeatureEvent =
  | 'heart_deep'
  | 'quiz_start'
  | 'quiz_complete'
  | 'search'
  | 'gender_male'
  | 'gender_female';

/**
 * Tracks key classroom feature usage (throttled per session except quiz_complete).
 */
export async function trackFeatureEvent(event: AnalyticsFeatureEvent): Promise<void> {
  if (typeof window === 'undefined') return;
  const oncePerSession = event !== 'quiz_complete';
  if (oncePerSession) {
    const seen = getOrCreateSessionSet(SESSION_KEY_FEATURES);
    if (seen.has(event)) return;
    seen.add(event);
    saveSessionSet(SESSION_KEY_FEATURES, seen);
  }

  const nowIso = new Date().toISOString();
  const dateKey = getBangkokDateKey();

  // Local fallback
  const localSum = readLocalSummary();
  const summaryPatch: Record<string, unknown> = {};
  const dailyPatch: Record<string, unknown> = { date: dateKey, updatedAt: nowIso };
  let hasDaily = false;

  if (event === 'heart_deep') {
    localSum.totalHeartDeepOpens += 1;
    summaryPatch.totalHeartDeepOpens = increment(1);
    dailyPatch.heartDeepOpens = increment(1);
    hasDaily = true;
    bumpLocalDaily(dateKey, { heartDeepOpens: 1 });
  } else if (event === 'quiz_start') {
    localSum.totalQuizStarts += 1;
    summaryPatch.totalQuizStarts = increment(1);
    dailyPatch.quizStarts = increment(1);
    hasDaily = true;
    bumpLocalDaily(dateKey, { quizStarts: 1 });
  } else if (event === 'quiz_complete') {
    localSum.totalQuizCompletes += 1;
    summaryPatch.totalQuizCompletes = increment(1);
    dailyPatch.quizCompletes = increment(1);
    hasDaily = true;
    bumpLocalDaily(dateKey, { quizCompletes: 1 });
  } else if (event === 'search') {
    localSum.totalSearches += 1;
    summaryPatch.totalSearches = increment(1);
  } else if (event === 'gender_male') {
    localSum.maleViews += 1;
    summaryPatch.maleViews = increment(1);
  } else if (event === 'gender_female') {
    localSum.femaleViews += 1;
    summaryPatch.femaleViews = increment(1);
  }
  writeLocalSummary(localSum);

  if (!isFirebaseConfigured) return;
  try {
    const tasks: Promise<unknown>[] = [
      setDoc(doc(db, ...DOC_SUMMARY), summaryPatch, { merge: true }),
    ];
    if (hasDaily) {
      tasks.push(setDoc(doc(db, COL_DAILY, dateKey), dailyPatch, { merge: true }));
    }
    await Promise.all(tasks);
  } catch {
    // non-fatal background telemetry
  }
}

/**
 * Tracks popular organs clicked/searched (capped per session to protect Firestore quota).
 */
export async function trackOrganView(organId: string): Promise<void> {
  if (typeof window === 'undefined' || !organId) return;
  const safeId = sanitizeKey(organId);
  const seen = getOrCreateSessionSet(SESSION_KEY_ORGANS);
  if (seen.has(safeId) || seen.size >= MAX_ORGAN_WRITES_PER_SESSION) return;
  seen.add(safeId);
  saveSessionSet(SESSION_KEY_ORGANS, seen);

  const dateKey = getBangkokDateKey();
  const nowIso = new Date().toISOString();

  const localSum = readLocalSummary();
  localSum.totalOrganClicks += 1;
  localSum.organViews[safeId] = (localSum.organViews[safeId] || 0) + 1;
  writeLocalSummary(localSum);
  bumpLocalDaily(dateKey, { organClicks: 1 });

  if (!isFirebaseConfigured) return;
  try {
    await Promise.all([
      setDoc(
        doc(db, ...DOC_SUMMARY),
        {
          totalOrganClicks: increment(1),
          organViews: { [safeId]: increment(1) },
        },
        { merge: true }
      ),
      setDoc(
        doc(db, COL_DAILY, dateKey),
        { date: dateKey, organClicks: increment(1), updatedAt: nowIso },
        { merge: true }
      ),
    ]);
  } catch {
    // non-fatal
  }
}

/** Single-read cached summary for subtle badge inside Help modal */
export async function fetchPublicUsageSummary(): Promise<UsageSummary> {
  if (cachedPublicSummary && Date.now() - cachedPublicSummary.atMs < 60_000) {
    return cachedPublicSummary.data;
  }
  if (isFirebaseConfigured) {
    try {
      const snap = await getDoc(doc(db, ...DOC_SUMMARY));
      const data = snap.exists()
        ? normalizeSummary(snap.data() as Record<string, unknown>)
        : createEmptyUsageSummary();
      cachedPublicSummary = { data, atMs: Date.now() };
      return data;
    } catch {
      // fall back to local
    }
  }
  return readLocalSummary();
}

async function sha256Hex(text: string): Promise<string> {
  const clean = text.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`anatomy3d::${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return clean;
}

async function verifyPin(pin: string): Promise<boolean> {
  if (!isFirebaseConfigured) {
    const stored = (() => {
      try {
        return localStorage.getItem(STORAGE_KEY_LOCAL_PIN) || '1234';
      } catch {
        return '1234';
      }
    })();
    return pin.trim() === stored;
  }
  const snap = await getDoc(doc(db, ...DOC_ADMIN_CONFIG));
  if (!snap.exists()) return pin.trim() === '1234';
  const storedHash = String(snap.data()?.adminPinHash || '');
  if (!storedHash) return pin.trim() === '1234';
  const inputHash = await sha256Hex(pin);
  return inputHash === storedHash || pin.trim() === storedHash;
}

/**
 * Fetches full usage analytics bundle for Admin Dashboard (~61 reads max on Spark tier).
 */
export async function fetchUsageAnalytics(
  pin: string
): Promise<{ ok: boolean; data?: UsageAnalyticsBundle; error?: string }> {
  const t0 = performance.now();
  if (isFirebaseConfigured) {
    try {
      if (!(await verifyPin(pin))) {
        return { ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }

      const [sumSnap, dailySnap, logsSnap] = await Promise.all([
        getDoc(doc(db, ...DOC_SUMMARY)),
        getDocs(query(collection(db, COL_DAILY), orderBy('date', 'desc'), limit(30))),
        getDocs(query(collection(db, COL_LOGS), orderBy('createdAtMs', 'desc'), limit(30))),
      ]);

      const summary = sumSnap.exists()
        ? normalizeSummary(sumSnap.data() as Record<string, unknown>)
        : createEmptyUsageSummary();

      const daily: DailyUsageRecord[] = dailySnap.docs
        .map((d) => normalizeDaily(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.date.localeCompare(b.date));

      const recentLogs: UsageVisitLog[] = logsSnap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          timestamp: String(raw.timestamp || ''),
          date: String(raw.date || ''),
          deviceType: (raw.deviceType === 'mobile' || raw.deviceType === 'tablet'
            ? raw.deviceType
            : 'desktop') as DeviceCategory,
          os: String(raw.os || 'อื่นๆ'),
          browser: String(raw.browser || 'อื่นๆ'),
          screenSize: String(raw.screenSize || '-'),
          source: String(raw.source || 'เข้าตรง'),
          genderStart: String(raw.genderStart || 'male'),
        };
      });

      return {
        ok: true,
        data: {
          summary,
          daily,
          recentLogs,
          source: 'firebase',
          latencyMs: Math.round(performance.now() - t0),
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('Firestore analytics read error, falling back to local:', msg);
      return {
        ok: true,
        data: {
          summary: readLocalSummary(),
          daily: readLocalDaily(),
          recentLogs: readLocalLogs(),
          source: 'local',
        },
        error: msg,
      };
    }
  }

  return {
    ok: true,
    data: {
      summary: readLocalSummary(),
      daily: readLocalDaily(),
      recentLogs: readLocalLogs(),
      source: 'local',
    },
  };
}

/** Resets all usage statistics (summary, daily docs, recent logs). */
export async function resetUsageAnalytics(
  pin: string
): Promise<{ ok: boolean; error?: string }> {
  if (isFirebaseConfigured) {
    try {
      if (!(await verifyPin(pin))) {
        return { ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }

      const [dailySnap, logsSnap] = await Promise.all([
        getDocs(collection(db, COL_DAILY)),
        getDocs(collection(db, COL_LOGS)),
      ]);

      const refs = [
        ...dailySnap.docs.map((d) => d.ref),
        ...logsSnap.docs.map((d) => d.ref),
      ];
      const chunkSize = 400;
      for (let i = 0; i < refs.length; i += chunkSize) {
        const batch = writeBatch(db);
        for (const r of refs.slice(i, i + chunkSize)) batch.delete(r);
        await batch.commit();
      }

      await setDoc(doc(db, ...DOC_SUMMARY), createEmptyUsageSummary());
      cachedPublicSummary = null;
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  writeLocalSummary(createEmptyUsageSummary());
  writeLocalDaily([]);
  writeLocalLogs([]);
  try {
    sessionStorage.removeItem(SESSION_KEY_VISIT_LOGGED);
    sessionStorage.removeItem(SESSION_KEY_FEATURES);
    sessionStorage.removeItem(SESSION_KEY_ORGANS);
  } catch {
    // ignore
  }
  return { ok: true };
}

/** Exports daily traffic & recent sessions report to UTF-8 BOM CSV for Excel */
export function exportUsageCsv(daily: DailyUsageRecord[], recentLogs: UsageVisitLog[]): void {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const lines: string[] = [
    ['รายงานสถิติการเข้าใช้งานระบบ 3D Anatomy Studio', `ส่งออกเมื่อ ${new Date().toLocaleString('th-TH')}`]
      .map(esc)
      .join(','),
    '',
    ['--- สถิติรายวัน ---'].map(esc).join(','),
    [
      'วันที่',
      'จำนวนเข้าชม (ครั้ง)',
      'ผู้ใช้ไม่ซ้ำ (เครื่อง)',
      'เปิดโหมดเจาะลึกหัวใจ',
      'เริ่มทำแบบทดสอบ',
      'ทำแบบทดสอบเสร็จ',
      'คลิกดูอวัยวะ',
      'มือถือ',
      'แท็บเล็ต',
      'คอมพิวเตอร์',
    ]
      .map(esc)
      .join(','),
    ...daily.map((d) =>
      [
        d.date,
        d.visits,
        d.uniqueVisitors,
        d.heartDeepOpens,
        d.quizStarts,
        d.quizCompletes,
        d.organClicks,
        d.mobile,
        d.tablet,
        d.desktop,
      ]
        .map(esc)
        .join(',')
    ),
    '',
    ['--- บันทึกการเข้าใช้งานล่าสุด ---'].map(esc).join(','),
    ['วันเวลา', 'วันที่', 'อุปกรณ์', 'ระบบปฏิบัติการ', 'เบราว์เซอร์', 'ขนาดหน้าจอ', 'แหล่งที่มา', 'เพศเริ่มต้น']
      .map(esc)
      .join(','),
    ...recentLogs.map((l) =>
      [
        l.timestamp ? new Date(l.timestamp).toLocaleString('th-TH') : '',
        l.date,
        l.deviceType === 'mobile' ? 'มือถือ' : l.deviceType === 'tablet' ? 'แท็บเล็ต' : 'คอมพิวเตอร์',
        l.os,
        l.browser,
        l.screenSize,
        l.source,
        l.genderStart === 'female' ? 'หญิง' : 'ชาย',
      ]
        .map(esc)
        .join(',')
    ),
  ];

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Anatomy3D-UsageStats-${getBangkokDateKey()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
