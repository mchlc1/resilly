import test from 'node:test';
import assert from 'node:assert/strict';
import { getMarketSnapshot } from './marketData.ts';
import { forecastVolatility } from './forecasting.ts';
import {
  calculateCurrencyExposure,
  runStressTests,
  validateBusinessProfile,
} from './financial.ts';
import { calculateResilienceScore } from './resilience.ts';
import { buildStructuredRiskReport, exportRiskReportToMarkdown } from './reportGenerator.ts';
import type { BusinessProfile } from './types.ts';

const DEMO_PROFILE: BusinessProfile = {
  id: 'demo-startup',
  businessName: 'Nusantara Cloud Labs',
  businessType: 'Startup Teknologi Digital',
  primaryCurrency: 'USD',
  monthlyRevenueIdr: 150_000_000,
  foreignIncomeFx: 0,
  monthlyForeignExpenseFx: 3_000,
  localOperationalExpenseIdr: 50_000_000,
  customExchangeRate: 16_000,
  useMarketRate: true,
  revenueStreamsCount: 2,
  cashReserveMonths: 4,
  updatedAt: '2026-12-10T00:00:00.000Z',
};

test('Market Data Service produces deterministic simulated USD/IDR snapshot closing at 16,000', () => {
  const usd = getMarketSnapshot('USD', 90);
  assert.equal(usd.pair, 'USD/IDR');
  assert.equal(usd.isSimulated, true);
  assert.equal(usd.currentRate, 16_000);
  assert.equal(usd.history.length, 90);
  assert.ok(usd.annualizedVolatility > 0);

  const eur = getMarketSnapshot('EUR', 60);
  assert.equal(eur.pair, 'EUR/IDR');
  assert.equal(eur.history.length, 60);
});

test('Forecasting Engine computes non-directional GARCH(1,1) volatility and ordered confidence intervals', () => {
  const forecast = forecastVolatility('USD', 30);
  assert.equal(forecast.horizonDays, 30);
  assert.equal(forecast.isSimulated, true);
  assert.equal(forecast.series.length, 30);
  assert.ok(forecast.forecastVolatility7d > 0);
  assert.ok(forecast.forecastVolatility30d > 0);
  assert.ok(forecast.directionalDisclaimer.includes('bukan'));

  const day30 = forecast.series[29];
  assert.ok(day30.ci95Low < day30.ci68Low);
  assert.ok(day30.ci68Low < day30.projectedRateMid);
  assert.ok(day30.projectedRateMid < day30.ci68High);
  assert.ok(day30.ci68High < day30.ci95High);
});

test('Financial Calculation Engine matches exact formulas on demonstration startup profile', () => {
  const exposure = calculateCurrencyExposure(DEMO_PROFILE, 16_000);
  assert.equal(exposure.foreignExpenseIdr, 48_000_000);
  assert.equal(exposure.totalExpenseIdr, 98_000_000);
  assert.equal(exposure.operatingProfitIdr, 52_000_000);
  assert.equal(exposure.netForeignExposureIdr, -48_000_000);
  assert.equal(exposure.exposureRatioPct, 32);
  assert.equal(exposure.impactPer5PctDepIdr, -2_400_000);
  assert.equal(exposure.impactPer10PctDepIdr, -4_800_000);

  const stress = runStressTests(DEMO_PROFILE, 16_000, {
    rateChangePct: 15,
    label: 'Simulasi Ekstrem 15%',
  });
  assert.equal(stress.length, 5);

  const dep5 = stress.find((s) => s.id === 'idr-depreciates-5');
  const dep10 = stress.find((s) => s.id === 'idr-depreciates-10');
  const app5 = stress.find((s) => s.id === 'idr-appreciates-5');

  assert.equal(dep5?.scenarioRate, 16_800);
  assert.equal(dep5?.operatingProfitIdr, 49_600_000);
  assert.equal(dep5?.profitDeltaIdr, -2_400_000);

  assert.equal(dep10?.scenarioRate, 17_600);
  assert.equal(dep10?.operatingProfitIdr, 47_200_000);
  assert.equal(dep10?.profitDeltaIdr, -4_800_000);

  assert.equal(app5?.scenarioRate, 15_200);
  assert.equal(app5?.operatingProfitIdr, 54_400_000);
  assert.equal(app5?.profitDeltaIdr, 2_400_000);
});

test('Financial validation rejects invalid negative inputs', () => {
  const errors = validateBusinessProfile({
    businessName: 'A',
    monthlyRevenueIdr: -10,
    foreignIncomeFx: 0,
    monthlyForeignExpenseFx: -5,
    localOperationalExpenseIdr: 0,
    customExchangeRate: 0,
  });
  assert.equal(errors.length, 4);
});

test('Resilience Scoring Engine yields reproducible weighted score and risk category', () => {
  const exposure = calculateCurrencyExposure(DEMO_PROFILE, 16_000);
  const forecast = forecastVolatility('USD', 30);
  const resilience = calculateResilienceScore(
    DEMO_PROFILE,
    exposure,
    forecast.forecastVolatility30d
  );
  assert.ok(resilience.overallScore >= 0 && resilience.overallScore <= 100);
  assert.equal(resilience.indicators.length, 5);
  assert.equal(
    resilience.indicators.reduce((sum, i) => sum + i.weightPct, 0),
    100
  );
  assert.ok(resilience.vulnerabilities.length >= 1);
  assert.ok(resilience.improvements.length >= 1);
});

test('Report Generator builds complete report and Markdown export', () => {
  const market = getMarketSnapshot('USD', 90);
  const forecast = forecastVolatility('USD', 30);
  const exposure = calculateCurrencyExposure(DEMO_PROFILE, market.currentRate);
  const stressTests = runStressTests(DEMO_PROFILE, market.currentRate);
  const resilience = calculateResilienceScore(
    DEMO_PROFILE,
    exposure,
    forecast.forecastVolatility30d
  );

  const report = buildStructuredRiskReport({
    id: 'rep-test-1',
    title: 'Laporan Risiko Kurs Kuartal IV',
    approvedBy: 'Pengguna (CFO)',
    businessProfile: DEMO_PROFILE,
    marketSnapshot: market,
    volatilityForecast: forecast,
    exposureAnalysis: exposure,
    stressTests,
    resilienceScore: resilience,
  });

  const md = exportRiskReportToMarkdown(report);
  assert.ok(md.includes('Laporan Risiko Kurs Kuartal IV'));
  assert.ok(md.includes('Nusantara Cloud Labs'));
  assert.ok(md.includes('Skor Ketahanan Keseluruhan'));
});
