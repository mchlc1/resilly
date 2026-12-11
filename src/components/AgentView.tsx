import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { formatIDR, formatPercent, formatRate } from '../lib/formatters.ts';
import type { AgentRunResult } from '../lib/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface AgentViewProps {
  lastRun: AgentRunResult | null;
  running: boolean;
  error: string | null;
  initialPrompt: string;
  onRunAgent: (prompt: string) => Promise<void>;
  onGoToApprovals: () => void;
}

const DEMO_PROMPTS = [
  'Analisis ketahanan bisnis saya jika rupiah terdepresiasi sebesar 5% dan 10%.',
  'Periksa proyeksi volatilitas USD/IDR 30 hari ke depan dan siapkan draf laporan risiko untuk persetujuan.',
  'Jika rupiah melemah hingga 15%, bagaimana dampak ke laba operasi saya dan apakah perlu notifikasi peringatan?',
];

function renderFormattedCommentary(markdown: string) {
  const lines = markdown.split('\n');
  return (
    <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-sm font-semibold text-slate-900 pt-2">
              {line.replace(/^###\s+/, '').replace(/\*\*/g, '')}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="text-base font-semibold text-slate-900 pt-3">
              {line.replace(/^##\s+/, '').replace(/\*\*/g, '')}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h3 key={idx} className="text-base font-bold text-slate-900 pt-3">
              {line.replace(/^#\s+/, '').replace(/\*\*/g, '')}
            </h3>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          const clean = line.slice(2).replace(/\*\*(.*?)\*\*/g, '$1');
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-teal-700 mt-1 text-xs" aria-hidden="true">
                •
              </span>
              <span>{clean}</span>
            </div>
          );
        }
        const cleaned = line.replace(/\*\*(.*?)\*\*/g, '$1');
        return <p key={idx}>{cleaned}</p>;
      })}
    </div>
  );
}

export function AgentView({
  lastRun,
  running,
  error,
  initialPrompt,
  onRunAgent,
  onGoToApprovals,
}: AgentViewProps) {
  const [prompt, setPrompt] = useState(
    initialPrompt || DEMO_PROMPTS[0]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || running) return;
    await onRunAgent(prompt.trim());
  };

  return (
    <div className="space-y-6">
      {/* Prompt Input & Quick Demo Scenarios */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Agen Intelijen ResiliSense (Orkestrasi Multi-Langkah)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Agen memecah instruksi Anda, memanggil alat analisis pasar, peramalan GARCH(1,1), kalkulator eksposur, uji tekanan, skor ketahanan, lalu mengajukan persetujuan manusia.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="agent-prompt-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Instruksi Analisis Bahasa Alami
            </label>
            <textarea
              id="agent-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Analisis ketahanan bisnis saya jika rupiah terdepresiasi sebesar 5% dan 10%."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Contoh Cepat:</span>
              {DEMO_PROMPTS.map((demo, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={running}
                  onClick={() => setPrompt(demo)}
                  className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer text-left"
                >
                  Skenario {idx + 1}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={running || !prompt.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Agen Sedang Menganalisis...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Jalankan Alur Agen AI</span>
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="p-3.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
            <span className="font-semibold">Gagal menjalankan Agen AI:</span> {error}
          </div>
        )}
      </section>

      {/* Running Skeleton / Progress */}
      {running && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Loader2 className="w-4 h-4 animate-spin text-teal-700" aria-hidden="true" />
            <span>Mengeksekusi Pemanggilan Alat Berurutan...</span>
          </div>
          <p className="text-xs text-slate-500">
            Model Gemini sedang merencanakan tugas, memanggil fungsi pasar &amp; finansial server, serta menyiapkan usulan persetujuan manusia.
          </p>
        </section>
      )}

      {/* Results: Agent Activity Panel + Findings */}
      {lastRun && !running && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Visible Agent Activity Panel */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <h3 className="text-base font-semibold text-slate-900">
                  Panel Aktivitas Agen ({lastRun.steps.length} Langkah)
                </h3>
              </div>
              <span className="text-xs text-slate-500 font-mono">Eksekusi Nyata</span>
            </div>

            <div className="divide-y divide-slate-100">
              {lastRun.steps.map((step, idx) => {
                const isPendingApproval = step.status === 'awaiting_approval';
                const isFailed = step.status === 'failed';
                return (
                  <div key={step.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-900">
                        {idx + 1}. {step.taskName}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          isPendingApproval
                            ? 'text-amber-700'
                            : isFailed
                              ? 'text-red-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {isPendingApproval ? (
                          <Clock className="w-3 h-3" aria-hidden="true" />
                        ) : isFailed ? (
                          <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>
                          {isPendingApproval
                            ? 'Menunggu Persetujuan'
                            : isFailed
                              ? 'Gagal'
                              : 'Selesai'}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                      <span className="px-1.5 py-0.5 bg-slate-100 text-slate-800 rounded">
                        {step.toolName}()
                      </span>
                      <span>{step.durationMs} ms</span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {step.resultSummary}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Synthesized Findings + Human-in-the-Loop Gate */}
          <section className="lg:col-span-7 space-y-6">
            {lastRun.queuedApprovalsCount > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-amber-950">
                    {lastRun.queuedApprovalsCount} Tindakan Menunggu Persetujuan Manusia
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Agen telah menyiapkan draf Laporan Risiko dan/atau Notifikasi, namun tidak mengeksekusinya sebelum Anda menyetujui di Pusat Persetujuan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoToApprovals}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Tinjau di Pusat Persetujuan</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Quantitative Snapshot from Agent Tool Outputs */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Ringkasan Kuantitatif Hasil Eksekusi Alat
                </h3>
                <RiskBadge level={lastRun.structuredSummary.riskLevel} prefix="Risiko" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[11px] text-slate-500">Kurs Acuan</div>
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    Rp {formatRate(lastRun.structuredSummary.currentRate)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[11px] text-slate-500">Volatilitas 7H / 30H</div>
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {formatPercent(lastRun.structuredSummary.forecastVol7d, 1)} /{' '}
                    {formatPercent(lastRun.structuredSummary.forecastVol30d, 1)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[11px] text-slate-500">Rasio Eksposur</div>
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {formatPercent(lastRun.structuredSummary.exposureRatioPct, 1)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[11px] text-slate-500">Skor Ketahanan</div>
                  <div className="text-sm font-mono font-semibold text-teal-700 tabular-nums mt-0.5">
                    {lastRun.structuredSummary.resilienceScore} / 100
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto pt-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 font-medium">Skenario Uji Tekanan</th>
                      <th className="py-2 font-medium text-right">Kurs</th>
                      <th className="py-2 font-medium text-right">Laba Operasi</th>
                      <th className="py-2 font-medium text-right">Dampak Laba</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lastRun.structuredSummary.stressComparison.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 font-medium text-slate-800">{s.name}</td>
                        <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                          Rp {formatRate(s.scenarioRate)}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatIDR(s.operatingProfitIdr, true)}
                        </td>
                        <td
                          className={`py-2 text-right font-mono tabular-nums ${
                            s.profitDeltaIdr < 0
                              ? 'text-red-700'
                              : s.profitDeltaIdr > 0
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {s.profitDeltaIdr === 0 ? '—' : formatIDR(s.profitDeltaIdr, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Synthesized Agent Interpretation */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
                <Bot className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <span>Interpretasi &amp; Rekomendasi Agen AI</span>
              </div>
              {renderFormattedCommentary(lastRun.finalAnswerMarkdown)}
            </div>
          </section>
        </div>
      )}

      {!lastRun && !running && (
        <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <Bot className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">
            Siap Menjalankan Analisis Multi-Langkah
          </h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            Klik tombol &ldquo;Jalankan Alur Agen AI&rdquo; di atas untuk memulai orkestrasi Gemini function calling pada profil bisnis Startup Teknologi Digital Anda.
          </p>
        </section>
      )}
    </div>
  );
}
