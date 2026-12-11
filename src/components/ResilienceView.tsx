import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import type { ResilienceScoreResult } from '../lib/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface ResilienceViewProps {
  resilience: ResilienceScoreResult;
}

export function ResilienceView({ resilience }: ResilienceViewProps) {
  const scoreColor =
    resilience.overallScore >= 75
      ? 'text-emerald-700'
      : resilience.overallScore >= 55
        ? 'text-amber-700'
        : 'text-red-700';

  const barColor = (score: number) => {
    if (score >= 70) return 'bg-emerald-600';
    if (score >= 45) return 'bg-amber-500';
    return 'bg-red-600';
  };

  return (
    <div className="space-y-6">
      {/* Prototype Assessment Disclaimer */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-xs text-slate-700 leading-relaxed">
          <span className="font-semibold">Penjelasan Metodologi:</span> {resilience.prototypeDisclaimer}
        </p>
      </div>

      {/* Overall Resilience Score Hero */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs text-slate-500">
            Penilaian Ketahanan Ekonomi Digital · Formula Deterministik Transparan
          </div>
          <h2 className="text-xl font-semibold text-slate-900">
            Skor Ketahanan Bisnis Terhadap Volatilitas Nilai Tukar
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {resilience.formulaSummary}
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0 bg-slate-50 border border-slate-200 rounded-xl px-6 py-4">
          <div className="text-center">
            <div className="text-xs text-slate-500">Skor Total</div>
            <div className={`text-4xl font-bold font-mono tabular-nums ${scoreColor}`}>
              {resilience.overallScore}
            </div>
            <div className="text-[11px] text-slate-500">dari 100</div>
          </div>
          <div className="h-12 w-px bg-slate-200" aria-hidden="true" />
          <div className="space-y-1">
            <div className="text-xs text-slate-500">Kategori Risiko</div>
            <RiskBadge level={resilience.riskCategory} />
          </div>
        </div>
      </section>

      {/* Individual Indicators Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          Rincian Skor per Indikator (5 Pilar Ketahanan)
        </h3>
        <p className="text-xs text-slate-500 mb-5">
          Setiap indikator dihitung menggunakan metrik keuangan langsung tanpa intervensi penilaian subjektif AI.
        </p>

        <div className="divide-y divide-slate-200">
          {resilience.indicators.map((ind) => (
            <div key={ind.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-slate-900">{ind.name}</span>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    Bobot {ind.weightPct}% · {ind.rawMetricLabel}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-medium ${
                      ind.status === 'Baik'
                        ? 'text-emerald-700'
                        : ind.status === 'Perlu Perhatian'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {ind.status}
                  </span>
                  <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                    {ind.score}/100
                  </span>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    (+{ind.weightedContribution.toFixed(1)} poin)
                  </span>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor(ind.score)}`}
                  style={{ width: `${Math.min(100, Math.max(2, ind.score))}%` }}
                />
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{ind.explanation}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Vulnerabilities & Improvements */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              Kerentanan Utama Teridentifikasi
            </h3>
          </div>
          {resilience.vulnerabilities.length === 0 ? (
            <p className="text-xs text-slate-600">
              Tidak ditemukan kerentanan struktural kritis pada parameter saat ini.
            </p>
          ) : (
            <ul className="space-y-3">
              {resilience.vulnerabilities.map((v, idx) => (
                <li
                  key={idx}
                  className="text-xs text-slate-700 leading-relaxed p-3 bg-amber-50/60 border border-amber-200/80 rounded-lg"
                >
                  {v}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              Area Perbaikan &amp; Penguatan Ketahanan
            </h3>
          </div>
          <ul className="space-y-3">
            {resilience.improvements.map((imp, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-700 leading-relaxed p-3 bg-teal-50/50 border border-teal-200/80 rounded-lg flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{imp}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
