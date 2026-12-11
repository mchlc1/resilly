import { useState } from 'react';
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
import { AlertCircle } from 'lucide-react';
import { formatDateId, formatPercent, formatRate } from '../lib/formatters.ts';
import type { CurrencyCode, ForecastHorizon, MarketSnapshot } from '../lib/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface MarketIntelligenceViewProps {
  currency: CurrencyCode;
  horizon: ForecastHorizon;
  market: MarketSnapshot;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onChangeHorizon: (horizon: ForecastHorizon) => void;
}

export function MarketIntelligenceView({
  currency,
  horizon,
  market,
  onChangeCurrency,
  onChangeHorizon,
}: MarketIntelligenceViewProps) {
  const [windowDays, setWindowDays] = useState<30 | 60 | 90>(90);

  const chartSeries = market.history.slice(-windowDays).map((pt) => ({
    date: pt.date.slice(5),
    fullDate: pt.date,
    rate: pt.rate,
    dailyChangePct: pt.dailyChangePct,
    rollingVol: pt.rollingVolatility7d,
  }));

  const recentRows = [...market.history].reverse().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Simulated Data Transparency Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-xs text-amber-900 leading-relaxed">
          <span className="font-semibold">Label Data Simulasi:</span> Seluruh data kurs historis dan indikator makroekonomi pada tampilan ini merupakan data sintetis terkalibrasi (bukan umpan pasar waktu nyata/real-time market feed) untuk demonstrasi prototipe ResiliSense.
        </p>
      </div>

      {/* Controls Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span>Intelijen Pasar Valuta Asing</span>
            <span aria-hidden="true">·</span>
            <span>{market.dataSourceLabel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {market.pair} · Rp {formatRate(market.currentRate)}
            </h2>
            <span
              className={`text-sm font-mono font-medium tabular-nums ${
                market.dailyChangePct >= 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {formatPercent(market.dailyChangePct, 2, true)} (1H)
            </span>
            <RiskBadge level={market.riskLevel} prefix="Risiko" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Pilih Mata Uang">
            {(['USD', 'EUR', 'SGD'] as CurrencyCode[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeCurrency(c)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currency === c
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c}/IDR
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Horizon Proyeksi">
            {([7, 30] as ForecastHorizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onChangeHorizon(h)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  horizon === h
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Horizon {h} Hari
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Metrics Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Penutupan Sebelumnya</div>
          <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
            Rp {formatRate(market.previousClose)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Perubahan Harian</div>
          <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
            {formatPercent(market.dailyChangePct, 2, true)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Volatilitas Historis (30H)</div>
          <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
            {formatPercent(market.historicalVolatility30d, 2)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Volatilitas Disetahunkan</div>
          <div className="mt-1 text-xl font-semibold font-mono text-teal-700 tabular-nums">
            {formatPercent(market.annualizedVolatility, 2)}
          </div>
        </div>
      </section>

      {/* Historical Chart + Daily % Change */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Grafik Kurs Historis {market.pair} (Simulasi)
              </h3>
              <p className="text-xs text-slate-500">
                Menampilkan {windowDays} hari terakhir · Horizon aktif {horizon} hari
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {([30, 60, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setWindowDays(d)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    windowDays === d
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d}H
                </button>
              ))}
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries}>
                <defs>
                  <linearGradient id="marketRateGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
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
                  domain={['dataMin - 150', 'dataMax + 150']}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => formatRate(Number(v))}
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
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="url(#marketRateGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Perubahan Persentase Harian
            </h3>
            <p className="text-xs text-slate-500">
              Fluktuasi harian (%) menunjukkan klaster volatilitas
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries.slice(-30)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    formatPercent(Number(value), 2, true),
                    'Perubahan Harian',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="dailyChangePct" radius={[3, 3, 0, 0]}>
                  {chartSeries.slice(-30).map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.dailyChangePct >= 0 ? '#D97706' : '#0D9488'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Macro Economic Indicators & Daily Log Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            Ringkasan Indikator Ekonomi (Simulasi)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Konteks makro yang memengaruhi volatilitas nilai tukar domestik
          </p>
          <div className="divide-y divide-slate-100">
            {market.indicators.map((ind) => (
              <div key={ind.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-900">{ind.name}</div>
                  <div className="text-xs text-slate-500">
                    {ind.sourceLabel} · Dampak: {ind.impact}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                    {ind.value}
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    {ind.change}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            Catatan Kurs Harian Terbaru (10 Hari)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Data historis simulasi dengan perhitungan volatilitas bergulir 7 hari
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">Tanggal</th>
                  <th className="py-2 font-medium text-right">Kurs ({market.pair})</th>
                  <th className="py-2 font-medium text-right">Perubahan</th>
                  <th className="py-2 font-medium text-right">Vol. 7H (Ann.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentRows.map((row) => (
                  <tr key={row.date} className="hover:bg-slate-50">
                    <td className="py-2.5 text-slate-700">{formatDateId(row.date)}</td>
                    <td className="py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      Rp {formatRate(row.rate)}
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono tabular-nums ${
                        row.dailyChangePct > 0
                          ? 'text-amber-700'
                          : row.dailyChangePct < 0
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {formatPercent(row.dailyChangePct, 2, true)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatPercent(row.rollingVolatility7d, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
