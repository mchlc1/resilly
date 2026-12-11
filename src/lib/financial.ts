import type {
  BusinessProfile,
  ExposureAnalysis,
  StressScenarioResult,
} from './types.ts';

export function resolveEffectiveRate(
  profile: BusinessProfile,
  marketRate: number
): number {
  if (!profile.useMarketRate && profile.customExchangeRate > 0) {
    return profile.customExchangeRate;
  }
  return marketRate > 0 ? marketRate : profile.customExchangeRate;
}

export function validateBusinessProfile(
  profile: Partial<BusinessProfile>
): string[] {
  const errors: string[] = [];
  if (!profile.businessName || profile.businessName.trim().length < 2) {
    errors.push('Nama bisnis wajib diisi minimal 2 karakter.');
  }
  if (
    typeof profile.monthlyRevenueIdr !== 'number' ||
    Number.isNaN(profile.monthlyRevenueIdr) ||
    profile.monthlyRevenueIdr < 0
  ) {
    errors.push('Pendapatan bulanan IDR tidak boleh negatif.');
  }
  if (
    typeof profile.foreignIncomeFx !== 'number' ||
    Number.isNaN(profile.foreignIncomeFx) ||
    profile.foreignIncomeFx < 0
  ) {
    errors.push('Pendapatan valuta asing tidak boleh negatif.');
  }
  if (
    typeof profile.monthlyForeignExpenseFx !== 'number' ||
    Number.isNaN(profile.monthlyForeignExpenseFx) ||
    profile.monthlyForeignExpenseFx < 0
  ) {
    errors.push('Biaya valuta asing bulanan tidak boleh negatif.');
  }
  if (
    typeof profile.localOperationalExpenseIdr !== 'number' ||
    Number.isNaN(profile.localOperationalExpenseIdr) ||
    profile.localOperationalExpenseIdr < 0
  ) {
    errors.push('Biaya operasional lokal tidak boleh negatif.');
  }
  if (
    typeof profile.customExchangeRate !== 'number' ||
    Number.isNaN(profile.customExchangeRate) ||
    profile.customExchangeRate <= 0
  ) {
    errors.push('Kurs acuan harus lebih besar dari 0.');
  }
  return errors;
}

export function calculateCurrencyExposure(
  profile: BusinessProfile,
  exchangeRate: number
): ExposureAnalysis {
  const rate = exchangeRate > 0 ? exchangeRate : profile.customExchangeRate;
  const foreignIncomeIdr = profile.foreignIncomeFx * rate;
  const totalRevenueIdr = profile.monthlyRevenueIdr + foreignIncomeIdr;

  const foreignExpenseIdr = profile.monthlyForeignExpenseFx * rate;
  const totalExpenseIdr = profile.localOperationalExpenseIdr + foreignExpenseIdr;

  // Net foreign currency position: positive = net FX earner, negative = net FX payer
  const netForeignExposureFx = profile.foreignIncomeFx - profile.monthlyForeignExpenseFx;
  const netForeignExposureIdr = netForeignExposureFx * rate;

  const operatingProfitIdr = totalRevenueIdr - totalExpenseIdr;
  const operatingMarginPct =
    totalRevenueIdr > 0 ? (operatingProfitIdr / totalRevenueIdr) * 100 : 0;

  // Exposure ratio: absolute net FX exposure relative to total revenue
  const exposureRatioPct =
    totalRevenueIdr > 0
      ? (Math.abs(netForeignExposureIdr) / totalRevenueIdr) * 100
      : 0;

  // Profit impact when IDR weakens by X% (FX rate rises by X%)
  const impactPer1PctDepIdr = netForeignExposureIdr * 0.01;
  const impactPer5PctDepIdr = netForeignExposureIdr * 0.05;
  const impactPer10PctDepIdr = netForeignExposureIdr * 0.1;

  return {
    exchangeRateUsed: Math.round(rate),
    primaryCurrency: profile.primaryCurrency,
    monthlyRevenueIdr: profile.monthlyRevenueIdr,
    foreignIncomeFx: profile.foreignIncomeFx,
    foreignIncomeIdr: Math.round(foreignIncomeIdr),
    totalRevenueIdr: Math.round(totalRevenueIdr),
    foreignExpenseFx: profile.monthlyForeignExpenseFx,
    foreignExpenseIdr: Math.round(foreignExpenseIdr),
    localOperationalExpenseIdr: profile.localOperationalExpenseIdr,
    totalExpenseIdr: Math.round(totalExpenseIdr),
    netForeignExposureFx: Number(netForeignExposureFx.toFixed(2)),
    netForeignExposureIdr: Math.round(netForeignExposureIdr),
    operatingProfitIdr: Math.round(operatingProfitIdr),
    operatingMarginPct: Number(operatingMarginPct.toFixed(2)),
    exposureRatioPct: Number(exposureRatioPct.toFixed(2)),
    impactPer1PctDepIdr: Math.round(impactPer1PctDepIdr),
    impactPer5PctDepIdr: Math.round(impactPer5PctDepIdr),
    impactPer10PctDepIdr: Math.round(impactPer10PctDepIdr),
  };
}

