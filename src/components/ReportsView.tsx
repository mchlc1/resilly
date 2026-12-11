import { useEffect, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import {
  formatDateTimeId,
  formatFX,
  formatIDR,
  formatPercent,
  formatRate,
} from '../lib/formatters.ts';
import { exportRiskReportToMarkdown } from '../lib/reportGenerator.ts';
import type { RiskReport } from '../lib/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface ReportsViewProps {
  reports: RiskReport[];
  onGoToAgent: () => void;
  onGoToApprovals: () => void;
}

export function ReportsView({
  reports,
  onGoToAgent,
  onGoToApprovals,
}: ReportsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    reports[0]?.id ?? null
  );

  useEffect(() => {
    if (reports.length > 0 && (!selectedId || !reports.some((r) => r.id === selectedId))) {
      setSelectedId(reports[0].id);
    }
  }, [reports, selectedId]);

  const activeReport = reports.find((r) => r.id === selectedId) ?? reports[0] ?? null;

  const handleDownloadMarkdown = (report: RiskReport) => {
    const md = exportRiskReportToMarkdown(report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.id}-laporan-risiko.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = (report: RiskReport) => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.id}-laporan-risiko.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (reports.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <FileText className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-slate-900">
            Belum Ada Laporan Risiko yang Disetujui
          </h2>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            Sesuai tata kelola Human-in-the-Loop, Agen AI hanya menyiapkan draf laporan. Laporan resmi muncul di sini setelah Anda menyetujuinya di Pusat Persetujuan.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToAgent}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Jalankan Analisis Agen AI
          </button>
          <button
            type="button"
            onClick={onGoToApprovals}
            className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Periksa Pusat Persetujuan
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Report Selector List */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <h2 className="text-sm font-semibold text-slate-900 px-1">
          Arsip Laporan Risiko ({reports.length})
        </h2>
        <div className="space-y-2">
          {reports.map((rep) => {
            const active = rep.id === activeReport?.id;
            return (
              <button
                key={rep.id}
                type="button"
                onClick={() => setSelectedId(rep.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-semibold line-clamp-2">{rep.title}</div>
                <div
                  className={`mt-1 text-[11px] flex items-center justify-between ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  <span>{formatDateTimeId(rep.createdAt)}</span>
                  <span className="font-mono tabular-nums">
                    Skor {rep.resilienceScore.overallScore}/100
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Report Detail */}
      {activeReport && (
        <article className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>ID: {activeReport.id}</span>
                <span aria-hidden="true">·</span>
                <span>Disetujui oleh: {activeReport.approvedBy}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDateTimeId(activeReport.createdAt)}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">{activeReport.title}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
              <button
                type="button"
                onClick={() => handleDownloadMarkdown(activeReport)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ekspor .MD</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadJson(activeReport)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ekspor JSON</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak / PDF</span>
              </button>
            </div>
          </div>

          {/* 1. Business Profile & Market Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="font-semibold text-slate-900">1. Profil Bisnis</div>
              <div>Nama: {activeReport.businessProfile.businessName}</div>
              <div>Sektor: {activeReport.businessProfile.businessType}</div>
              <div>
                Pendapatan Bulanan: {formatIDR(activeReport.businessProfile.monthlyRevenueIdr)}
              </div>
              <div>
                Biaya Valas:{' '}
                {formatFX(
                  activeReport.businessProfile.monthlyForeignExpenseFx,
                  activeReport.businessProfile.primaryCurrency
                )}
                /bln
              </div>
              <div>
                Opex Lokal: {formatIDR(activeReport.businessProfile.localOperationalExpenseIdr)}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">
                  2. Kurs &amp; Proyeksi Volatilitas
                </span>
                <RiskBadge level={activeReport.volatilityForecast.riskLevel} />
              </div>
              <div>
                Pasangan: {activeReport.marketSnapshot.pair} (Data Simulasi)
              </div>
              <div>
                Kurs Acuan: Rp {formatRate(activeReport.marketSnapshot.currentRate)} (
                {formatPercent(activeReport.marketSnapshot.dailyChangePct, 2, true)})
              </div>
              <div>
                Volatilitas 7H / 30H:{' '}
                {formatPercent(activeReport.volatilityForecast.forecastVolatility7d, 2)} /{' '}
                {formatPercent(activeReport.volatilityForecast.forecastVolatility30d, 2)}
              </div>
              <div>
                Skor Ketahanan:{' '}
                <span className="font-mono font-bold text-teal-700">
                  {activeReport.resilienceScore.overallScore}/100 (
                  {activeReport.resilienceScore.riskCategory})
                </span>
              </div>
            </div>
          </div>

          {/* 2. Financial Exposure */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              3. Eksposur Finansial &amp; Hasil Uji Tekanan
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Biaya Valas (IDR)</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {formatIDR(activeReport.exposureAnalysis.foreignExpenseIdr)}
                </div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Eksposur Bersih</div>
                <div className="font-mono font-semibold text-amber-700 mt-0.5">
                  {formatIDR(activeReport.exposureAnalysis.netForeignExposureIdr)}
                </div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Laba Operasional</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {formatIDR(activeReport.exposureAnalysis.operatingProfitIdr)}
                </div>
              </div>
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Rasio Eksposur</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">
                  {formatPercent(activeReport.exposureAnalysis.exposureRatioPct, 1)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-medium">Skenario</th>
                    <th className="py-2 font-medium text-right">Kurs</th>
                    <th className="py-2 font-medium text-right">Biaya Valas</th>
                    <th className="py-2 font-medium text-right">Laba Operasi</th>
                    <th className="py-2 font-medium text-right">Dampak Laba</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeReport.stressTests.map((st) => (
                    <tr key={st.id}>
                      <td className="py-2 font-medium text-slate-900">{st.name}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        Rp {formatRate(st.scenarioRate)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatIDR(st.foreignExpenseIdr)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-medium">
                        {formatIDR(st.operatingProfitIdr)}
                      </td>
                      <td
                        className={`py-2 text-right font-mono tabular-nums ${
                          st.profitDeltaIdr < 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {st.profitDeltaIdr === 0 ? '—' : formatIDR(st.profitDeltaIdr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Vulnerabilities & Mitigations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                4. Kerentanan Teridentifikasi
              </h3>
              <ul className="space-y-2 list-disc pl-4 text-slate-700 leading-relaxed">
                {activeReport.vulnerabilities.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                5. Rekomendasi Strategi Mitigasi
              </h3>
              <ul className="space-y-2 list-disc pl-4 text-slate-700 leading-relaxed">
                {activeReport.recommendedMitigations.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          {activeReport.agentCommentary && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900">
                6. Catatan Sintesis Agen AI
              </div>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                {activeReport.agentCommentary}
              </p>
            </div>
          )}

          {/* 4. Limitations & Assumptions */}
          <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Keterbatasan &amp; Asumsi Peramalan
            </h3>
            <ul className="space-y-1.5 list-disc pl-4 text-slate-600 leading-relaxed">
              {activeReport.limitationsAndAssumptions.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </div>
        </article>
      )}
    </div>
  );
}
