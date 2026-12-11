import { classifyVolatilityRisk, getMarketSnapshot } from './marketData.ts';
import type {
  CurrencyCode,
  ForecastHorizon,
  VolatilityForecast,
  VolatilityForecastPoint,
} from './types.ts';

/**
 * Prototipe Mesin Peramalan Volatilitas (Model GARCH(1,1) / EWMA Hibrida)
 *
 * Penting: Modul ini memperkirakan besaran volatilitas dan rentang ketidakpastian
 * (interval kepercayaan), BUKAN memprediksi arah nilai tukar masa depan secara pasti.
 */
export function forecastVolatility(
  currency: CurrencyCode = 'USD',
  horizonDays: ForecastHorizon = 30
): VolatilityForecast {
  const snapshot = getMarketSnapshot(currency, 90);
  const returns = snapshot.history.slice(1).map((p) => p.logReturn);

  // Sample long-run variance
  const meanReturn = returns.reduce((a, b) => a + b, 0) / Math.max(1, returns.length);
  const longRunVariance =
    returns.reduce((acc, r) => acc + Math.pow(r - meanReturn, 2), 0) /
    Math.max(1, returns.length - 1);

  // GARCH(1,1) parameters: sigma_t^2 = omega + alpha * eps_{t-1}^2 + beta * sigma_{t-1}^2
  const alpha = 0.14;
  const beta = 0.81;
  const persistence = alpha + beta; // 0.95
  const omega = longRunVariance * (1 - persistence);

  let condVariance = longRunVariance;
  for (const r of returns) {
    const eps = r - meanReturn;
    condVariance = omega + alpha * eps * eps + beta * condVariance;
  }

  // Generate multi-step conditional variance forecast h = 1..30
  const maxHorizon = 30;
  const dailyVariances: number[] = [];
  let hVar = condVariance;
  for (let h = 1; h <= maxHorizon; h++) {
    hVar = omega + persistence * hVar;
    dailyVariances.push(hVar);
  }

  const avgDailyVar7 =
    dailyVariances.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
  const avgDailyVar30 =
    dailyVariances.slice(0, 30).reduce((a, b) => a + b, 0) / 30;

  const forecastVol7d = Number((Math.sqrt(avgDailyVar7) * Math.sqrt(252) * 100).toFixed(2));
  const forecastVol30d = Number((Math.sqrt(avgDailyVar30) * Math.sqrt(252) * 100).toFixed(2));
  const forecastVolHorizon = horizonDays === 7 ? forecastVol7d : forecastVol30d;
  const dailyVolPct = Number((Math.sqrt(dailyVariances[0]) * 100).toFixed(3));

  const series: VolatilityForecastPoint[] = [];
  const startDate = new Date(snapshot.updatedAt + 'T00:00:00Z');
  let cumulativeVar = 0;

  for (let d = 1; d <= horizonDays; d++) {
    cumulativeVar += dailyVariances[d - 1];
    const cumulativeStd = Math.sqrt(cumulativeVar);
    const pointDate = new Date(startDate);
    pointDate.setUTCDate(startDate.getUTCDate() + d);

    const dailyAnnVol = Math.sqrt(dailyVariances[d - 1]) * Math.sqrt(252) * 100;
    const mid = snapshot.currentRate;

    // Log-normal confidence bands around current spot rate (volatility cone, non-directional)
    const ci68Low = Math.round(mid * Math.exp(-1.0 * cumulativeStd));
    const ci68High = Math.round(mid * Math.exp(1.0 * cumulativeStd));
    const ci95Low = Math.round(mid * Math.exp(-1.96 * cumulativeStd));
    const ci95High = Math.round(mid * Math.exp(1.96 * cumulativeStd));

    series.push({
      dayOffset: d,
      date: pointDate.toISOString().slice(0, 10),
      forecastedVolatilityAnnualized: Number(dailyAnnVol.toFixed(2)),
      projectedRateMid: mid,
      ci68Low,
      ci68High,
      ci95Low,
      ci95High,
    });
  }

  const riskLevel = classifyVolatilityRisk(forecastVolHorizon);

  return {
    pair: snapshot.pair,
    horizonDays,
    modelName: 'GARCH(1,1) Prototipe (Data Simulasi)',
    isSimulated: true,
    historicalVolatilityAnnualized: snapshot.annualizedVolatility,
    forecastVolatility7d: forecastVol7d,
    forecastVolatility30d: forecastVol30d,
    forecastVolatilityHorizon: forecastVolHorizon,
    dailyVolatilityPct: dailyVolPct,
    riskLevel,
    confidenceNote:
      'Interval kepercayaan 68% (±1σ) dan 95% (±1,96σ) dihitung dari varians kondisional kumulatif GARCH(1,1) tanpa mengasumsikan arah tren kurs.',
    directionalDisclaimer:
      'Model ini meramalkan tingkat volatilitas (lebar fluktuasi risiko) pada data simulasi, bukan memprediksi nilai tukar pasti di masa depan.',
    factors: [
      {
        factor: 'Klaster Volatilitas Terbaru (Guncangan Harian)',
        weightLabel: 'α = 0,14',
        explanation:
          'Mengukur seberapa kuat fluktuasi harian terakhir mendorong lonjakan volatilitas jangka pendek dalam 7 hari ke depan.',
      },
      {
        factor: 'Persistensi Rezim Volatilitas',
        weightLabel: 'β = 0,81',
        explanation:
          'Persistensi tinggi (α + β = 0,95) menunjukkan periode ketidakpastian kurs cenderung bertahan beberapa minggu sebelum kembali ke rata-rata.',
      },
      {
        factor: 'Tekanan Suku Bunga & Indeks Dolar (Konteks Makro)',
        weightLabel: 'Faktor Latar',
        explanation:
          'Penguatan indeks dolar global dan selisih imbal hasil memengaruhi varians jangka panjang sebagai jangkar batas risiko.',
      },
    ],
    series,
  };
}