export function evaluateScenario(
  profile: BusinessProfile,
  baseExposure: ExposureAnalysis,
  opts: {
    id: string;
    name: string;
    description: string;
    rateChangePct?: number;
    customRate?: number;
  }
): StressScenarioResult {
  const baseRate = baseExposure.exchangeRateUsed;
  const scenarioRate =
    typeof opts.customRate === 'number' && opts.customRate > 0
      ? opts.customRate
      : baseRate * (1 + (opts.rateChangePct ?? 0) / 100);

  const effectivePct = ((scenarioRate - baseRate) / baseRate) * 100;

  const foreignIncomeIdr = profile.foreignIncomeFx * scenarioRate;
  const foreignExpenseIdr = profile.monthlyForeignExpenseFx * scenarioRate;
  const totalRevenueIdr = profile.monthlyRevenueIdr + foreignIncomeIdr;
  const totalExpenseIdr = profile.localOperationalExpenseIdr + foreignExpenseIdr;
  const operatingProfitIdr = totalRevenueIdr - totalExpenseIdr;
  const operatingMarginPct =
    totalRevenueIdr > 0 ? (operatingProfitIdr / totalRevenueIdr) * 100 : 0;

  const profitDeltaIdr = operatingProfitIdr - baseExposure.operatingProfitIdr;
  const profitDeltaPct =
    baseExposure.operatingProfitIdr !== 0
      ? (profitDeltaIdr / Math.abs(baseExposure.operatingProfitIdr)) * 100
      : 0;

  let status: StressScenarioResult['status'] = 'Surplus Sehat';
  if (operatingProfitIdr <= 0 || operatingMarginPct < 5) {
    status = 'Kritis / Defisit';
  } else if (operatingMarginPct < 20 || profitDeltaPct < -8) {
    status = 'Tertekan';
  }

  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    rateChangePct: Number(effectivePct.toFixed(2)),
    scenarioRate: Math.round(scenarioRate),
    foreignIncomeIdr: Math.round(foreignIncomeIdr),
    foreignExpenseIdr: Math.round(foreignExpenseIdr),
    totalRevenueIdr: Math.round(totalRevenueIdr),
    totalExpenseIdr: Math.round(totalExpenseIdr),
    operatingProfitIdr: Math.round(operatingProfitIdr),
    operatingMarginPct: Number(operatingMarginPct.toFixed(2)),
    profitDeltaIdr: Math.round(profitDeltaIdr),
    profitDeltaPct: Number(profitDeltaPct.toFixed(2)),
    status,
  };
}

export function runStressTests(
  profile: BusinessProfile,
  exchangeRate: number,
  customScenario?: { rateChangePct?: number; customRate?: number; label?: string }
): StressScenarioResult[] {
  const baseExposure = calculateCurrencyExposure(profile, exchangeRate);

  const scenarios: StressScenarioResult[] = [
    evaluateScenario(profile, baseExposure, {
      id: 'idr-appreciates-5',
      name: 'Rupiah Menguat 5%',
      description: 'Kurs turun 5% (apresiatoris terhadap biaya impor/valas)',
      rateChangePct: -5,
    }),
    evaluateScenario(profile, baseExposure, {
      id: 'baseline',
      name: 'Kondisi Dasar (Saat Ini)',
      description: 'Proyeksi arus kas bulanan pada kurs acuan berjalan',
      rateChangePct: 0,
    }),
    evaluateScenario(profile, baseExposure, {
      id: 'idr-depreciates-5',
      name: 'Rupiah Melemah 5%',
      description: 'Depresiasi moderat 5% (kenaikan beban kewajiban valas)',
      rateChangePct: 5,
    }),
    evaluateScenario(profile, baseExposure, {
      id: 'idr-depreciates-10',
      name: 'Rupiah Melemah 10%',
      description: 'Tekanan depresiasi berat 10% pada biaya operasional valas',
      rateChangePct: 10,
    }),
  ];

  if (
    customScenario &&
    ((typeof customScenario.customRate === 'number' && customScenario.customRate > 0) ||
      (typeof customScenario.rateChangePct === 'number' &&
        customScenario.rateChangePct !== 0))
  ) {
    scenarios.push(
      evaluateScenario(profile, baseExposure, {
        id: 'custom-scenario',
        name: customScenario.label || 'Skenario Kustom',
        description: 'Simulasi khusus sesuai parameter nilai tukar pilihan pengguna',
        rateChangePct: customScenario.rateChangePct,
        customRate: customScenario.customRate,
      })
    );
  }

  return scenarios;
}
