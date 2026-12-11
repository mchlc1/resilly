export type CurrencyCode = 'USD' | 'EUR' | 'SGD';
export type RiskLevel = 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';
export type ForecastHorizon = 7 | 30;

export interface HistoricalRatePoint {
  date: string;
  rate: number;
  dailyChangePct: number;
  logReturn: number;
  rollingVolatility7d: number;
}

export interface EconomicIndicator {
  id: string;
  name: string;
  value: string;
  change: string;
  impact: 'Positif' | 'Netral' | 'Tekanan';
  sourceLabel: string;
}

export interface MarketSnapshot {
  pair: string;
  currency: CurrencyCode;
  currentRate: number;
  previousClose: number;
  dailyChangePct: number;
  historicalVolatility30d: number;
  annualizedVolatility: number;
  riskLevel: RiskLevel;
  dataSourceLabel: string;
  isSimulated: boolean;
  updatedAt: string;
  indicators: EconomicIndicator[];
  history: HistoricalRatePoint[];
}

export interface VolatilityForecastPoint {
  dayOffset: number;
  date: string;
  forecastedVolatilityAnnualized: number;
  projectedRateMid: number;
  ci68Low: number;
  ci68High: number;
  ci95Low: number;
  ci95High: number;
}

export interface VolatilityForecastFactor {
  factor: string;
  weightLabel: string;
  explanation: string;
}

export interface VolatilityForecast {
  pair: string;
  horizonDays: ForecastHorizon;
  modelName: string;
  isSimulated: boolean;
  historicalVolatilityAnnualized: number;
  forecastVolatility7d: number;
  forecastVolatility30d: number;
  forecastVolatilityHorizon: number;
  dailyVolatilityPct: number;
  riskLevel: RiskLevel;
  confidenceNote: string;
  directionalDisclaimer: string;
  factors: VolatilityForecastFactor[];
  series: VolatilityForecastPoint[];
}

export interface BusinessProfile {
  id: string;
  businessName: string;
  businessType: string;
  primaryCurrency: CurrencyCode;
  monthlyRevenueIdr: number;
  foreignIncomeFx: number;
  monthlyForeignExpenseFx: number;
  localOperationalExpenseIdr: number;
  customExchangeRate: number;
  useMarketRate: boolean;
  revenueStreamsCount: number;
  cashReserveMonths: number;
  updatedAt: string;
}

export interface ExposureAnalysis {
  exchangeRateUsed: number;
  primaryCurrency: CurrencyCode;
  monthlyRevenueIdr: number;
  foreignIncomeFx: number;
  foreignIncomeIdr: number;
  totalRevenueIdr: number;
  foreignExpenseFx: number;
  foreignExpenseIdr: number;
  localOperationalExpenseIdr: number;
  totalExpenseIdr: number;
  netForeignExposureFx: number;
  netForeignExposureIdr: number;
  operatingProfitIdr: number;
  operatingMarginPct: number;
  exposureRatioPct: number;
  impactPer1PctDepIdr: number;
  impactPer5PctDepIdr: number;
  impactPer10PctDepIdr: number;
}

export interface StressScenarioResult {
  id: string;
  name: string;
  description: string;
  rateChangePct: number;
  scenarioRate: number;
  foreignIncomeIdr: number;
  foreignExpenseIdr: number;
  totalRevenueIdr: number;
  totalExpenseIdr: number;
  operatingProfitIdr: number;
  operatingMarginPct: number;
  profitDeltaIdr: number;
  profitDeltaPct: number;
  status: 'Surplus Sehat' | 'Tertekan' | 'Kritis / Defisit';
}

export interface ResilienceIndicatorScore {
  id: string;
  name: string;
  weightPct: number;
  rawMetricLabel: string;
  score: number;
  maxScore: number;
  weightedContribution: number;
  status: 'Baik' | 'Perlu Perhatian' | 'Rentan';
  explanation: string;
}

export interface ResilienceScoreResult {
  overallScore: number;
  riskCategory: RiskLevel;
  prototypeDisclaimer: string;
  formulaSummary: string;
  indicators: ResilienceIndicatorScore[];
  vulnerabilities: string[];
  improvements: string[];
}

export interface AgentStep {
  id: string;
  taskName: string;
  toolName: string;
  argumentsSummary: string;
  status: 'running' | 'completed' | 'awaiting_approval' | 'failed';
  resultSummary: string;
  timestamp: string;
  durationMs: number;
}

export interface AgentRunResult {
  runId: string;
  prompt: string;
  createdAt: string;
  steps: AgentStep[];
  finalAnswerMarkdown: string;
  structuredSummary: {
    currentRate: number;
    forecastVol7d: number;
    forecastVol30d: number;
    riskLevel: RiskLevel;
    resilienceScore: number;
    exposureRatioPct: number;
    stressComparison: StressScenarioResult[];
  };
  queuedApprovalsCount: number;
  queuedApprovalIds: string[];
}

export type ApprovalActionType =
  | 'generate_risk_report'
  | 'create_notification'
  | 'save_scenario'
  | 'update_budget_plan';

export interface ApprovalRequest {
  id: string;
  actionType: ApprovalActionType;
  title: string;
  proposedAction: string;
  reason: string;
  expectedResult: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
  requestedBy: string;
}

export interface RiskReport {
  id: string;
  title: string;
  createdAt: string;
  approvedBy: string;
  businessProfile: BusinessProfile;
  marketSnapshot: {
    pair: string;
    currentRate: number;
    dailyChangePct: number;
    historicalVolatility30d: number;
    riskLevel: RiskLevel;
    isSimulated: boolean;
  };
  volatilityForecast: VolatilityForecast;
  exposureAnalysis: ExposureAnalysis;
  stressTests: StressScenarioResult[];
  resilienceScore: ResilienceScoreResult;
  vulnerabilities: string[];
  recommendedMitigations: string[];
  limitationsAndAssumptions: string[];
  agentCommentary?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  channel: string;
  createdAt: string;
  read: boolean;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actor: 'Agen AI' | 'Pengguna' | 'Sistem';
  action: string;
  detail: string;
  status: 'Disetujui' | 'Ditolak' | 'Selesai' | 'Menunggu Persetujuan';
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  currency: CurrencyCode;
  rateChangePct: number;
  scenarioRate: number;
  operatingProfitIdr: number;
  profitDeltaIdr: number;
  resilienceScore: number;
}

export interface AppSettings {
  activeCurrency: CurrencyCode;
  forecastHorizon: ForecastHorizon;
  alertVolatilityThresholdPct: number;
  alertMinResilienceScore: number;
  preferredNotificationChannel: string;
}
