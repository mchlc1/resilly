import fs from 'fs';
import path from 'path';
import type {
  ActivityLogEntry,
  AppSettings,
  ApprovalRequest,
  BusinessProfile,
  NotificationItem,
  RiskReport,
  SavedScenario,
} from '../lib/types.ts';

interface DatabaseState {
  profile: BusinessProfile;
  settings: AppSettings;
  approvals: ApprovalRequest[];
  reports: RiskReport[];
  notifications: NotificationItem[];
  scenarios: SavedScenario[];
  activityLogs: ActivityLogEntry[];
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'resilisense-db.json');

function createSeedState(): DatabaseState {
  const now = new Date().toISOString();
  return {
    profile: {
      id: 'demo-startup-01',
      businessName: 'Nusantara Cloud Labs (Profil Demo)',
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
      updatedAt: now,
    },
    settings: {
      activeCurrency: 'USD',
      forecastHorizon: 30,
      alertVolatilityThresholdPct: 10.0,
      alertMinResilienceScore: 60,
      preferredNotificationChannel: 'Dasbor & Email Eksekutif (Simulasi)',
    },
    approvals: [],
    reports: [],
    notifications: [
      {
        id: 'notif-seed-01',
        title: 'Pemantauan Volatilitas USD/IDR Aktif',
        message:
          'Profil demo Startup Teknologi Digital aktif dengan eksposur biaya USD 3.000/bulan pada kurs simulasi Rp 16.000/USD.',
        severity: 'info',
        channel: 'Dasbor Internal',
        createdAt: now,
        read: false,
      },
    ],
    scenarios: [
      {
        id: 'scen-seed-01',
        name: 'Baseline Demo (+0% Perubahan Kurs)',
        createdAt: now,
        currency: 'USD',
        rateChangePct: 0,
        scenarioRate: 16_000,
        operatingProfitIdr: 52_000_000,
        profitDeltaIdr: 0,
        resilienceScore: 61,
      },
    ],
    activityLogs: [
      {
        id: 'log-seed-01',
        timestamp: now,
        actor: 'Sistem',
        action: 'Inisialisasi Profil Demo',
        detail:
          'Memuat profil Startup Teknologi Digital (Pendapatan Rp 150 Jt, Biaya USD 3.000, Opex Lokal Rp 50 Jt).',
        status: 'Selesai',
      },
    ],
  };
}

function readDb(): DatabaseState {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw) as DatabaseState;
  } catch {
    const seed = createSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function writeDb(state: DatabaseState): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export const dbStore = {
  getProfile(): BusinessProfile {
    return readDb().profile;
  },

  updateProfile(next: Partial<BusinessProfile>): BusinessProfile {
    const state = readDb();
    state.profile = {
      ...state.profile,
      ...next,
      id: state.profile.id,
      updatedAt: new Date().toISOString(),
    };
    state.activityLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Pengguna',
      action: 'Pembaruan Profil Finansial',
      detail: `Profil ${state.profile.businessName} diperbarui (Pendapatan Rp ${state.profile.monthlyRevenueIdr.toLocaleString('id-ID')}, Biaya Valas ${state.profile.primaryCurrency} ${state.profile.monthlyForeignExpenseFx}).`,
      status: 'Selesai',
    });
    writeDb(state);
    return state.profile;
  },

  getSettings(): AppSettings {
    return readDb().settings;
  },

  updateSettings(next: Partial<AppSettings>): AppSettings {
    const state = readDb();
    state.settings = { ...state.settings, ...next };
    writeDb(state);
    return state.settings;
  },

  listApprovals(): ApprovalRequest[] {
    return readDb().approvals;
  },

  getApproval(id: string): ApprovalRequest | undefined {
    return readDb().approvals.find((a) => a.id === id);
  },

  createApproval(
    input: Omit<ApprovalRequest, 'id' | 'status' | 'createdAt'>
  ): ApprovalRequest {
    const state = readDb();
    const record: ApprovalRequest = {
      ...input,
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    state.approvals.unshift(record);
    state.activityLogs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: record.createdAt,
      actor: input.requestedBy === 'Pengguna' ? 'Pengguna' : 'Agen AI',
      action: `Pengajuan Persetujuan: ${record.title}`,
      detail: record.proposedAction,
      status: 'Menunggu Persetujuan',
    });
    writeDb(state);
    return record;
  },

  updateApprovalStatus(
    id: string,
    status: 'approved' | 'rejected',
    decisionNote?: string
  ): ApprovalRequest | null {
    const state = readDb();
    const idx = state.approvals.findIndex((a) => a.id === id);
    if (idx === -1) return null;

    state.approvals[idx] = {
      ...state.approvals[idx],
      status,
      decidedAt: new Date().toISOString(),
      decisionNote,
    };

    state.activityLogs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: new Date().toISOString(),
      actor: 'Pengguna',
      action:
        status === 'approved'
          ? `Persetujuan Diberikan: ${state.approvals[idx].title}`
          : `Permintaan Ditolak: ${state.approvals[idx].title}`,
      detail:
        decisionNote ||
        (status === 'approved'
          ? 'Tindakan disetujui dan dijalankan oleh sistem.'
          : 'Tindakan dibatalkan oleh peninjau manusia.'),
      status: status === 'approved' ? 'Disetujui' : 'Ditolak',
    });

    writeDb(state);
    return state.approvals[idx];
  },

  listReports(): RiskReport[] {
    return readDb().reports;
  },

  getReport(id: string): RiskReport | undefined {
    return readDb().reports.find((r) => r.id === id);
  },

  addReport(report: RiskReport): RiskReport {
    const state = readDb();
    state.reports.unshift(report);
    writeDb(state);
    return report;
  },

  listNotifications(): NotificationItem[] {
    return readDb().notifications;
  },

  addNotification(
    item: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>
  ): NotificationItem {
    const state = readDb();
    const created: NotificationItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    state.notifications.unshift(created);
    writeDb(state);
    return created;
  },

  markNotificationRead(id: string): NotificationItem | null {
    const state = readDb();
    const idx = state.notifications.findIndex((n) => n.id === id);
    if (idx === -1) return null;
    state.notifications[idx].read = true;
    writeDb(state);
    return state.notifications[idx];
  },

  listScenarios(): SavedScenario[] {
    return readDb().scenarios;
  },

  addScenario(
    scenario: Omit<SavedScenario, 'id' | 'createdAt'>
  ): SavedScenario {
    const state = readDb();
    const created: SavedScenario = {
      ...scenario,
      id: `scen-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toISOString(),
    };
    state.scenarios.unshift(created);
    writeDb(state);
    return created;
  },

  deleteScenario(id: string): boolean {
    const state = readDb();
    const prevLen = state.scenarios.length;
    state.scenarios = state.scenarios.filter((s) => s.id !== id);
    writeDb(state);
    return state.scenarios.length < prevLen;
  },

  listActivityLogs(): ActivityLogEntry[] {
    return readDb().activityLogs.slice(0, 60);
  },

  logActivity(entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>): void {
    const state = readDb();
    state.activityLogs.unshift({
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: new Date().toISOString(),
    });
    writeDb(state);
  },

  resetDemo(): DatabaseState {
    const seed = createSeedState();
    writeDb(seed);
    return seed;
  },
};
