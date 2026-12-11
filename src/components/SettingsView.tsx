import { useEffect, useState } from 'react';
import { Check, RotateCcw, Save, Trash2 } from 'lucide-react';
import { formatDateTimeId, formatIDR, formatRate } from '../lib/formatters.ts';
import type {
  ActivityLogEntry,
  AppSettings,
  CurrencyCode,
  ForecastHorizon,
  SavedScenario,
} from '../lib/types.ts';

interface SettingsViewProps {
  settings: AppSettings;
  scenarios: SavedScenario[];
  activityLogs: ActivityLogEntry[];
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onDeleteScenario: (id: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function SettingsView({
  settings,
  scenarios,
  activityLogs,
  onSaveSettings,
  onDeleteScenario,
  onResetDemo,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSavedBanner(null);
    try {
      await onSaveSettings(draft);
      setSavedBanner('Pengaturan platform berhasil diperbarui.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setSavedBanner(null);
    try {
      await onResetDemo();
      setSavedBanner('Data demonstrasi Startup Teknologi Digital dikembalikan ke kondisi awal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {savedBanner && (
        <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl flex items-center gap-2 text-xs text-teal-900">
          <Check className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
          <span>{savedBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Preferensi Analisis &amp; Peringatan Risiko
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Sesuaikan pasangan mata uang acuan, horizon peramalan standar, dan ambang batas peringatan dini.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-currency" className="block text-xs font-medium text-slate-700 mb-1">
                Pasangan Mata Uang Bawaan
              </label>
              <select
                id="set-currency"
                value={draft.activeCurrency}
                onChange={(e) =>
                  setDraft({ ...draft, activeCurrency: e.target.value as CurrencyCode })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="USD">USD/IDR</option>
                <option value="EUR">EUR/IDR</option>
                <option value="SGD">SGD/IDR</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-horizon" className="block text-xs font-medium text-slate-700 mb-1">
                Horizon Proyeksi Standar
              </label>
              <select
                id="set-horizon"
                value={draft.forecastHorizon}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    forecastHorizon: Number(e.target.value) as ForecastHorizon,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value={7}>7 Hari</option>
                <option value={30}>30 Hari</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-vol-threshold" className="block text-xs font-medium text-slate-700 mb-1">
                Ambang Peringatan Volatilitas (%)
              </label>
              <input
                id="set-vol-threshold"
                type="number"
                step={0.5}
                min={1}
                value={draft.alertVolatilityThresholdPct}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    alertVolatilityThresholdPct: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="set-min-res" className="block text-xs font-medium text-slate-700 mb-1">
                Batas Minimum Skor Ketahanan
              </label>
              <input
                id="set-min-res"
                type="number"
                min={10}
                max={95}
                value={draft.alertMinResilienceScore}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    alertMinResilienceScore: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-channel" className="block text-xs font-medium text-slate-700 mb-1">
              Kanal Pengiriman Notifikasi (Simulasi)
            </label>
            <input
              id="set-channel"
              type="text"
              value={draft.preferredNotificationChannel}
              onChange={(e) =>
                setDraft({ ...draft, preferredNotificationChannel: e.target.value })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Data Demo</span>
            </button>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        </form>

        {/* Saved Scenarios */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Skenario Uji Tekanan Tersimpan ({scenarios.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar skenario yang telah disetujui untuk perbandingan jangka panjang.
            </p>
          </div>

          {scenarios.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada skenario tersimpan.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {scenarios.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{s.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {s.currency}/IDR Rp {formatRate(s.scenarioRate)} · Laba{' '}
                      {formatIDR(s.operatingProfitIdr, true)} · Skor {s.resilienceScore}/100
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus skenario ${s.name}`}
                    onClick={() => onDeleteScenario(s.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Activity Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          Riwayat Aktivitas Sistem &amp; Agen
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 font-medium">Waktu</th>
                <th className="py-2 font-medium">Aktor</th>
                <th className="py-2 font-medium">Tindakan</th>
                <th className="py-2 font-medium">Detail</th>
                <th className="py-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activityLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {formatDateTimeId(log.timestamp)}
                  </td>
                  <td className="py-2 pr-3 font-medium text-slate-800 whitespace-nowrap">
                    {log.actor}
                  </td>
                  <td className="py-2 pr-3 font-medium text-slate-900">{log.action}</td>
                  <td className="py-2 pr-3 text-slate-600">{log.detail}</td>
                  <td className="py-2 text-right font-medium text-slate-700 whitespace-nowrap">
                    {log.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
