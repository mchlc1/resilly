import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Calculator,
  CheckSquare,
  FileText,
  Globe,
  LayoutDashboard,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from './lib/api.ts';
import type {
  ActivityLogEntry,
  AgentRunResult,
  AppSettings,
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
} from './lib/types.ts';
import { OverviewView, type NavTabId } from './components/OverviewView.tsx';
import { MarketIntelligenceView } from './components/MarketIntelligenceView.tsx';
import { VolatilityForecastView } from './components/VolatilityForecastView.tsx';
import { ExposureAnalyzerView } from './components/ExposureAnalyzerView.tsx';
import { ResilienceView } from './components/ResilienceView.tsx';
import { AgentView } from './components/AgentView.tsx';
import { ApprovalCenterView } from './components/ApprovalCenterView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { SettingsView } from './components/SettingsView.tsx';

interface NavItem {
  id: NavTabId;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Ringkasan', subtitle: 'Kondisi risiko & KPI utama', icon: LayoutDashboard },
  { id: 'market', label: 'Intelijen Pasar', subtitle: 'Kurs simulasi & indikator makro', icon: Globe },
  { id: 'forecast', label: 'Proyeksi Volatilitas', subtitle: 'Model GARCH(1,1) & rentang risiko', icon: Activity },
  { id: 'exposure', label: 'Eksposur Bisnis', subtitle: 'Kalkulator valas & uji tekanan', icon: Calculator },
  { id: 'resilience', label: 'Penilaian Ketahanan', subtitle: 'Skor 0–100 & 5 pilar analisis', icon: ShieldCheck },
  { id: 'agent', label: 'Agen AI', subtitle: 'Orkestrasi analisis multi-alat', icon: Bot },
  { id: 'approvals', label: 'Pusat Persetujuan', subtitle: 'Kendali human-in-the-loop', icon: CheckSquare },
  { id: 'reports', label: 'Laporan Risiko', subtitle: 'Dokumen terstruktur & ekspor', icon: FileText },
  { id: 'settings', label: 'Pengaturan', subtitle: 'Preferensi & riwayat aktivitas', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>({
    activeCurrency: 'USD',
    forecastHorizon: 30,
    alertVolatilityThresholdPct: 10,
    alertMinResilienceScore: 60,
    preferredNotificationChannel: 'Dasbor & Email Eksekutif (Simulasi)',
  });
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [horizon, setHorizon] = useState<ForecastHorizon>(30);

  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [market, setMarket] = useState<MarketSnapshot | null>(null);
  const [forecast, setForecast] = useState<VolatilityForecast | null>(null);
  const [exposure, setExposure] = useState<ExposureAnalysis | null>(null);
  const [stressTests, setStressTests] = useState<StressScenarioResult[]>([]);
  const [resilience, setResilience] = useState<ResilienceScoreResult | null>(null);

  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [reports, setReports] = useState<RiskReport[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);

  const [agentRun, setAgentRun] = useState<AgentRunResult | null>(null);
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentPromptSeed, setAgentPromptSeed] = useState(
    'Analisis ketahanan bisnis saya jika rupiah terdepresiasi sebesar 5% dan 10%.'
  );

  const refreshGovernanceLists = useCallback(async () => {
    const [aprs, reps, notifs, scens, logs] = await Promise.all([
      api.getApprovals(),
      api.getReports(),
      api.getNotifications(),
      api.getScenarios(),
      api.getActivity(),
    ]);
    setApprovals(aprs);
    setReports(reps);
    setNotifications(notifs);
    setScenarios(scens);
    setActivityLogs(logs);
  }, []);

