import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import { formatPercent, formatRate } from '../lib/formatters.ts';
import type { ForecastHorizon, MarketSnapshot, VolatilityForecast } from '../lib/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface VolatilityForecastViewProps {
  market: MarketSnapshot;
  forecast: VolatilityForecast;
  horizon: ForecastHorizon;
  onChangeHorizon: (horizon: ForecastHorizon) => void;
}

export function VolatilityForecastView({
  market,
  forecast,
  horizon,
  onChangeHorizon,
}: VolatilityForecastViewProps) {
  // Combine last 21 days of historical rates with forecast confidence cone
  const histSlice = market.history.slice(-21).map((h) => ({
    label: h.date.slice(5),
    historicalRate: h.rate,
    projectedMid: null as number | null,
    ci68Range: null as [number, number] | null,
    ci95Range: null as [number, number] | null,
    ci68Low: null as number | null,
    ci68High: null as number | null,
    ci95Low: null as number | null,
    ci95High: null as number | null,
    volatility: h.rollingVolatility7d,
  }));

  const bridgePoint = {
    label: market.updatedAt.slice(5),
    historicalRate: market.currentRate,
    projectedMid: market.currentRate,
    ci68Range: [market.currentRate, market.currentRate] as [number, number],
    ci95Range: [market.currentRate, market.currentRate] as [number, number],
    ci68Low: market.currentRate,
    ci68High: market.currentRate,
    ci95Low: market.currentRate,
    ci95High: market.currentRate,
    volatility: forecast.historicalVolatilityAnnualized,
  };

  const forecastSlice = forecast.series.map((p) => ({
    label: `H+${p.dayOffset}`,
    historicalRate: null as number | null,
    projectedMid: p.projectedRateMid,
    ci68Range: [p.ci68Low, p.ci68High] as [number, number],
    ci95Range: [p.ci95Low, p.ci95High] as [number, number],
    ci68Low: p.ci68Low,
    ci68High: p.ci68High,
    ci95Low: p.ci95Low,
    ci95High: p.ci95High,
    volatility: p.forecastedVolatilityAnnualized,
  }));

  const combinedData = [...histSlice.slice(0, -1), bridgePoint, ...forecastSlice];
  const lastForecast = forecast.series[forecast.series.length - 1];

  return (
    <div className="space-y-6">
      {/* Methodological Distinction Callout */}
      <div className="bg-slate-900 text-slate-100 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2 text-xs text-teal-300 font-medium">
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{forecast.modelName}</span>
          </div>
          <h2 className="text-lg font-semibold text-white">
            Peramalan Volatilitas Bukan Prediksi Arah Nilai Tukar Pasti
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            {forecast.directionalDisclaimer} {forecast.confidenceNote}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg shrink-0 self-start">
          {([7, 30] as ForecastHorizon[]).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => onChangeHorizon(h)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                horizon === h
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Proyeksi {h} Hari
            </button>
          ))}
        </div>
      </div>

      {/* Volatility Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Volatilitas Historis (Ann.)</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
            {formatPercent(forecast.historicalVolatilityAnnualized, 2)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Basis 30 hari terakhir</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Proyeksi Volatilitas 7 Hari</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-blue-700 tabular-nums">
            {formatPercent(forecast.forecastVolatility7d, 2)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Sensitivitas jangka pendek</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Proyeksi Volatilitas 30 Hari</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-teal-700 tabular-nums">
            {formatPercent(forecast.forecastVolatility30d, 2)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Standar deviasi harian ~{formatPercent(forecast.dailyVolatilityPct, 2)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-2">Klasifikasi Risiko ({horizon}H)</div>
          <RiskBadge level={forecast.riskLevel} />
          {lastForecast && (
            <div className="mt-2 text-xs text-slate-600 font-mono tabular-nums">
              Rentang 95%: Rp {formatRate(lastForecast.ci95Low)} – Rp {formatRate(lastForecast.ci95High)}
            </div>
          )}
        </div>
      </section>

      {/* Main Volatility Fan Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Data Historis &amp; Pita Ketidakpastian Volatilitas ({forecast.pair})
            </h3>
            <p className="text-xs text-slate-500">
              Garis gelap: kurs historis simulasi · Pita teal/biru: interval kepercayaan 68% (±1σ) &amp; 95% (±1,96σ) pada horizon {horizon} hari
            </p>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={combinedData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatRate(Number(v))}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => {
                  const key = String(name);
                  if (Array.isArray(value)) {
                    const label =
                      key === 'ci95Range' ? 'Interval 95%' : 'Interval 68%';
                    return [
                      `Rp ${formatRate(Number(value[0]))} – Rp ${formatRate(Number(value[1]))}`,
                      label,
                    ];
                  }
                  const labels: Record<string, string> = {
                    historicalRate: 'Kurs Historis (Simulasi)',
                    projectedMid: 'Jangkar Kurs Spot',
                  };
                  return [`Rp ${formatRate(Number(value))}`, labels[key] || key];
                }}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="ci95Range"
                stroke="#0D9488"
                strokeWidth={1}
                strokeDasharray="4 4"
                fill="#14B8A6"
                fillOpacity={0.14}
                isAnimationActive={false}
                connectNulls={false}
              />
              <Area
                type="monotone"
                dataKey="ci68Range"
                stroke="#2563EB"
                strokeWidth={1}
                strokeDasharray="2 3"
                fill="#3B82F6"
                fillOpacity={0.18}
                isAnimationActive={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="projectedMid"
                stroke="#64748B"
                strokeDasharray="3 3"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="historicalRate"
                stroke="#0F172A"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Factors & Assumptions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          Faktor &amp; Asumsi di Balik Proyeksi Volatilitas
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Arsitektur modular memisahkan perhitungan statistik GARCH(1,1) dari model bahasa (LLM) sehingga angka proyeksi konsisten dan dapat direproduksi.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {forecast.factors.map((f) => (
            <div key={f.factor} className="border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">{f.factor}</h4>
                <span className="text-xs font-mono text-teal-700 font-medium whitespace-nowrap">
                  {f.weightLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{f.explanation}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
