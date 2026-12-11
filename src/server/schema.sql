-- Skema Relasional Kompatibel PostgreSQL untuk ResiliSense

CREATE TABLE IF NOT EXISTS business_profiles (
  id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  business_type TEXT NOT NULL,
  primary_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  monthly_revenue_idr NUMERIC(18, 2) NOT NULL,
  foreign_income_fx NUMERIC(18, 2) NOT NULL DEFAULT 0,
  monthly_foreign_expense_fx NUMERIC(18, 2) NOT NULL DEFAULT 0,
  local_operational_expense_idr NUMERIC(18, 2) NOT NULL DEFAULT 0,
  custom_exchange_rate NUMERIC(14, 2) NOT NULL DEFAULT 16000,
  use_market_rate BOOLEAN NOT NULL DEFAULT TRUE,
  revenue_streams_count INTEGER NOT NULL DEFAULT 2,
  cash_reserve_months INTEGER NOT NULL DEFAULT 4,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id TEXT PRIMARY KEY,
  action_type TEXT NOT NULL CHECK (action_type IN ('generate_risk_report', 'create_notification', 'save_scenario', 'update_budget_plan')),
  title TEXT NOT NULL,
  proposed_action TEXT NOT NULL,
  reason TEXT NOT NULL,
  expected_result TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ,
  decision_note TEXT
);

CREATE TABLE IF NOT EXISTS risk_reports (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  business_profile JSONB NOT NULL,
  market_snapshot JSONB NOT NULL,
  volatility_forecast JSONB NOT NULL,
  exposure_analysis JSONB NOT NULL,
  stress_tests JSONB NOT NULL,
  resilience_score JSONB NOT NULL,
  vulnerabilities JSONB NOT NULL,
  recommended_mitigations JSONB NOT NULL,
  limitations_and_assumptions JSONB NOT NULL,
  agent_commentary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  channel TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saved_scenarios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  currency VARCHAR(3) NOT NULL,
  rate_change_pct NUMERIC(8, 2) NOT NULL,
  scenario_rate NUMERIC(14, 2) NOT NULL,
  operating_profit_idr NUMERIC(18, 2) NOT NULL,
  profit_delta_idr NUMERIC(18, 2) NOT NULL,
  resilience_score INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL
);
