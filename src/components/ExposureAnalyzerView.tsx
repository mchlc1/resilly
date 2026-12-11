import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, Calculator, Check, Save } from 'lucide-react';
import { formatFX, formatIDR, formatPercent, formatRate } from '../lib/formatters.ts';
import type {
  BusinessProfile,
  CurrencyCode,
  ExposureAnalysis,
  ResilienceScoreResult,
  StressScenarioResult,
} from '../lib/types.ts';

interface ExposureAnalyzerViewProps {
  profile: BusinessProfile;
  marketRate: number;
  exposure: ExposureAnalysis;
  stressTests: StressScenarioResult[];
  resilience: ResilienceScoreResult;
  onSaveProfile: (next: BusinessProfile) => Promise<void>;
  onAnalyzeCustom: (
    draft: BusinessProfile,
    customPct?: number,
    customRate?: number
  ) => Promise<void>;
  onProposeSaveScenario: (scenario: StressScenarioResult) => Promise<void>;
}

export function ExposureAnalyzerView({
  profile,
  marketRate,
  exposure,
  stressTests,
  onSaveProfile,
  onAnalyzeCustom,
  onProposeSaveScenario,
}: ExposureAnalyzerViewProps) {
  const [draft, setDraft] = useState<BusinessProfile>(profile);
  const [customPctStr, setCustomPctStr] = useState<string>('15');
  const [customRateStr, setCustomRateStr] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const validateDraft = (): boolean => {
    if (!draft.businessName || draft.businessName.trim().length < 2) {
      setErrorMsg('Nama bisnis wajib diisi minimal 2 karakter.');
      return false;
    }
    if (
      draft.monthlyRevenueIdr < 0 ||
      draft.foreignIncomeFx < 0 ||
      draft.monthlyForeignExpenseFx < 0 ||
      draft.localOperationalExpenseIdr < 0 ||
      Number.isNaN(draft.monthlyRevenueIdr) ||
      Number.isNaN(draft.foreignIncomeFx) ||
      Number.isNaN(draft.monthlyForeignExpenseFx) ||
      Number.isNaN(draft.localOperationalExpenseIdr)
    ) {
      setErrorMsg('Seluruh nilai pendapatan dan biaya harus berupa angka non-negatif.');
      return false;
    }
    if (!draft.useMarketRate && (!draft.customExchangeRate || draft.customExchangeRate <= 0)) {
      setErrorMsg('Kurs acuan kustom harus lebih besar dari 0.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleRecalculate = async () => {
    if (!validateDraft()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const pct = customPctStr.trim() !== '' ? Number(customPctStr) : undefined;
      const rate = customRateStr.trim() !== '' ? Number(customRateStr) : undefined;
      await onAnalyzeCustom(draft, pct, rate);
      setStatusMsg('Perhitungan eksposur dan skenario uji tekanan diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghitung ulang eksposur.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!validateDraft()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await onSaveProfile(draft);
      setStatusMsg('Profil finansial bisnis berhasil disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  };

  const handleProposeScenario = async (scenario: StressScenarioResult) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await onProposeSaveScenario(scenario);
      setStatusMsg(
        `Skenario "${scenario.name}" diajukan ke Pusat Persetujuan untuk ditinjau sebelum disimpan.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengajukan skenario.');
    } finally {
      setBusy(false);
    }
  };

  const chartData = stressTests.map((s) => ({
    name: s.name.replace('Rupiah ', '').replace(' (Saat Ini)', ''),
    labaJuta: Number((s.operatingProfitIdr / 1_000_000).toFixed(2)),
    delta: s.profitDeltaIdr,
  }));

  const targetSaveScenario =
    stressTests.find((s) => s.id === 'custom-scenario') ??
    stressTests.find((s) => s.id === 'idr-depreciates-10') ??
    stressTests[0];

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Financial Input Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Profil Finansial &amp; Eksposur Bisnis
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Seluruh kalkulasi menggunakan formula deterministik di mesin perhitungan, bukan estimasi LLM.
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-business-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Bisnis
                </label>
                <input
                  id="exp-business-name"
                  type="text"
                  value={draft.businessName}
                  onChange={(e) => setDraft({ ...draft, businessName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label htmlFor="exp-business-type" className="block text-xs font-medium text-slate-700 mb-1">
                  Jenis Usaha
                </label>
                <input
                  id="exp-business-type"
                  type="text"
                  value={draft.businessType}
                  onChange={(e) => setDraft({ ...draft, businessType: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-currency" className="block text-xs font-medium text-slate-700 mb-1">
                  Mata Uang Asing Utama
                </label>
                <select
                  id="exp-currency"
                  value={draft.primaryCurrency}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      primaryCurrency: e.target.value as CurrencyCode,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="USD">USD (Dolar AS)</option>
                  <option value="EUR">EUR (Euro)</option>
                  <option value="SGD">SGD (Dolar Singapura)</option>
                </select>
              </div>
              <div>
                <label htmlFor="exp-rate" className="block text-xs font-medium text-slate-700 mb-1">
                  Kurs Acuan (IDR per {draft.primaryCurrency})
                </label>
                <input
                  id="exp-rate"
                  type="number"
                  min={1}
                  disabled={draft.useMarketRate}
                  value={draft.useMarketRate ? marketRate : draft.customExchangeRate}
                  onChange={(e) =>
                    setDraft({ ...draft, customExchangeRate: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.useMarketRate}
                onChange={(e) =>
                  setDraft({ ...draft, useMarketRate: e.target.checked })
                }
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span>Gunakan kurs pasar simulasi terkini (Rp {formatRate(marketRate)})</span>
            </label>

            <div>
              <label htmlFor="exp-rev-idr" className="block text-xs font-medium text-slate-700 mb-1">
                Pendapatan Bulanan (IDR)
              </label>
              <input
                id="exp-rev-idr"
                type="number"
                min={0}
                step={1000000}
                value={draft.monthlyRevenueIdr}
                onChange={(e) =>
                  setDraft({ ...draft, monthlyRevenueIdr: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-fx-inc" className="block text-xs font-medium text-slate-700 mb-1">
                  Pendapatan Valas ({draft.primaryCurrency}/bln)
                </label>
                <input
                  id="exp-fx-inc"
                  type="number"
                  min={0}
                  step={100}
                  value={draft.foreignIncomeFx}
                  onChange={(e) =>
                    setDraft({ ...draft, foreignIncomeFx: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label htmlFor="exp-fx-exp" className="block text-xs font-medium text-slate-700 mb-1">
                  Biaya Valas ({draft.primaryCurrency}/bln)
                </label>
                <input
                  id="exp-fx-exp"
                  type="number"
                  min={0}
                  step={100}
                  value={draft.monthlyForeignExpenseFx}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      monthlyForeignExpenseFx: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="exp-local-opex" className="block text-xs font-medium text-slate-700 mb-1">
                Biaya Operasional Lokal (IDR)
              </label>
              <input
                id="exp-local-opex"
                type="number"
                min={0}
                step={1000000}
                value={draft.localOperationalExpenseIdr}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    localOperationalExpenseIdr: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-streams" className="block text-xs font-medium text-slate-700 mb-1">
                  Sumber Pendapatan
                </label>
                <input
                  id="exp-streams"
                  type="number"
                  min={1}
                  max={10}
                  value={draft.revenueStreamsCount}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      revenueStreamsCount: Math.max(1, Number(e.target.value)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label htmlFor="exp-cash-months" className="block text-xs font-medium text-slate-700 mb-1">
                  Cadangan Kas (Bulan)
                </label>
                <input
                  id="exp-cash-months"
                  type="number"
                  min={0}
                  max={24}
                  value={draft.cashReserveMonths}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      cashReserveMonths: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="text-xs font-semibold text-slate-800">
                Parameter Skenario Kustom (Opsional)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="exp-custom-pct" className="block text-xs text-slate-600 mb-1">
                    Pelemahan Kurs (%)
                  </label>
                  <input
                    id="exp-custom-pct"
                    type="number"
                    step={0.5}
                    value={customPctStr}
                    onChange={(e) => {
                      setCustomPctStr(e.target.value);
                      if (e.target.value !== '') setCustomRateStr('');
                    }}
                    placeholder="Contoh: 15"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="exp-custom-rate" className="block text-xs text-slate-600 mb-1">
                    Atau Kurs Target (IDR)
                  </label>
                  <input
                    id="exp-custom-rate"
                    type="number"
                    min={0}
                    step={100}
                    value={customRateStr}
                    onChange={(e) => {
                      setCustomRateStr(e.target.value);
                      if (e.target.value !== '') setCustomPctStr('');
                    }}
                    placeholder="Contoh: 18500"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleRecalculate}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Calculator className="w-4 h-4" aria-hidden="true" />
                <span>Hitung Eksposur &amp; Uji Tekanan</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveProfile}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Profil</span>
              </button>
            </div>
          </div>
        </div>

        {/* Calculation Results & Stress Test Visualization */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Hasil Kalkulasi Eksposur Valuta Asing
                </h3>
                <p className="text-xs text-slate-500">
                  Kurs acuan aktif: Rp {formatRate(exposure.exchangeRateUsed)} / {exposure.primaryCurrency}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Biaya Valas dalam IDR</div>
                <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">
                  {formatIDR(exposure.foreignExpenseIdr)}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  {formatFX(exposure.foreignExpenseFx, exposure.primaryCurrency)}/bln
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Pendapatan Valas dalam IDR</div>
                <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">
                  {formatIDR(exposure.foreignIncomeIdr)}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  {formatFX(exposure.foreignIncomeFx, exposure.primaryCurrency)}/bln
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Eksposur Valas Bersih</div>
                <div
                  className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
                    exposure.netForeignExposureIdr < 0 ? 'text-amber-700' : 'text-teal-700'
                  }`}
                >
                  {formatIDR(exposure.netForeignExposureIdr)}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  Rasio: {formatPercent(exposure.exposureRatioPct, 1)}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Estimasi Laba Operasi</div>
                <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">
                  {formatIDR(exposure.operatingProfitIdr)}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  Margin {formatPercent(exposure.operatingMarginPct, 1)}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Sensitivitas +5% Kurs</div>
                <div className="mt-1 text-lg font-semibold font-mono text-amber-700 tabular-nums">
                  {formatIDR(exposure.impactPer5PctDepIdr)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Dampak laba bulanan</div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Sensitivitas +10% Kurs</div>
                <div className="mt-1 text-lg font-semibold font-mono text-red-700 tabular-nums">
                  {formatIDR(exposure.impactPer10PctDepIdr)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Dampak laba bulanan</div>
              </div>
            </div>
          </div>

          {/* Stress Test Comparison Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Perbandingan Skenario Uji Tekanan (Stress Testing)
                </h3>
                <p className="text-xs text-slate-500">
                  Dampak pergerakan kurs terhadap laba operasional bulanan (Rp Juta)
                </p>
              </div>
              {targetSaveScenario && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleProposeScenario(targetSaveScenario)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ajukan Simpan Skenario</span>
                </button>
              )}
            </div>

            <div className="h-64 w-full mb-5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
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
                      `Rp ${Number(value).toFixed(2)} Juta`,
                      'Laba Operasi',
                    ]}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="labaJuta" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.labaJuta <= 0
                            ? '#DC2626'
                            : entry.delta < 0
                              ? '#D97706'
                              : '#0D9488'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-medium">Skenario</th>
                    <th className="py-2 font-medium text-right">Kurs Simulasi</th>
                    <th className="py-2 font-medium text-right">Biaya Valas</th>
                    <th className="py-2 font-medium text-right">Laba Operasi</th>
                    <th className="py-2 font-medium text-right">Selisih Laba</th>
                    <th className="py-2 font-medium text-right">Kondisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stressTests.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">{s.name}</div>
                        <div className="text-[11px] text-slate-500">{s.description}</div>
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        Rp {formatRate(s.scenarioRate)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        {formatIDR(s.foreignExpenseIdr, true)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(s.operatingProfitIdr, true)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                          s.profitDeltaIdr < 0
                            ? 'text-red-700'
                            : s.profitDeltaIdr > 0
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {s.profitDeltaIdr === 0
                          ? '—'
                          : `${formatIDR(s.profitDeltaIdr, true)} (${formatPercent(s.profitDeltaPct, 1, true)})`}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            s.status === 'Kritis / Defisit'
                              ? 'text-red-700'
                              : s.status === 'Tertekan'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