  const refreshAnalytics = useCallback(
    async (cur: CurrencyCode, hor: ForecastHorizon, overrideProfile?: BusinessProfile) => {
      const [mkt, fct, analyzed] = await Promise.all([
        api.getMarket(cur, 90),
        api.getForecast(cur, hor),
        api.analyzeExposure({
          profile: overrideProfile,
          horizon: hor,
        }),
      ]);
      setMarket(mkt);
      setForecast(fct);
      setProfile(analyzed.profile);
      setExposure(analyzed.exposure);
      setStressTests(analyzed.stressTests);
      setResilience(analyzed.resilience);
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const [setData, prof] = await Promise.all([
          api.getSettings(),
          api.getProfile(),
        ]);
        if (!active) return;
        setSettings(setData);
        const cur = prof.primaryCurrency || setData.activeCurrency || 'USD';
        const hor = setData.forecastHorizon || 30;
        setCurrency(cur);
        setHorizon(hor);
        await Promise.all([
          refreshAnalytics(cur, hor, prof),
          refreshGovernanceLists(),
        ]);
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Gagal memuat data awal ResiliSense.'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshAnalytics, refreshGovernanceLists]);

  const handleChangeCurrency = async (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    const updatedMarket = await api.getMarket(nextCurrency, 90);
    const updatedForecast = await api.getForecast(nextCurrency, horizon);
    setMarket(updatedMarket);
    setForecast(updatedForecast);
  };

  const handleChangeHorizon = async (nextHorizon: ForecastHorizon) => {
    setHorizon(nextHorizon);
    if (profile) {
      await refreshAnalytics(currency, nextHorizon, profile);
    }
  };

  const handleSaveProfile = async (nextProfile: BusinessProfile) => {
    const saved = await api.updateProfile(nextProfile);
    setCurrency(saved.primaryCurrency);
    await Promise.all([
      refreshAnalytics(saved.primaryCurrency, horizon, saved),
      refreshGovernanceLists(),
    ]);
  };

  const handleAnalyzeCustom = async (
    draft: BusinessProfile,
    customPct?: number,
    customRate?: number
  ) => {
    const res = await api.analyzeExposure({
      profile: draft,
      customScenarioPct: customPct,
      customScenarioRate: customRate,
      horizon,
    });
    setMarket(res.market);
    setForecast(res.forecast);
    setExposure(res.exposure);
    setStressTests(res.stressTests);
    setResilience(res.resilience);
  };

  const handleProposeSaveScenario = async (scenario: StressScenarioResult) => {
    if (!resilience || !profile) return;
    await api.createApproval({
      actionType: 'save_scenario',
      title: `Simpan Skenario: ${scenario.name}`,
      proposedAction: `Menyimpan hasil simulasi "${scenario.name}" (kurs Rp ${scenario.scenarioRate.toLocaleString('id-ID')}) ke daftar skenario acuan.`,
      reason:
        'Mendokumentasikan skenario uji tekanan finansial untuk evaluasi rapat manajemen.',
      expectedResult:
        'Skenario tersimpan pada modul Pengaturan > Skenario Uji Tekanan Tersimpan.',
      payload: {
        name: `${profile.businessName} — ${scenario.name}`,
        currency: profile.primaryCurrency,
        rateChangePct: scenario.rateChangePct,
        scenarioRate: scenario.scenarioRate,
        operatingProfitIdr: scenario.operatingProfitIdr,
        profitDeltaIdr: scenario.profitDeltaIdr,
        resilienceScore: resilience.overallScore,
      },
    });
    await refreshGovernanceLists();
  };

  const handleRunAgent = async (prompt: string) => {
    setAgentRunning(true);
    setAgentError(null);
    setAgentPromptSeed(prompt);
    try {
      const result = await api.runAgent(prompt);
      setAgentRun(result);
      await refreshGovernanceLists();
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Gagal menjalankan Agen AI ResiliSense.'
      );
    } finally {
      setAgentRunning(false);
    }
  };

  const handleLaunchDemoAgent = () => {
    const demoPrompt =
      'Analisis ketahanan bisnis saya jika rupiah terdepresiasi sebesar 5% dan 10%.';
    setAgentPromptSeed(demoPrompt);
    setActiveTab('agent');
    void handleRunAgent(demoPrompt);
  };

  const handleDecideApproval = async (
    id: string,
    decision: 'approved' | 'rejected',
    note?: string
  ) => {
    await api.decideApproval(id, decision, note);
    await refreshGovernanceLists();
  };

  const handleMarkNotifRead = async (id: string) => {
    await api.markNotificationRead(id);
    await refreshGovernanceLists();
  };

  const handleSaveSettings = async (next: AppSettings) => {
    const saved = await api.updateSettings(next);
    setSettings(saved);
    setCurrency(saved.activeCurrency);
    setHorizon(saved.forecastHorizon);
    if (profile) {
      await refreshAnalytics(saved.activeCurrency, saved.forecastHorizon, profile);
    }
  };

  const handleDeleteScenario = async (id: string) => {
    await api.deleteScenario(id);
    await refreshGovernanceLists();
  };

  const handleResetDemo = async () => {
    await api.resetDemo();
    const prof = await api.getProfile();
    const setData = await api.getSettings();
    setSettings(setData);
    setCurrency(prof.primaryCurrency);
    setHorizon(setData.forecastHorizon);
    setAgentRun(null);
    await Promise.all([
      refreshAnalytics(prof.primaryCurrency, setData.forecastHorizon, prof),
      refreshGovernanceLists(),
    ]);
  };

  const pendingApprovalsCount = approvals.filter((a) => a.status === 'pending').length;
  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const selectTab = (id: NavTabId) => {
    setActiveTab(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-slate-100 border-r border-slate-800">
        <div className="px-6 py-5 border-b border-slate-800/80">
          <a
            href="#ringkasan"
            onClick={(e) => {
              e.preventDefault();
              selectTab('overview');
            }}
            className="text-lg font-bold font-display tracking-tight text-white whitespace-nowrap block"
          >
            ResiliSense
          </a>
          <p className="text-xs text-slate-400 mt-1">
            Intelijen Risiko Nilai Tukar
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-teal-600/20 text-teal-300 border border-teal-500/30'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                  <span className="text-[11px] font-mono font-semibold text-amber-300 tabular-nums">
                    {pendingApprovalsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <div className="font-medium text-slate-200 truncate">
            {profile?.businessName ?? 'Memuat Profil...'}
          </div>
          <div>Prototipe Data Simulasi</div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] bg-slate-950 text-slate-100 h-full flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="text-base font-bold font-display text-white">ResiliSense</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Tutup menu navigasi"
                className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Menu Mobile">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                      isActive
                        ? 'bg-teal-600/20 text-teal-300'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                      <span className="text-xs font-mono text-amber-300">
                        {pendingApprovalsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Contextual Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <h1 className="font-semibold text-slate-900 truncate">
                {currentNavMeta.label}
              </h1>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 truncate">
                {currentNavMeta.subtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'agent' && (
              <button
                type="button"
                onClick={() => selectTab('agent')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tanya Agen AI</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {loading && (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              Memuat data intelijen pasar dan profil bisnis...
            </div>
          )}

          {loadError && !loading && (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
              {loadError}
            </div>
          )}

          {!loading &&
            !loadError &&
            profile &&
            market &&
            forecast &&
            exposure &&
            resilience && (
              <>
                {activeTab === 'overview' && (
                  <OverviewView
                    profile={profile}
                    market={market}
                    forecast={forecast}
                    exposure={exposure}
                    stressTests={stressTests}
                    resilience={resilience}
                    approvals={approvals}
                    notifications={notifications}
                    onNavigate={selectTab}
                    onLaunchDemoAgent={handleLaunchDemoAgent}
                  />
                )}

                {activeTab === 'market' && (
                  <MarketIntelligenceView
                    currency={currency}
                    horizon={horizon}
                    market={market}
                    onChangeCurrency={handleChangeCurrency}
                    onChangeHorizon={handleChangeHorizon}
                  />
                )}

                {activeTab === 'forecast' && (
                  <VolatilityForecastView
                    market={market}
                    forecast={forecast}
                    horizon={horizon}
                    onChangeHorizon={handleChangeHorizon}
                  />
                )}

                {activeTab === 'exposure' && (
                  <ExposureAnalyzerView
                    profile={profile}
                    marketRate={market.currentRate}
                    exposure={exposure}
                    stressTests={stressTests}
                    resilience={resilience}
                    onSaveProfile={handleSaveProfile}
                    onAnalyzeCustom={handleAnalyzeCustom}
                    onProposeSaveScenario={handleProposeSaveScenario}
                  />
                )}

                {activeTab === 'resilience' && (
                  <ResilienceView resilience={resilience} />
                )}

                {activeTab === 'agent' && (
                  <AgentView
                    lastRun={agentRun}
                    running={agentRunning}
                    error={agentError}
                    initialPrompt={agentPromptSeed}
                    onRunAgent={handleRunAgent}
                    onGoToApprovals={() => selectTab('approvals')}
                  />
                )}

                {activeTab === 'approvals' && (
                  <ApprovalCenterView
                    approvals={approvals}
                    notifications={notifications}
                    activityLogs={activityLogs}
                    onDecide={handleDecideApproval}
                    onMarkNotifRead={handleMarkNotifRead}
                    onGoToReports={() => selectTab('reports')}
                    onGoToAgent={() => selectTab('agent')}
                  />
                )}

                {activeTab === 'reports' && (
                  <ReportsView
                    reports={reports}
                    onGoToAgent={() => selectTab('agent')}
                    onGoToApprovals={() => selectTab('approvals')}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsView
                    settings={settings}
                    scenarios={scenarios}
                    activityLogs={activityLogs}
                    onSaveSettings={handleSaveSettings}
                    onDeleteScenario={handleDeleteScenario}
                    onResetDemo={handleResetDemo}
                  />
                )}
              </>
            )}
        </main>
      </div>
    </div>
  );
}
