import 'dotenv/config';
import express from 'express';
import path from 'path';
import { getMarketSnapshot } from './src/lib/marketData.ts';
import { forecastVolatility } from './src/lib/forecasting.ts';
import {
  calculateCurrencyExposure,
  resolveEffectiveRate,
  runStressTests,
  validateBusinessProfile,
} from './src/lib/financial.ts';
import { calculateResilienceScore } from './src/lib/resilience.ts';
import { buildStructuredRiskReport } from './src/lib/reportGenerator.ts';
import type {
  ApprovalActionType,
  BusinessProfile,
  CurrencyCode,
  ExposureAnalysis,
  ForecastHorizon,
  MarketSnapshot,
  ResilienceScoreResult,
  StressScenarioResult,
  VolatilityForecast,
} from './src/lib/types.ts';
import { dbStore } from './src/server/store.ts';
import { runResiliSenseAgent } from './src/server/agentOrchestrator.ts';

const PORT = Number(process.env.PORT || 3000);

function parseCurrency(raw: unknown, fallback: CurrencyCode = 'USD'): CurrencyCode {
  return raw === 'USD' || raw === 'EUR' || raw === 'SGD' ? raw : fallback;
}

function parseHorizon(raw: unknown): ForecastHorizon {
  return Number(raw) === 7 ? 7 : 30;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'ResiliSense API',
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.get('/api/market', (req, res) => {
    const settings = dbStore.getSettings();
    const currency = parseCurrency(req.query.currency, settings.activeCurrency);
    const days = Math.max(30, Math.min(180, Number(req.query.days) || 90));
    const snapshot = getMarketSnapshot(currency, days);
    res.json(snapshot);
  });

  app.get('/api/forecast', (req, res) => {
    const settings = dbStore.getSettings();
    const currency = parseCurrency(req.query.currency, settings.activeCurrency);
    const horizon = parseHorizon(req.query.horizon ?? settings.forecastHorizon);
    const forecast = forecastVolatility(currency, horizon);
    res.json(forecast);
  });

  app.get('/api/profile', (_req, res) => {
    res.json(dbStore.getProfile());
  });

  app.put('/api/profile', (req, res) => {
    const body = req.body as Partial<BusinessProfile>;
    const current = dbStore.getProfile();
    const candidate: BusinessProfile = {
      ...current,
      ...body,
      monthlyRevenueIdr: Number(body.monthlyRevenueIdr ?? current.monthlyRevenueIdr),
      foreignIncomeFx: Number(body.foreignIncomeFx ?? current.foreignIncomeFx),
      monthlyForeignExpenseFx: Number(
        body.monthlyForeignExpenseFx ?? current.monthlyForeignExpenseFx
      ),
      localOperationalExpenseIdr: Number(
        body.localOperationalExpenseIdr ?? current.localOperationalExpenseIdr
      ),
      customExchangeRate: Number(body.customExchangeRate ?? current.customExchangeRate),
      revenueStreamsCount: Math.max(
        1,
        Number(body.revenueStreamsCount ?? current.revenueStreamsCount)
      ),
      cashReserveMonths: Math.max(
        0,
        Number(body.cashReserveMonths ?? current.cashReserveMonths)
      ),
    };

    const errors = validateBusinessProfile(candidate);
    if (errors.length > 0) {
      res.status(400).json({ error: errors.join(' '), errors });
      return;
    }

    const updated = dbStore.updateProfile(candidate);
    res.json(updated);
  });

  app.post('/api/exposure/analyze', (req, res) => {
    const body = req.body as {
      profile?: Partial<BusinessProfile>;
      customScenarioPct?: number;
      customScenarioRate?: number;
      customScenarioLabel?: string;
      horizon?: number;
    };

    const stored = dbStore.getProfile();
    const merged: BusinessProfile = {
      ...stored,
      ...(body.profile ?? {}),
      monthlyRevenueIdr: Number(
        body.profile?.monthlyRevenueIdr ?? stored.monthlyRevenueIdr
      ),
      foreignIncomeFx: Number(body.profile?.foreignIncomeFx ?? stored.foreignIncomeFx),
      monthlyForeignExpenseFx: Number(
        body.profile?.monthlyForeignExpenseFx ?? stored.monthlyForeignExpenseFx
      ),
      localOperationalExpenseIdr: Number(
        body.profile?.localOperationalExpenseIdr ?? stored.localOperationalExpenseIdr
      ),
      customExchangeRate: Number(
        body.profile?.customExchangeRate ?? stored.customExchangeRate
      ),
      revenueStreamsCount: Math.max(
        1,
        Number(body.profile?.revenueStreamsCount ?? stored.revenueStreamsCount)
      ),
      cashReserveMonths: Math.max(
        0,
        Number(body.profile?.cashReserveMonths ?? stored.cashReserveMonths)
      ),
    };

    const errors = validateBusinessProfile(merged);
    if (errors.length > 0) {
      res.status(400).json({ error: errors.join(' '), errors });
      return;
    }

    const market = getMarketSnapshot(merged.primaryCurrency, 90);
    const effectiveRate = resolveEffectiveRate(merged, market.currentRate);
    const horizon = parseHorizon(body.horizon);
    const forecast = forecastVolatility(merged.primaryCurrency, horizon);
    const exposure = calculateCurrencyExposure(merged, effectiveRate);
    const stressTests = runStressTests(merged, effectiveRate, {
      rateChangePct:
        typeof body.customScenarioPct === 'number'
          ? body.customScenarioPct
          : undefined,
      customRate:
        typeof body.customScenarioRate === 'number'
          ? body.customScenarioRate
          : undefined,
      label: body.customScenarioLabel,
    });
    const resilience = calculateResilienceScore(
      merged,
      exposure,
      forecast.forecastVolatilityHorizon
    );

    res.json({
      profile: merged,
      market,
      forecast,
      exposure,
      stressTests,
      resilience,
    });
  });

  app.get('/api/resilience', (req, res) => {
    const profile = dbStore.getProfile();
    const settings = dbStore.getSettings();
    const horizon = parseHorizon(req.query.horizon ?? settings.forecastHorizon);
    const market = getMarketSnapshot(profile.primaryCurrency, 90);
    const effectiveRate = resolveEffectiveRate(profile, market.currentRate);
    const forecast = forecastVolatility(profile.primaryCurrency, horizon);
    const exposure = calculateCurrencyExposure(profile, effectiveRate);
    const resilience = calculateResilienceScore(
      profile,
      exposure,
      forecast.forecastVolatilityHorizon
    );
    res.json({ profile, exposure, forecast, resilience });
  });

  app.post('/api/agent/run', async (req, res) => {
    const prompt = String(req.body?.prompt ?? '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'Permintaan analisis tidak boleh kosong.' });
      return;
    }

    try {
      const result = await runResiliSenseAgent(prompt);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menjalankan Agen AI ResiliSense.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/approvals', (_req, res) => {
    res.json(dbStore.listApprovals());
  });

  app.post('/api/approvals', (req, res) => {
    const { actionType, title, proposedAction, reason, expectedResult, payload } =
      req.body as {
        actionType: ApprovalActionType;
        title: string;
        proposedAction: string;
        reason: string;
        expectedResult: string;
        payload: Record<string, unknown>;
      };

    if (!actionType || !title || !proposedAction) {
      res.status(400).json({ error: 'Data pengajuan persetujuan tidak lengkap.' });
      return;
    }

    const created = dbStore.createApproval({
      actionType,
      title,
      proposedAction,
      reason: reason || 'Diajukan dari antarmuka analisis pengguna.',
      expectedResult: expectedResult || 'Tindakan akan disimpan secara permanen setelah disetujui.',
      payload: payload ?? {},
      requestedBy: 'Pengguna',
    });

    res.status(201).json(created);
  });

  app.post('/api/approvals/:id/decide', (req, res) => {
    const id = req.params.id;
    const { decision, note } = req.body as {
      decision: 'approved' | 'rejected';
      note?: string;
    };

    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'Keputusan harus approved atau rejected.' });
      return;
    }

    const existing = dbStore.getApproval(id);
    if (!existing) {
      res.status(404).json({ error: 'Permintaan persetujuan tidak ditemukan.' });
      return;
    }
    if (existing.status !== 'pending') {
      res.status(400).json({ error: 'Permintaan persetujuan ini sudah diputuskan.' });
      return;
    }

    const updated = dbStore.updateApprovalStatus(id, decision, note);
    let executionResult: Record<string, unknown> = {};

    if (decision === 'approved') {
      const p = existing.payload;
      if (existing.actionType === 'generate_risk_report') {
        const profile =
          (p.businessProfile as BusinessProfile) ?? dbStore.getProfile();
        const market =
          (p.marketSnapshot as MarketSnapshot) ??
          getMarketSnapshot(profile.primaryCurrency, 90);
        const forecast =
          (p.volatilityForecast as VolatilityForecast) ??
          forecastVolatility(profile.primaryCurrency, 30);
        const exposure =
          (p.exposureAnalysis as ExposureAnalysis) ??
          calculateCurrencyExposure(
            profile,
            resolveEffectiveRate(profile, market.currentRate)
          );
        const stressTests =
          (p.stressTests as StressScenarioResult[]) ??
          runStressTests(
            profile,
            resolveEffectiveRate(profile, market.currentRate)
          );
        const resilience =
          (p.resilienceScore as ResilienceScoreResult) ??
          calculateResilienceScore(
            profile,
            exposure,
            forecast.forecastVolatility30d
          );

        const report = buildStructuredRiskReport({
          id: `rep-${Date.now()}`,
          title: (p.title as string) || existing.title,
          approvedBy: 'Pengambil Keputusan (Human-in-the-Loop)',
          businessProfile: profile,
          marketSnapshot: market,
          volatilityForecast: forecast,
          exposureAnalysis: exposure,
          stressTests,
          resilienceScore: resilience,
          agentCommentary: p.agentCommentary as string | undefined,
        });
        dbStore.addReport(report);
        executionResult = { createdReportId: report.id };
      } else if (existing.actionType === 'create_notification') {
        const notif = dbStore.addNotification({
          title: (p.title as string) || existing.title,
          message: (p.message as string) || existing.proposedAction,
          severity:
            p.severity === 'critical' || p.severity === 'warning'
              ? p.severity
              : 'info',
          channel: (p.channel as string) || 'Dasbor Internal',
        });
        executionResult = { createdNotificationId: notif.id };
      } else if (existing.actionType === 'save_scenario') {
        const scen = dbStore.addScenario({
          name: (p.name as string) || existing.title,
          currency: parseCurrency(p.currency, 'USD'),
          rateChangePct: Number(p.rateChangePct ?? 0),
          scenarioRate: Number(p.scenarioRate ?? 16000),
          operatingProfitIdr: Number(p.operatingProfitIdr ?? 0),
          profitDeltaIdr: Number(p.profitDeltaIdr ?? 0),
          resilienceScore: Number(p.resilienceScore ?? 0),
        });
        executionResult = { createdScenarioId: scen.id };
      } else if (existing.actionType === 'update_budget_plan') {
        const profileUpdate = (p.profileUpdate as Partial<BusinessProfile>) ?? {};
        const nextProfile = dbStore.updateProfile(profileUpdate);
        executionResult = { updatedProfileId: nextProfile.id };
      }
    }

    res.json({
      approval: updated,
      executionResult,
    });
  });

  app.get('/api/reports', (_req, res) => {
    res.json(dbStore.listReports());
  });

  app.get('/api/reports/:id', (req, res) => {
    const report = dbStore.getReport(req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }
    res.json(report);
  });

  app.get('/api/notifications', (_req, res) => {
    res.json(dbStore.listNotifications());
  });

  app.post('/api/notifications/:id/read', (req, res) => {
    const updated = dbStore.markNotificationRead(req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
      return;
    }
    res.json(updated);
  });

  app.get('/api/scenarios', (_req, res) => {
    res.json(dbStore.listScenarios());
  });

  app.delete('/api/scenarios/:id', (req, res) => {
    const deleted = dbStore.deleteScenario(req.params.id);
    res.json({ deleted });
  });

  app.get('/api/activity', (_req, res) => {
    res.json(dbStore.listActivityLogs());
  });

  app.get('/api/settings', (_req, res) => {
    res.json(dbStore.getSettings());
  });

  app.put('/api/settings', (req, res) => {
    const updated = dbStore.updateSettings(req.body ?? {});
    res.json(updated);
  });

  app.post('/api/demo/reset', (_req, res) => {
    const state = dbStore.resetDemo();
    res.json(state);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResiliSense server listening on http://localhost:${PORT}`);
  });
}

startServer();
