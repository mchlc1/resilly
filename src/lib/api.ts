import type {
  ActivityLogEntry,
  AgentRunResult,
  AppSettings,
  ApprovalActionType,
  ApprovalRequest,
  BusinessProfile,
  CurrencyCode,
  ExposureAnalysis,
  ForecastHorizon,
  MarketSnapshot,
  NotificationItem,
  ResilienceScoreResult,
  RiskReport,
  SavedScenario,
  StressScenarioResult,
  VolatilityForecast,
} from './types.ts';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Permintaan gagal (${res.status})`
    );
  }
  return data as T;
}

export interface ExposureAnalyzeResponse {
  profile: BusinessProfile;
  market: MarketSnapshot;
  forecast: VolatilityForecast;
  exposure: ExposureAnalysis;
  stressTests: StressScenarioResult[];
  resilience: ResilienceScoreResult;
}

export const api = {
  getMarket: (currency: CurrencyCode, days = 90) =>
    fetchJson<MarketSnapshot>(`/api/market?currency=${currency}&days=${days}`),

  getForecast: (currency: CurrencyCode, horizon: ForecastHorizon) =>
    fetchJson<VolatilityForecast>(
      `/api/forecast?currency=${currency}&horizon=${horizon}`
    ),

  getProfile: () => fetchJson<BusinessProfile>('/api/profile'),

  updateProfile: (profile: Partial<BusinessProfile>) =>
    fetchJson<BusinessProfile>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),

  analyzeExposure: (payload: {
    profile?: Partial<BusinessProfile>;
    customScenarioPct?: number;
    customScenarioRate?: number;
    customScenarioLabel?: string;
    horizon?: ForecastHorizon;
  }) =>
    fetchJson<ExposureAnalyzeResponse>('/api/exposure/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getResilience: (horizon: ForecastHorizon) =>
    fetchJson<{
      profile: BusinessProfile;
      exposure: ExposureAnalysis;
      forecast: VolatilityForecast;
      resilience: ResilienceScoreResult;
    }>(`/api/resilience?horizon=${horizon}`),

  runAgent: (prompt: string) =>
    fetchJson<AgentRunResult>('/api/agent/run', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),

  getApprovals: () => fetchJson<ApprovalRequest[]>('/api/approvals'),

  createApproval: (payload: {
    actionType: ApprovalActionType;
    title: string;
    proposedAction: string;
    reason: string;
    expectedResult: string;
    payload: Record<string, unknown>;
  }) =>
    fetchJson<ApprovalRequest>('/api/approvals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  decideApproval: (
    id: string,
    decision: 'approved' | 'rejected',
    note?: string
  ) =>
    fetchJson<{
      approval: ApprovalRequest;
      executionResult: Record<string, unknown>;
    }>(`/api/approvals/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    }),

  getReports: () => fetchJson<RiskReport[]>('/api/reports'),

  getNotifications: () => fetchJson<NotificationItem[]>('/api/notifications'),

  markNotificationRead: (id: string) =>
    fetchJson<NotificationItem>(`/api/notifications/${id}/read`, {
      method: 'POST',
    }),

  getScenarios: () => fetchJson<SavedScenario[]>('/api/scenarios'),

  deleteScenario: (id: string) =>
    fetchJson<{ deleted: boolean }>(`/api/scenarios/${id}`, {
      method: 'DELETE',
    }),

  getActivity: () => fetchJson<ActivityLogEntry[]>('/api/activity'),

  getSettings: () => fetchJson<AppSettings>('/api/settings'),

  updateSettings: (settings: Partial<AppSettings>) =>
    fetchJson<AppSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  resetDemo: () =>
    fetchJson<unknown>('/api/demo/reset', {
      method: 'POST',
    }),
};
