import React, { useMemo, useState } from 'react';
import {
  Activity,
  Users,
  Calendar,
  HeartPulse,
  Smartphone,
  Tablet,
  Monitor,
  Download,
  RefreshCw,
  Trash2,
  Loader2,
  Search,
  Trophy,
  Eye,
  Clock,
  Globe,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import { DailyUsageRecord, UsageAnalyticsBundle } from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';
import { exportUsageCsv, getBangkokDateKey, getRecentDateKeys } from '../lib/analyticsApi';

interface AnalyticsPanelProps {
  bundle: UsageAnalyticsBundle | null;
  isLoading: boolean;
  isBusy: boolean;
  brandColor: string;
  onRefresh: () => void;
  onReset: () => void;
}

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function formatThaiShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (!Number.isFinite(m) || !Number.isFinite(d)) return dateKey;
  return `${d} ${THAI_MONTHS[m - 1] || parts[1]}`;
}

function formatDateTimeTh(iso: string): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  bundle,
  isLoading,
  isBusy,
  brandColor,
  onRefresh,
  onReset,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const organLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of anatomicalParts) {
      map.set(p.id.toLowerCase(), p.nameTh);
    }
    map.set('integumentary', 'ผิวหนังและรูปทรงร่างกาย');
    map.set('appendix', 'ไส้ติ่ง (Appendix)');
    map.set('patella', 'กระดูกสะบ้า (Patella)');
    return map;
  }, []);

  const todayKey = getBangkokDateKey();

  const chartSeries = useMemo<DailyUsageRecord[]>(() => {
    const dailyList = bundle?.daily || [];
    const byDate = new Map<string, DailyUsageRecord>();
    for (const d of dailyList) byDate.set(d.date, d);
    return getRecentDateKeys(rangeDays).map(
      (date) =>
        byDate.get(date) || {
          date,
          visits: 0,
          uniqueVisitors: 0,
          heartDeepOpens: 0,
          quizStarts: 0,
          quizCompletes: 0,
          organClicks: 0,
          mobile: 0,
          tablet: 0,
          desktop: 0,
        }
    );
  }, [bundle?.daily, rangeDays]);

  const maxBarVal = useMemo(() => {
    const mx = Math.max(1, ...chartSeries.map((d) => Math.max(d.visits, d.uniqueVisitors)));
    return mx;
  }, [chartSeries]);

  const todayStats = useMemo(() => {
    const found = (bundle?.daily || []).find((d) => d.date === todayKey);
    return (
      found || {
        date: todayKey,
        visits: 0,
        uniqueVisitors: 0,
        heartDeepOpens: 0,
        quizStarts: 0,
        quizCompletes: 0,
        organClicks: 0,
        mobile: 0,
        tablet: 0,
        desktop: 0,
      }
    );
  }, [bundle?.daily, todayKey]);

  const rangeTotals = useMemo(() => {
    return chartSeries.reduce(
      (acc, d) => ({
        visits: acc.visits + d.visits,
        unique: acc.unique + d.uniqueVisitors,
        heart: acc.heart + d.heartDeepOpens,
        quizStart: acc.quizStart + d.quizStarts,
        quizComplete: acc.quizComplete + d.quizCompletes,
        organs: acc.organs + d.organClicks,
      }),
      { visits: 0, unique: 0, heart: 0, quizStart: 0, quizComplete: 0, organs: 0 }
    );
  }, [chartSeries]);

  const topOrgans = useMemo(() => {
    const ov = bundle?.summary.organViews || {};
    return Object.entries(ov)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([id, count]) => ({
        id,
        label: organLabelMap.get(id.toLowerCase()) || id,
        count,
      }));
  }, [bundle?.summary.organViews, organLabelMap]);

  if (isLoading && !bundle) {
    return (
      <div className="py-20 bg-white rounded-2xl border border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-[#1E3A8A]" />
        <p className="text-sm font-bold">กำลังโหลดสถิติการเข้าใช้งานระบบ...</p>
      </div>
    );
  }

  const summary = bundle?.summary;
  const devMobile = summary?.deviceCounts.mobile || 0;
  const devTablet = summary?.deviceCounts.tablet || 0;
  const devDesktop = summary?.deviceCounts.desktop || 0;
  const devTotal = Math.max(1, devMobile + devTablet + devDesktop);

  const maleViews = summary?.maleViews || 0;
  const femaleViews = summary?.femaleViews || 0;
  const genderTotal = Math.max(1, maleViews + femaleViews);

  const quizRate =
    (summary?.totalQuizStarts || 0) > 0
      ? Math.min(100, Math.round(((summary?.totalQuizCompletes || 0) / (summary?.totalQuizStarts || 1)) * 100))
      : 0;

  const activeHoverDay =
    (hoveredDate && chartSeries.find((d) => d.date === hoveredDate)) ||
    chartSeries[chartSeries.length - 1];

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-500 mr-1">ช่วงเวลาย้อนหลัง:</span>
          {([7, 14, 30] as const).map((days) => (
            <button
              key={days}
              onClick={() => setRangeDays(days)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                rangeDays === days
                  ? 'text-white border-transparent shadow-sm'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              style={rangeDays === days ? { backgroundColor: brandColor } : undefined}
            >
              {days} วัน
            </button>
          ))}
          {bundle && (
            <span
              className={`ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                bundle.source === 'firebase'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  bundle.source === 'firebase' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {bundle.source === 'firebase'
                ? `Firebase สด${bundle.latencyMs ? ` (${bundle.latencyMs} ms)` : ''}`
                : 'ข้อมูลในเครื่อง (Local)'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={isBusy || isLoading}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            อัปเดตสถิติ
          </button>
          <button
            onClick={() => bundle && exportUsageCsv(bundle.daily, bundle.recentLogs)}
            disabled={!bundle || (bundle.daily.length === 0 && bundle.recentLogs.length === 0)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm transition"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก CSV (Excel)
          </button>
          <button
            onClick={onReset}
            disabled={isBusy || !bundle}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            รีเซ็ตสถิติ
          </button>
        </div>
      </div>

      {/* Empty Notice */}
      {summary && summary.totalVisits === 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">ยังไม่มีประวัติการเข้าใช้งานที่บันทึกไว้</p>
            <p className="text-amber-800/90 mt-0.5">
              ระบบเริ่มนับสถิติอัตโนมัติทุกครั้งที่มีผู้เปิดเว็บ (1 ครั้งต่อแท็บเบราว์เซอร์) และไม่เก็บข้อมูลส่วนตัวหรือ IP ของผู้ใช้งาน
            </p>
          </div>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">เข้าชมวันนี้</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {todayStats.visits.toLocaleString('th-TH')}
          </div>
          <p className="text-[11px] text-slate-500">
            ไม่ซ้ำเครื่องวันนี้ <strong className="text-[#1E3A8A]">{todayStats.uniqueVisitors.toLocaleString('th-TH')}</strong> เครื่อง
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">เข้าชมทั้งหมด</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {(summary?.totalVisits || 0).toLocaleString('th-TH')}
          </div>
          <p className="text-[11px] text-slate-500">
            {rangeDays} วันล่าสุด <strong className="text-indigo-700">{rangeTotals.visits.toLocaleString('th-TH')}</strong> ครั้ง
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">ผู้ใช้ไม่ซ้ำเครื่อง</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-[#D97706] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {(summary?.uniqueVisitors || 0).toLocaleString('th-TH')}
          </div>
          <p className="text-[11px] text-slate-500">
            ล่าสุด {summary?.lastVisitAt ? formatDateTimeTh(summary.lastVisitAt) : 'ยังไม่มี'}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">คลิกอวัยวะ / เจาะลึก</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <HeartPulse className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {(summary?.totalOrganClicks || 0).toLocaleString('th-TH')}
          </div>
          <p className="text-[11px] text-slate-500">
            เจาะลึกหัวใจ <strong className="text-rose-600">{(summary?.totalHeartDeepOpens || 0).toLocaleString('th-TH')}</strong> • แบบทดสอบ{' '}
            <strong className="text-emerald-700">{(summary?.totalQuizCompletes || 0).toLocaleString('th-TH')}</strong>
          </p>
        </div>
      </div>

      {/* Daily Traffic Bar Chart */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1E3A8A]" />
              กราฟสถิติการเข้าใช้งานย้อนหลัง {rangeDays} วัน
            </h3>
            <p className="text-xs text-slate-500">
              ชี้เมาส์หรือแตะที่แท่งกราฟเพื่อดูรายละเอียดแต่ละวัน (เขตเวลาประเทศไทย)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: brandColor }} />
              จำนวนเข้าชม
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-sm bg-[#FBBF24]" />
              ไม่ซ้ำเครื่อง
            </span>
          </div>
        </div>

        {/* Selected / Hovered Day Readout */}
        {activeHoverDay && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="font-bold text-slate-900">
              วันที่ {formatThaiShortDate(activeHoverDay.date)} ({activeHoverDay.date})
            </span>
            <span className="text-[#1E3A8A] font-bold">เข้าชม {activeHoverDay.visits} ครั้ง</span>
            <span className="text-[#D97706] font-bold">ไม่ซ้ำ {activeHoverDay.uniqueVisitors} เครื่อง</span>
            <span className="text-rose-600 font-semibold">หัวใจ {activeHoverDay.heartDeepOpens}</span>
            <span className="text-emerald-700 font-semibold">
              แบบทดสอบ {activeHoverDay.quizCompletes}/{activeHoverDay.quizStarts}
            </span>
            <span className="text-slate-600">คลิกอวัยวะ {activeHoverDay.organClicks}</span>
          </div>
        )}

        {/* Responsive Bar Columns */}
        <div className="overflow-x-auto pb-1">
          <div
            className={`flex items-end gap-1.5 sm:gap-2 h-48 pt-6 border-b border-slate-200 ${
              rangeDays === 30 ? 'min-w-[680px]' : 'min-w-[320px]'
            }`}
          >
            {chartSeries.map((day) => {
              const visitPct = Math.max(day.visits > 0 ? 6 : 0, Math.round((day.visits / maxBarVal) * 100));
              const uniqPct = Math.max(
                day.uniqueVisitors > 0 ? 6 : 0,
                Math.round((day.uniqueVisitors / maxBarVal) * 100)
              );
              const isToday = day.date === todayKey;
              const isHovered = hoveredDate === day.date;
              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredDate(day.date)}
                  onClick={() => setHoveredDate(day.date)}
                  className={`flex-1 flex flex-col items-center justify-end h-full rounded-t-lg px-0.5 cursor-pointer transition ${
                    isHovered ? 'bg-blue-50/70' : ''
                  }`}
                >
                  {day.visits > 0 && (
                    <span className="text-[10px] font-mono font-bold text-slate-600 mb-1">
                      {day.visits}
                    </span>
                  )}
                  <div className="w-full max-w-[36px] flex items-end justify-center gap-0.5 h-[132px]">
                    <div
                      className="flex-1 rounded-t-md transition-all duration-300"
                      style={{
                        height: `${visitPct}%`,
                        backgroundColor: brandColor,
                        opacity: day.visits > 0 ? (isHovered || isToday ? 1 : 0.82) : 0.08,
                      }}
                      title={`${day.date}: เข้าชม ${day.visits} ครั้ง`}
                    />
                    <div
                      className="flex-1 rounded-t-md bg-[#FBBF24] transition-all duration-300"
                      style={{
                        height: `${uniqPct}%`,
                        opacity: day.uniqueVisitors > 0 ? 1 : 0.08,
                      }}
                      title={`${day.date}: ไม่ซ้ำ ${day.uniqueVisitors} เครื่อง`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {/* X-axis Labels */}
          <div
            className={`flex gap-1.5 sm:gap-2 pt-2 ${
              rangeDays === 30 ? 'min-w-[680px]' : 'min-w-[320px]'
            }`}
          >
            {chartSeries.map((day, idx) => {
              const showLabel =
                rangeDays <= 7 || rangeDays === 14 ? true : idx % 3 === 0 || idx === chartSeries.length - 1;
              return (
                <div
                  key={day.date}
                  className={`flex-1 text-center text-[10px] font-semibold truncate ${
                    day.date === todayKey ? 'text-[#1E3A8A] font-black' : 'text-slate-500'
                  }`}
                >
                  {showLabel ? (day.date === todayKey ? 'วันนี้' : formatThaiShortDate(day.date)) : ''}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2-Column Breakdown: Devices & Features + Top 10 Organs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Devices & Feature Usage */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900">สัดส่วนอุปกรณ์ที่เข้าใช้งาน</h3>
            {[
              { label: 'มือถือ (Mobile)', count: devMobile, icon: Smartphone, color: '#1E3A8A' },
              { label: 'คอมพิวเตอร์ (Desktop)', count: devDesktop, icon: Monitor, color: '#0F766E' },
              { label: 'แท็บเล็ต / iPad', count: devTablet, icon: Tablet, color: '#D97706' },
            ].map((item) => {
              const Icon = item.icon;
              const pct = devMobile + devTablet + devDesktop > 0 ? Math.round((item.count / devTotal) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-slate-700">
                      <Icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                      {item.label}
                    </span>
                    <span className="font-mono text-slate-900">
                      {item.count.toLocaleString('th-TH')} ครั้ง ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">การใช้งานฟีเจอร์เด่น</h4>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80">
                <div className="flex items-center gap-1.5 text-rose-700 font-bold">
                  <HeartPulse className="w-3.5 h-3.5" />
                  เจาะลึกหัวใจ
                </div>
                <div className="text-lg font-black text-rose-900 font-mono mt-0.5">
                  {(summary?.totalHeartDeepOpens || 0).toLocaleString('th-TH')}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                <div className="flex items-center gap-1.5 text-amber-800 font-bold">
                  <Trophy className="w-3.5 h-3.5" />
                  แบบทดสอบสำเร็จ
                </div>
                <div className="text-lg font-black text-amber-950 font-mono mt-0.5">
                  {(summary?.totalQuizCompletes || 0).toLocaleString('th-TH')}
                  <span className="text-[11px] font-semibold text-amber-700 ml-1">({quizRate}%)</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/80">
                <div className="flex items-center gap-1.5 text-sky-800 font-bold">
                  <Search className="w-3.5 h-3.5" />
                  การค้นหาอวัยวะ
                </div>
                <div className="text-lg font-black text-sky-950 font-mono mt-0.5">
                  {(summary?.totalSearches || 0).toLocaleString('th-TH')}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-600 font-bold">สรีระที่เปิดดู (♂ / ♀)</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sky-700 font-mono font-black">
                    ♂ {Math.round((maleViews / genderTotal) * 100)}%
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-pink-700 font-mono font-black">
                    ♀ {Math.round((femaleViews / genderTotal) * 100)}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Top 10 Organs Viewed */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#D97706]" />
              Top 10 อวัยวะที่ถูกเปิดดูมากที่สุด
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              รวม {(summary?.totalOrganClicks || 0).toLocaleString('th-TH')} ครั้ง
            </span>
          </div>

          {topOrgans.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              ยังไม่มีข้อมูลการคลิกเลือกอวัยวะ
            </div>
          ) : (
            <div className="space-y-2.5">
              {topOrgans.map((org, idx) => {
                const maxC = topOrgans[0].count || 1;
                const pct = Math.max(8, Math.round((org.count / maxC) * 100));
                return (
                  <div key={org.id} className="flex items-center gap-2.5 text-xs">
                    <span
                      className={`w-6 h-6 rounded-lg font-mono font-bold flex items-center justify-center flex-shrink-0 ${
                        idx === 0
                          ? 'bg-[#FBBF24] text-slate-950'
                          : idx < 3
                          ? 'bg-blue-100 text-[#1E3A8A]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 truncate">{org.label}</span>
                        <span className="font-mono font-bold text-slate-600 flex-shrink-0">
                          {org.count}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: idx === 0 ? '#D97706' : brandColor,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Daily Summary Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">สรุปสถิติรายวัน ({rangeDays} วันล่าสุด)</h3>
          <span className="text-xs text-slate-500">รวม {rangeTotals.visits.toLocaleString('th-TH')} ครั้ง</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold">วันที่</th>
                <th className="px-3 py-3 font-bold text-right">เข้าชม</th>
                <th className="px-3 py-3 font-bold text-right">ไม่ซ้ำเครื่อง</th>
                <th className="px-3 py-3 font-bold text-right">เจาะลึกหัวใจ</th>
                <th className="px-3 py-3 font-bold text-right">แบบทดสอบ (เสร็จ/เริ่ม)</th>
                <th className="px-3 py-3 font-bold text-right">คลิกอวัยวะ</th>
                <th className="px-4 py-3 font-bold text-right">มือถือ / แท็บเล็ต / คอม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...chartSeries].reverse().map((day) => (
                <tr key={day.date} className={day.date === todayKey ? 'bg-blue-50/50' : 'hover:bg-slate-50'}>
                  <td className="px-4 py-2.5 font-bold text-slate-800">
                    {formatThaiShortDate(day.date)}{' '}
                    <span className="text-[10px] font-mono text-slate-400">{day.date}</span>
                    {day.date === todayKey && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-[#FBBF24] text-slate-950 font-black">
                        วันนี้
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-[#1E3A8A]">{day.visits}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-amber-700 font-semibold">{day.uniqueVisitors}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-rose-600">{day.heartDeepOpens}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-emerald-700">
                    {day.quizCompletes}/{day.quizStarts}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-700">{day.organClicks}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-500">
                    {day.mobile} / {day.tablet} / {day.desktop}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Visit Logs (Privacy-safe) */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1E3A8A]" />
            บันทึกการเข้าใช้งานล่าสุด (30 ครั้งล่าสุด)
          </h3>
          <span className="text-[11px] text-slate-500">ไม่เก็บ IP หรือข้อมูลส่วนบุคคล</span>
        </div>
        {(bundle?.recentLogs || []).length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            ยังไม่มีบันทึกการเข้าใช้งานล่าสุด
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-bold">วัน-เวลา</th>
                  <th className="px-3 py-3 font-bold">อุปกรณ์</th>
                  <th className="px-3 py-3 font-bold">ระบบ / เบราว์เซอร์</th>
                  <th className="px-3 py-3 font-bold">ขนาดจอ</th>
                  <th className="px-4 py-3 font-bold">ช่องทางเข้า</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(bundle?.recentLogs || []).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-700">
                      {formatDateTimeTh(log.timestamp)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          log.deviceType === 'mobile'
                            ? 'bg-blue-50 text-[#1E3A8A] border-blue-200'
                            : log.deviceType === 'tablet'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {log.deviceType === 'mobile' ? (
                          <Smartphone className="w-3 h-3" />
                        ) : log.deviceType === 'tablet' ? (
                          <Tablet className="w-3 h-3" />
                        ) : (
                          <Monitor className="w-3 h-3" />
                        )}
                        {log.deviceType === 'mobile'
                          ? 'มือถือ'
                          : log.deviceType === 'tablet'
                          ? 'แท็บเล็ต'
                          : 'คอมพิวเตอร์'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 font-semibold">
                      {log.os} • {log.browser}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-500">{log.screenSize}</td>
                    <td className="px-4 py-2.5 text-slate-600 inline-flex items-center gap-1">
                      <Globe className="w-3 h-3 text-slate-400" />
                      {log.source}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
