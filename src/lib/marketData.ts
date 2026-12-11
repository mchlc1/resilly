import type {
  CurrencyCode,
  EconomicIndicator,
  HistoricalRatePoint,
  MarketSnapshot,
  RiskLevel,
} from './types.ts';

interface CurrencySeedConfig {
  pair: string;
  baseRate: number;
  targetEndRate: number;
  baseDailyVol: number;
  seed: number;
}

const CURRENCY_CONFIGS: Record<CurrencyCode, CurrencySeedConfig> = {
  USD: {
    pair: 'USD/IDR',
    baseRate: 15640,
    targetEndRate: 16000,
    baseDailyVol: 0.0048,
    seed: 137,
  },
  EUR: {
    pair: 'EUR/IDR',
    baseRate: 16920,
    targetEndRate: 17280,
    baseDailyVol: 0.0054,
    seed: 251,
  },
  SGD: {
    pair: 'SGD/IDR',
    baseRate: 11710,
    targetEndRate: 11960,
    baseDailyVol: 0.0036,
    seed: 389,
  },
};

function pseudoRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

export function classifyVolatilityRisk(annualizedVolPct: number): RiskLevel {
  if (annualizedVolPct < 6.0) return 'Rendah';
  if (annualizedVolPct < 10.0) return 'Sedang';
  if (annualizedVolPct < 14.5) return 'Tinggi';
  return 'Kritis';
}

export function getHistoricalExchangeRates(
  currency: CurrencyCode = 'USD',
  days = 90
): HistoricalRatePoint[] {
  const cfg = CURRENCY_CONFIGS[currency] ?? CURRENCY_CONFIGS.USD;
  const rand = pseudoRandom(cfg.seed);
  const totalDays = Math.max(30, Math.min(days, 180));
  const rawRates: number[] = [];

  // Deterministic synthetic series with realistic volatility clustering (ARCH-like regime shifts)
  let current = cfg.baseRate;
  let sigma = cfg.baseDailyVol;
  const endDate = new Date('2026-12-10T00:00:00Z');

  for (let i = 0; i < totalDays; i++) {
    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);

    // Volatility clustering update
    const shock = z * sigma;
    sigma = Math.sqrt(
      0.0000018 + 0.14 * shock * shock + 0.80 * sigma * sigma
    );

    // Subtle drift toward recent macro pressure regime
    const regimeDrift = i > totalDays - 22 ? 0.00075 : 0.00018;
    current = current * Math.exp(regimeDrift + shock);
    rawRates.push(current);
  }

  // Calibrate endpoint smoothly to exact illustrative rate (e.g., 16,000 for USD/IDR)
  const rawEnd = rawRates[rawRates.length - 1];
  const scaleFactor = cfg.targetEndRate / rawEnd;

  const points: HistoricalRatePoint[] = [];
  const logReturns: number[] = [];

  for (let i = 0; i < totalDays; i++) {
    const pointDate = new Date(endDate);
    pointDate.setUTCDate(endDate.getUTCDate() - (totalDays - 1 - i));
    const dateStr = pointDate.toISOString().slice(0, 10);

    // Blend scaling progressively so historical shape stays intact while closing at targetEndRate
    const progress = i / (totalDays - 1);
    const blendedScale = 1 + (scaleFactor - 1) * Math.pow(progress, 1.3);
    const rate = Math.round(rawRates[i] * blendedScale);

    let dailyChangePct = 0;
    let logReturn = 0;
    if (i > 0) {
      const prevRate = points[i - 1].rate;
      dailyChangePct = ((rate - prevRate) / prevRate) * 100;
      logReturn = Math.log(rate / prevRate);
    }
    logReturns.push(logReturn);

    // 7-day rolling annualized volatility (%)
    const windowStart = Math.max(1, i - 6);
    const windowSlice = logReturns.slice(windowStart, i + 1);
    let rollingVol = 6.5;
    if (windowSlice.length >= 2) {
      const mean = windowSlice.reduce((a, b) => a + b, 0) / windowSlice.length;
      const variance =
        windowSlice.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) /
        (windowSlice.length - 1);
      rollingVol = Math.sqrt(variance) * Math.sqrt(252) * 100;
    }

    points.push({
      date: dateStr,
      rate,
      dailyChangePct: Number(dailyChangePct.toFixed(3)),
      logReturn: Number(logReturn.toFixed(6)),
      rollingVolatility7d: Number(rollingVol.toFixed(2)),
    });
  }

  return points;
}

export function getEconomicIndicators(currency: CurrencyCode): EconomicIndicator[] {
  return [
    {
      id: 'bi-rate',
      name: 'Suku Bunga Acuan (BI-Rate Simulasi)',
      value: '6,00%',
      change: 'Tetap (0 bps)',
      impact: 'Netral',
      sourceLabel: 'Indikator Makro Simulasi',
    },
    {
      id: 'dxy',
      name: 'Indeks Dolar AS (DXY Simulasi)',
      value: currency === 'USD' ? '105,8' : '105,8',
      change: '+1,4% (30H)',
      impact: 'Tekanan',
      sourceLabel: 'Indikator Global Simulasi',
    },
    {
      id: 'inflation',
      name: 'Inflasi IHK Tahunan (YoY Simulasi)',
      value: '2,75%',
      change: '+0,12% MoM',
      impact: 'Positif',
      sourceLabel: 'Indikator Domestik Simulasi',
    },
    {
      id: 'fx-reserves',
      name: 'Cadangan Devisa (Simulasi)',
      value: 'USD 149,2 M',
      change: '-USD 1,1 M',
      impact: 'Netral',
      sourceLabel: 'Indikator Eksternal Simulasi',
    },
  ];
}

export function getMarketSnapshot(
  currency: CurrencyCode = 'USD',
  days = 90
): MarketSnapshot {
  const history = getHistoricalExchangeRates(currency, days);
  const latest = history[history.length - 1];
  const prev = history[history.length - 2] ?? latest;

  // 30-day realized volatility (annualized %)
  const recent30 = history.slice(-30);
  const returns = recent30.map((p) => p.logReturn);
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) /
    Math.max(1, returns.length - 1);
  const dailyStd = Math.sqrt(variance);
  const annualizedVol = Number((dailyStd * Math.sqrt(252) * 100).toFixed(2));
  const historicalVol30d = Number((dailyStd * Math.sqrt(30) * 100).toFixed(2));

  const pair = CURRENCY_CONFIGS[currency]?.pair ?? 'USD/IDR';

  return {
    pair,
    currency,
    currentRate: latest.rate,
    previousClose: prev.rate,
    dailyChangePct: Number(latest.dailyChangePct.toFixed(2)),
    historicalVolatility30d: historicalVol30d,
    annualizedVolatility: annualizedVol,
    riskLevel: classifyVolatilityRisk(annualizedVol),
    dataSourceLabel: 'Data Pasar Simulasi (Prototipe Deterministik)',
    isSimulated: true,
    updatedAt: latest.date,
    indicators: getEconomicIndicators(currency),
    history,
  };
}
