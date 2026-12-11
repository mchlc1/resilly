import { formatIDR, formatPercent } from './formatters.ts';
import type {
  BusinessProfile,
  ExposureAnalysis,
  ResilienceIndicatorScore,
  ResilienceScoreResult,
  RiskLevel,
} from './types.ts';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function indicatorStatus(score: number): ResilienceIndicatorScore['status'] {
  if (score >= 70) return 'Baik';
  if (score >= 45) return 'Perlu Perhatian';
  return 'Rentan';
}

export function classifyResilienceRisk(overallScore: number): RiskLevel {
  if (overallScore >= 75) return 'Rendah';
  if (overallScore >= 55) return 'Sedang';
  if (overallScore >= 35) return 'Tinggi';
  return 'Kritis';
}

/**
 * Formula Transparan Skor Ketahanan Ekonomi Digital (0-100):
 * - 25% Eksposur Valas Bersih terhadap Pendapatan
 * - 25% Margin Operasional Berjalan
 * - 20% Ketergantungan Biaya Operasional Valas
 * - 15% Kapasitas Penyerapan Kenaikan Biaya (Shock 10% Depresiasi)
 * - 15% Diversifikasi Pendapatan & Penyangga Kas
 */
export function calculateResilienceScore(
  profile: BusinessProfile,
  exposure: ExposureAnalysis,
  forecastVolatilityAnnualized = 8.5
): ResilienceScoreResult {
  const rev = Math.max(1, exposure.totalRevenueIdr);
  const totalExp = Math.max(1, exposure.totalExpenseIdr);

  // 1. Eksposur Valas Bersih (bobot 25%):
  // Jika eksposur negatif (net importer/pengguna valas) 0% -> 100 poin; >= 60% pendapatan -> 0 poin.
  // Jika net exporter (eksposur positif), risiko depresiasi lebih rendah, namun volatilitas tetap dinilai.
  const isNetFxPayer = exposure.netForeignExposureIdr < 0;
  const exposureScoreRaw = isNetFxPayer
    ? 100 - (exposure.exposureRatioPct / 60) * 100
    : 100 - (exposure.exposureRatioPct / 120) * 40;
  const exposureScore = Math.round(clamp(exposureScoreRaw, 0, 100));

  // 2. Margin Operasional (bobot 25%):
  // Margin >= 40% -> 100 poin; 0% -> 20 poin; <= -20% -> 0 poin
  const marginScoreRaw =
    exposure.operatingMarginPct >= 0
      ? 20 + (exposure.operatingMarginPct / 40) * 80
      : 20 + exposure.operatingMarginPct;
  const marginScore = Math.round(clamp(marginScoreRaw, 0, 100));

  // 3. Ketergantungan Biaya Valas (bobot 20%):
  // Proporsi biaya valas terhadap total biaya operasional
  const fxCostSharePct = (exposure.foreignExpenseIdr / totalExp) * 100;
  const fxDependenceScore = Math.round(clamp(100 - fxCostSharePct * 1.15, 0, 100));

  // 4. Kapasitas Penyerapan Biaya Tambahan pada Depresiasi 10% (bobot 15%):
  // Berapa % laba operasi yang tersisa setelah guncangan depresiasi 10% (dan faktor cadangan kas)
  const profitAfter10PctShock =
    exposure.operatingProfitIdr + exposure.impactPer10PctDepIdr;
  const shockBufferRatio =
    exposure.operatingProfitIdr > 0
      ? profitAfter10PctShock / exposure.operatingProfitIdr
      : 0;
  const shockBaseScore = clamp(shockBufferRatio * 80, 0, 80);
  const cashReserveBonus = clamp((profile.cashReserveMonths / 6) * 20, 0, 20);
  const absorptionScore = Math.round(clamp(shockBaseScore + cashReserveBonus, 0, 100));

  // 5. Diversifikasi Pendapatan & Lindung Nilai Alami (bobot 15%):
  const fxRevenueSharePct = (exposure.foreignIncomeIdr / rev) * 100;
  const naturalHedgeBonus =
    exposure.foreignExpenseIdr > 0
      ? Math.min(45, (exposure.foreignIncomeIdr / exposure.foreignExpenseIdr) * 45)
      : 35;
  const streamScore = clamp(((profile.revenueStreamsCount || 1) / 4) * 55, 10, 55);
  const diversificationScore = Math.round(
    clamp(streamScore + naturalHedgeBonus + (fxRevenueSharePct > 0 ? 5 : 0), 0, 100)
  );

  const indicators: ResilienceIndicatorScore[] = [
    {
      id: 'fx-exposure',
      name: 'Eksposur Valas Bersih',
      weightPct: 25,
      rawMetricLabel: `${formatPercent(exposure.exposureRatioPct, 1)} dari pendapatan`,
      score: exposureScore,
      maxScore: 100,
      weightedContribution: Number((exposureScore * 0.25).toFixed(2)),
      status: indicatorStatus(exposureScore),
      explanation: isNetFxPayer
        ? `Posisi valas bersih negatif (${formatIDR(exposure.netForeignExposureIdr, true)}/bln) membuat arus kas sensitif terhadap pelemahan Rupiah.`
        : `Posisi valas bersih seimbang atau positif sehingga risiko pelemahan Rupiah relatif terkendali.`,
    },
    {
      id: 'operating-margin',
      name: 'Margin Operasional',
      weightPct: 25,
      rawMetricLabel: formatPercent(exposure.operatingMarginPct, 1),
      score: marginScore,
      maxScore: 100,
      weightedContribution: Number((marginScore * 0.25).toFixed(2)),
      status: indicatorStatus(marginScore),
      explanation: `Margin berjalan ${formatPercent(exposure.operatingMarginPct, 1)} (${formatIDR(exposure.operatingProfitIdr, true)}/bln) menentukan ruang penyangga bisnis sebelum menyentuh titik impas.`,
    },
    {
      id: 'fx-cost-dependence',
      name: 'Ketergantungan Biaya Valas',
      weightPct: 20,
      rawMetricLabel: `${formatPercent(fxCostSharePct, 1)} dari total biaya`,
      score: fxDependenceScore,
      maxScore: 100,
      weightedContribution: Number((fxDependenceScore * 0.2).toFixed(2)),
      status: indicatorStatus(fxDependenceScore),
      explanation: `Sebesar ${formatPercent(fxCostSharePct, 1)} struktur biaya bergantung pada mata uang asing (${profile.primaryCurrency}).`,
    },
    {
      id: 'shock-absorption',
      name: 'Daya Serap Guncangan Biaya',
      weightPct: 15,
      rawMetricLabel: `Cadangan kas ${profile.cashReserveMonths ?? 3} bulan`,
      score: absorptionScore,
      maxScore: 100,
      weightedContribution: Number((absorptionScore * 0.15).toFixed(2)),
      status: indicatorStatus(absorptionScore),
      explanation: `Mengukur ketahanan laba operasi jika Rupiah melemah 10% (dampak ${formatIDR(exposure.impactPer10PctDepIdr, true)}) ditambah penyangga kas.`,
    },
    {
      id: 'revenue-diversification',
      name: 'Diversifikasi & Lindung Nilai Alami',
      weightPct: 15,
      rawMetricLabel: `${profile.revenueStreamsCount || 1} sumber pendapatan`,
      score: diversificationScore,
      maxScore: 100,
      weightedContribution: Number((diversificationScore * 0.15).toFixed(2)),
      status: indicatorStatus(diversificationScore),
      explanation:
        exposure.foreignIncomeIdr > 0
          ? 'Memiliki pemasukan valas yang membantu mengimbangi sebagian pengeluaran valas.'
          : 'Pendapatan 100% dalam IDR tanpa pemasukan valas sebagai pelindung alami (natural hedge).',
    },
  ];

  // Slight volatility regime adjustment (max -4 pts when volatility is extreme > 12%)
  const volPenalty =
    forecastVolatilityAnnualized > 12
      ? Math.min(4, (forecastVolatilityAnnualized - 12) * 0.8)
      : 0;

  const rawTotal = indicators.reduce((sum, item) => sum + item.weightedContribution, 0);
  const overallScore = Math.round(clamp(rawTotal - volPenalty, 0, 100));
  const riskCategory = classifyResilienceRisk(overallScore);

  const vulnerabilities: string[] = [];
  if (isNetFxPayer && exposure.exposureRatioPct >= 25) {
    vulnerabilities.push(
      `Ketimpangan mata uang: ${formatPercent(exposure.exposureRatioPct, 1)} pendapatan terekspos langsung pada kenaikan kurs ${profile.primaryCurrency}/IDR.`
    );
  }
  if (fxCostSharePct >= 35) {
    vulnerabilities.push(
      `Dominasi biaya ${profile.primaryCurrency} mencapai ${formatPercent(fxCostSharePct, 1)} dari total pengeluaran operasional (umumnya infrastruktur cloud/SaaS/lisensi luar negeri).`
    );
  }
  if (exposure.operatingMarginPct < 25) {
    vulnerabilities.push(
      `Margin operasional (${formatPercent(exposure.operatingMarginPct, 1)}) cukup tipis untuk menyerap lonjakan kurs mendadak di atas 10%.`
    );
  }
  if (exposure.foreignIncomeIdr === 0 && exposure.foreignExpenseIdr > 0) {
    vulnerabilities.push(
      'Tidak adanya pendapatan dalam valuta asing membuat bisnis menanggung 100% risiko pelemahan Rupiah tanpa lindung nilai alami.'
    );
  }

  const improvements: string[] = [];
  if (exposure.foreignIncomeIdr === 0 && exposure.foreignExpenseIdr > 0) {
    improvements.push(
      `Bangun pemasukan ${profile.primaryCurrency} secara bertahap (ekspor layanan atau klien global) minimal 20–30% dari tagihan ${profile.primaryCurrency} bulanan untuk menciptakan natural hedge.`
    );
  }
  if (fxCostSharePct >= 30) {
    improvements.push(
      'Evaluasi kontrak vendor cloud/SaaS agar sebagian tagihan dialihkan ke mata uang IDR atau gunakan skema committed-use discount tahunan.'
    );
  }
  improvements.push(
    `Sisihkan dana cadangan valas (${profile.primaryCurrency}) untuk 2–3 bulan kewajiban biaya tetap guna meredam lonjakan kurs jangka pendek.`
  );
  if (forecastVolatilityAnnualized >= 8) {
    improvements.push(
      'Terapkan klausul penyesuaian harga bertahap atau tinjau instrumen hedging berjangka sederhana jika volatilitas tahunan menembus 10%.'
    );
  }

  return {
    overallScore,
    riskCategory,
    prototypeDisclaimer:
      'Skor Ketahanan Ekonomi Digital ini merupakan penilaian indikatif berbasis formula prototipe deterministik, bukan peringkat kredit atau opini keuangan tersertifikasi.',
    formulaSummary:
      'Skor Total = 25% Eksposur Valas + 25% Margin Operasi + 20% Ketergantungan Biaya Valas + 15% Daya Serap Guncangan + 15% Diversifikasi (dikurangi penalti volatilitas ekstrem maks. 4 poin).',
    indicators,
    vulnerabilities,
    improvements,
  };
}
