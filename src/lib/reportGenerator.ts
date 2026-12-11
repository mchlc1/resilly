import { formatDateId, formatFX, formatIDR, formatPercent, formatRate } from './formatters.ts';
import type {
  BusinessProfile,
  ExposureAnalysis,
  MarketSnapshot,
  ResilienceScoreResult,
  RiskReport,
  StressScenarioResult,
  VolatilityForecast,
} from './types.ts';

export function buildStructuredRiskReport(params: {
  id: string;
  title: string;
  approvedBy: string;
  businessProfile: BusinessProfile;
  marketSnapshot: MarketSnapshot;
  volatilityForecast: VolatilityForecast;
  exposureAnalysis: ExposureAnalysis;
  stressTests: StressScenarioResult[];
  resilienceScore: ResilienceScoreResult;
  agentCommentary?: string;
}): RiskReport {
  const {
    id,
    title,
    approvedBy,
    businessProfile,
    marketSnapshot,
    volatilityForecast,
    exposureAnalysis,
    stressTests,
    resilienceScore,
    agentCommentary,
  } = params;

  const limitationsAndAssumptions: string[] = [
    'Data kurs historis, indikator makroekonomi, dan proyeksi volatilitas dalam versi prototipe ini bersumber dari simulasi deterministik dan bukan data pasar langsung (real-time market feed).',
    'Model GARCH(1,1) memperkirakan besaran volatilitas dan interval kepercayaan statistik, bukan memprediksi arah pergerakan nilai tukar secara pasti.',
    'Analisis eksposur mengasumsikan struktur pendapatan dan biaya bulanan bersifat konstan selama periode simulasi serta belum memperhitungkan pajak atau biaya transaksi lindung nilai.',
    'Skor Ketahanan Ekonomi Digital (0–100) merupakan indikator diagnostik internal berbasis formula bobot prototipe dan bukan peringkat keuangan resmi.',
  ];

  return {
    id,
    title,
    createdAt: new Date().toISOString(),
    approvedBy,
    businessProfile,
    marketSnapshot: {
      pair: marketSnapshot.pair,
      currentRate: marketSnapshot.currentRate,
      dailyChangePct: marketSnapshot.dailyChangePct,
      historicalVolatility30d: marketSnapshot.historicalVolatility30d,
      riskLevel: marketSnapshot.riskLevel,
      isSimulated: marketSnapshot.isSimulated,
    },
    volatilityForecast,
    exposureAnalysis,
    stressTests,
    resilienceScore,
    vulnerabilities: resilienceScore.vulnerabilities,
    recommendedMitigations: resilienceScore.improvements,
    limitationsAndAssumptions,
    agentCommentary,
  };
}

export function exportRiskReportToMarkdown(report: RiskReport): string {
  const p = report.businessProfile;
  const e = report.exposureAnalysis;
  const f = report.volatilityForecast;
  const r = report.resilienceScore;

  const stressLines = report.stressTests
    .map(
      (s) =>
        `| ${s.name} | Rp ${formatRate(s.scenarioRate)} | ${formatIDR(s.foreignExpenseIdr)} | ${formatIDR(s.operatingProfitIdr)} | ${formatIDR(s.profitDeltaIdr)} (${formatPercent(s.profitDeltaPct, 1, true)}) | ${s.status} |`
    )
    .join('\n');

  const indicatorLines = r.indicators
    .map(
      (ind) =>
        `- **${ind.name}** (Bobot ${ind.weightPct}%): **${ind.score}/100** (${ind.status}) — ${ind.rawMetricLabel}. ${ind.explanation}`
    )
    .join('\n');

  return `# ${report.title}

**ID Laporan:** ${report.id}
**Tanggal Dibuat:** ${formatDateId(report.createdAt)}
**Disetujui Oleh:** ${report.approvedBy}

> **Catatan Data:** ${report.marketSnapshot.isSimulated ? 'Menggunakan data pasar simulasi (prototipe).' : 'Data pasar.'} ${r.prototypeDisclaimer}

---

## 1. Profil Bisnis
- **Nama Bisnis:** ${p.businessName}
- **Jenis Usaha:** ${p.businessType}
- **Mata Uang Asing Utama:** ${p.primaryCurrency}
- **Pendapatan Bulanan (IDR):** ${formatIDR(p.monthlyRevenueIdr)}
- **Pendapatan Valas (${p.primaryCurrency}):** ${formatFX(p.foreignIncomeFx, p.primaryCurrency)}
- **Biaya Valas Bulanan (${p.primaryCurrency}):** ${formatFX(p.monthlyForeignExpenseFx, p.primaryCurrency)}
- **Biaya Operasional Lokal (IDR):** ${formatIDR(p.localOperationalExpenseIdr)}

## 2. Kondisi Pasar & Proyeksi Volatilitas (${report.marketSnapshot.pair})
- **Kurs Saat Ini:** Rp ${formatRate(report.marketSnapshot.currentRate)} / ${p.primaryCurrency} (Perubahan Harian: ${formatPercent(report.marketSnapshot.dailyChangePct, 2, true)})
- **Volatilitas Historis (30H disetahunkan):** ${formatPercent(f.historicalVolatilityAnnualized, 2)}
- **Proyeksi Volatilitas 7 Hari:** ${formatPercent(f.forecastVolatility7d, 2)}
- **Proyeksi Volatilitas 30 Hari:** ${formatPercent(f.forecastVolatility30d, 2)}
- **Klasifikasi Risiko Pasar:** ${f.riskLevel}

## 3. Eksposur Finansial Berjalan
- **Total Pendapatan:** ${formatIDR(e.totalRevenueIdr)}
- **Biaya Valas dalam IDR:** ${formatIDR(e.foreignExpenseIdr)}
- **Total Pengeluaran:** ${formatIDR(e.totalExpenseIdr)}
- **Eksposur Valas Bersih:** ${formatFX(e.netForeignExposureFx, p.primaryCurrency)} (${formatIDR(e.netForeignExposureIdr)})
- **Estimasi Laba Operasional:** ${formatIDR(e.operatingProfitIdr)} (Margin ${formatPercent(e.operatingMarginPct, 1)})
- **Rasio Eksposur terhadap Pendapatan:** ${formatPercent(e.exposureRatioPct, 1)}

## 4. Hasil Uji Tekanan (Stress Testing)
| Skenario | Kurs Simulasi | Biaya Valas (IDR) | Laba Operasi | Dampak Laba | Status |
|---|---:|---:|---:|---:|---|
${stressLines}

## 5. Penilaian Ketahanan Ekonomi Digital
- **Skor Ketahanan Keseluruhan:** **${r.overallScore} / 100** (Risiko: **${r.riskCategory}**)
- **Formula:** ${r.formulaSummary}

${indicatorLines}

## 6. Kerentanan Teridentifikasi
${report.vulnerabilities.map((v) => `- ${v}`).join('\n') || '- Tidak ada kerentanan kritis terdeteksi.'}

## 7. Rekomendasi Strategi Mitigasi
${report.recommendedMitigations.map((m) => `- ${m}`).join('\n')}

${report.agentCommentary ? `## 8. Ringkasan Analisis Agen AI\n${report.agentCommentary}\n` : ''}
## Keterbatasan & Asumsi Model
${report.limitationsAndAssumptions.map((l) => `- ${l}`).join('\n')}
`;
}
