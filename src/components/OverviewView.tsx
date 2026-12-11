import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Bot, CheckSquare, FileText, ShieldCheck, TrendingUp } from 'lucide-react';
import { formatDateId, formatFX, formatIDR, formatPercent, formatRate } from '../lib/formatters.ts';
import type {
  ApprovalRequest,
  BusinessProfile,
  ExposureAnalysis,
  MarketSnapshot,
  NotificationItem,
  ResilienceScoreResult,
  StressScenarioResult,
  VolatilityForecast,
} from '../lib/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

export type NavTabId =
  | 'overview'
  | 'market'
  | 'forecast'
  | 'exposure'
  | 'resilience'
  | 'agent'
  | 'approvals'
  | 'reports'
  | 'settings';

interface OverviewViewProps {
  profile: BusinessProfile;
  market: MarketSnapshot;
  forecast: VolatilityForecast;
  exposure: ExposureAnalysis;
  stressTests: StressScenarioResult[];
  resilience: ResilienceScoreResult;
  approvals: ApprovalRequest[];
  notifications: NotificationItem[];
  onNavigate: (tab: NavTabId) => void;
  onLaunchDemoAgent: () => void;
}

export function OverviewView({
  profile,
  market,
  forecast,
  exposure,
  stressTests,
  resilience,
  approvals,
  notifications,
  onNavigate,
  onLaunchDemoAgent,
}: OverviewViewProps) {
  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const unreadNotifs = notifications.filter((n) => !n.read);
  const recentHistory = market.history.slice(-30).map((pt) => ({
    date: pt.date.slice(5),
    rate: pt.rate,
  }));

  const stressChartData = stressTests.map((s) => ({
    name: s.name.replace('Rupiah ', '').replace(' (Saat Ini)', ''),
    laba: Math.round(s.operatingProfitIdr / 1_000_000),
    isNegative: s.profitDeltaIdr < 0,
  }));

  const dep10 = stressTests.find((s) => s.id === 'idr-depreciates-10');

  return (
    <div className="space-y-6">
      {/* Executive Risk Summary Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{profile.businessName}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.businessType}</span>
              <span aria-hidden="true">·</span>
              <span>Data Simulasi Terkalibrasi</span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              Kondisi Ketahanan Bisnis: Skor {resilience.overallScore}/100 ({resilience.riskCategory})
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Dengan eksposur pengeluaran valas sebesar{' '}
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {formatFX(profile.monthlyForeignExpenseFx, profile.primaryCurrency)}/bulan
              </span>{' '}
              ({formatPercent(exposure.exposureRatioPct, 1)} dari pendapatan), pelemahan Rupiah sebesar 10% berpotensi menekan laba operasi sebesar{' '}
              <span className="font-mono font-medium text-red-700 tabular-nums">
                {formatIDR(dep10?.profitDeltaIdr ?? exposure.impactPer10PctDepIdr)}
              </span>{' '}
              per bulan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <RiskBadge level={forecast.riskLevel} prefix="Risiko Pasar" />
            <button
              type="button"
              onClick={onLaunchDemoAgent}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4" aria-hidden="true" />
              <span>Jalankan Analisis Agen AI</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Kurs Simulasi {market.pair}</span>
            <span>Harian</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              Rp {formatRate(market.currentRate)}
            </span>
            <span
              className={`text-xs font-mono font-medium tabular-nums ${
                market.dailyChangePct > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {formatPercent(market.dailyChangePct, 2, true)}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Diperbarui {formatDateId(market.updatedAt)} · Data Simulasi
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Proyeksi Volatilitas (30H)</span>
            <span>GARCH(1,1)</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {formatPercent(forecast.forecastVolatility30d, 2)}
            </span>
            <span className="text-xs font-mono text-slate-600 tabular-nums">
              7H: {formatPercent(forecast.forecastVolatility7d, 2)}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Volatilitas disetahunkan (bukan arah kurs)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Laba Operasi Bulanan</span>
            <span>Rasio Eksposur</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {formatIDR(exposure.operatingProfitIdr, true)}
            </span>
            <span className="text-xs font-mono text-slate-600 tabular-nums">
              {formatPercent(exposure.exposureRatioPct, 1)}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Margin operasi {formatPercent(exposure.operatingMarginPct, 1)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Skor Ketahanan Digital</span>
            <span>Skala 0–100</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono text-teal-700 tabular-nums">
              {resilience.overallScore} / 100
            </span>
            <span className="text-xs font-medium text-slate-700">
              Risiko {resilience.riskCategory}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Penilaian indikatif formula prototipe
          </p>
        </div>
      </section>

      {/* Main 2-Column Visual Analytics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Pergerakan Kurs {market.pair} (30 Hari Terakhir)
              </h3>
              <p className="text-xs text-slate-500">
                Data simulasi historis · Penutupan terakhir Rp {formatRate(market.currentRate)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('market')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Detail Pasar</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={recentHistory}>
                <defs>
                  <linearGradient id="overviewRateGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={['dataMin - 120', 'dataMax + 120']}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${(Number(v) / 1000).toFixed(1)}k`}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    `Rp ${formatRate(Number(value))}`,
                    'Kurs Simulasi',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#0D9488"
                  strokeWidth={2}
                  fill="url(#overviewRateGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Simulasi Laba Operasi per Skenario
              </h3>
              <p className="text-xs text-slate-500">
                Dalam juta Rupiah (Rp Jt) · Dihitung secara deterministik
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('exposure')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Uji Tekanan</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stressChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v} Jt`}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    `Rp ${Number(value).toFixed(1)} Juta`,
                    'Laba Operasi',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="laba" radius={[6, 6, 0, 0]}>
                  {stressChartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.isNegative ? '#D97706' : '#0F172A'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Actionable Workflow Strips: Approvals & Quick Modules */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <CheckSquare className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>Pusat Persetujuan (Human-in-the-Loop)</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {pendingApprovals.length > 0
                ? `Terdapat ${pendingApprovals.length} usulan tindakan dari Agen AI yang menunggu persetujuan Anda sebelum dieksekusi.`
                : 'Tidak ada tindakan tertunda. Usulan laporan dan peringatan dari Agen AI akan masuk ke antrean ini.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="inline-flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <span>Buka Pusat Persetujuan ({pendingApprovals.length})</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <TrendingUp className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Proyeksi Volatilitas &amp; Risiko</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tinjau interval kepercayaan statistik 68% dan 95% untuk horizon 7 hari dan 30 hari serta faktor pendorong volatilitas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('forecast')}
            className="inline-flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <span>Lihat Proyeksi Volatilitas</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>Notifikasi &amp; Laporan Risiko</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {unreadNotifs.length > 0
                ? `${unreadNotifs.length} pemberitahuan aktif: ${unreadNotifs[0].title}`
                : 'Lihat laporan risiko terstruktur yang telah disetujui dan ekspor ke format Markdown atau PDF.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Arsip Laporan Risiko</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
