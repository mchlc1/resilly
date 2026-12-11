import { useState } from 'react';
import { Bell, Check, CheckCircle2, Clock, FileCheck2, X, XCircle } from 'lucide-react';
import { formatDateTimeId } from '../lib/formatters.ts';
import type { ActivityLogEntry, ApprovalRequest, NotificationItem } from '../lib/types.ts';

interface ApprovalCenterViewProps {
  approvals: ApprovalRequest[];
  notifications: NotificationItem[];
  activityLogs: ActivityLogEntry[];
  onDecide: (
    id: string,
    decision: 'approved' | 'rejected',
    note?: string
  ) => Promise<void>;
  onMarkNotifRead: (id: string) => Promise<void>;
  onGoToReports: () => void;
  onGoToAgent: () => void;
}

const ACTION_TYPE_LABELS: Record<ApprovalRequest['actionType'], string> = {
  generate_risk_report: 'Pembuatan Laporan Risiko',
  create_notification: 'Pengiriman Notifikasi Risiko',
  save_scenario: 'Penyimpanan Skenario Keuangan',
  update_budget_plan: 'Pembaruan Rencana Anggaran',
};

export function ApprovalCenterView({
  approvals,
  notifications,
  activityLogs,
  onDecide,
  onMarkNotifRead,
  onGoToReports,
  onGoToAgent,
}: ApprovalCenterViewProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = approvals.filter((a) =>
    filter === 'all' ? true : a.status === filter
  );

  const pendingCount = approvals.filter((a) => a.status === 'pending').length;

  const handleDecision = async (
    item: ApprovalRequest,
    decision: 'approved' | 'rejected'
  ) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      await onDecide(item.id, decision, notes[item.id]);
      setFeedback(
        decision === 'approved'
          ? `Tindakan "${item.title}" disetujui dan telah dieksekusi.`
          : `Tindakan "${item.title}" ditolak dan tidak dieksekusi.`
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Pusat Persetujuan Human-in-the-Loop
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Agen AI dapat melakukan analisis secara otonom, namun penerbitan laporan, pengiriman peringatan, dan penyimpanan keputusan bisnis wajib memperoleh persetujuan Anda.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          {(
            [
              ['all', `Semua (${approvals.length})`],
              ['pending', `Menunggu (${pendingCount})`],
              ['approved', 'Disetujui'],
              ['rejected', 'Ditolak'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {feedback && (
        <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-teal-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={onGoToReports}
            className="font-semibold underline hover:text-teal-700 cursor-pointer"
          >
            Buka Laporan Risiko
          </button>
        </div>
      )}

      {/* Approval Queue */}
      <section className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              Belum Ada Permintaan Persetujuan pada Filter Ini
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Jalankan Agen AI atau ajukan penyimpanan skenario dari halaman Eksposur Bisnis untuk melihat alur persetujuan human-in-the-loop.
            </p>
            <button
              type="button"
              onClick={onGoToAgent}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <span>Buka Agen AI</span>
            </button>
          </div>
        ) : (
          filtered.map((item) => {
            const isPending = item.status === 'pending';
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{ACTION_TYPE_LABELS[item.actionType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>Diajukan oleh {item.requestedBy}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTimeId(item.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {item.title}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${
                      item.status === 'pending'
                        ? 'text-amber-700 bg-amber-50 border-amber-200'
                        : item.status === 'approved'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          : 'text-red-700 bg-red-50 border-red-200'
                    }`}
                  >
                    {item.status === 'pending' ? (
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : item.status === 'approved' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {item.status === 'pending'
                        ? 'Menunggu Persetujuan'
                        : item.status === 'approved'
                          ? 'Disetujui & Dieksekusi'
                          : 'Ditolak'}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <div className="font-semibold text-slate-800">Tindakan yang Diusulkan</div>
                    <p className="text-slate-600 leading-relaxed">{item.proposedAction}</p>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <div className="font-semibold text-slate-800">Alasan Pengajuan</div>
                    <p className="text-slate-600 leading-relaxed">{item.reason}</p>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <div className="font-semibold text-slate-800">Hasil yang Diharapkan</div>
                    <p className="text-slate-600 leading-relaxed">{item.expectedResult}</p>
                  </div>
                </div>

                {isPending ? (
                  <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <label htmlFor={`note-${item.id}`} className="sr-only">
                        Catatan keputusan untuk {item.title}
                      </label>
                      <input
                        id={`note-${item.id}`}
                        type="text"
                        value={notes[item.id] ?? ''}
                        onChange={(e) =>
                          setNotes({ ...notes, [item.id]: e.target.value })
                        }
                        placeholder="Catatan keputusan opsional (mis. Disetujui untuk rapat mingguan)..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(item, 'rejected')}
                        aria-label={`Tolak ${item.title}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(item, 'approved')}
                        aria-label={`Setujui ${item.title}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Setujui &amp; Jalankan</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Diputuskan pada {item.decidedAt ? formatDateTimeId(item.decidedAt) : '—'}
                    </span>
                    {item.decisionNote && (
                      <span className="text-slate-700">Catatan: {item.decisionNote}</span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Notifications & Audit Trail */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              Notifikasi Risiko Terkirim ({notifications.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div key={n.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotifRead(n.id)}
                      className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                <div className="text-[11px] text-slate-400">
                  {n.channel} · {formatDateTimeId(n.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            Log Aktivitas &amp; Audit Keputusan
          </h3>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">Waktu</th>
                  <th className="py-2 font-medium">Aktor</th>
                  <th className="py-2 font-medium">Aktivitas</th>
                  <th className="py-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activityLogs.slice(0, 15).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                      {formatDateTimeId(log.timestamp)}
                    </td>
                    <td className="py-2 pr-3 font-medium text-slate-800 whitespace-nowrap">
                      {log.actor}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-medium text-slate-900">{log.action}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">{log.detail}</div>
                    </td>
                    <td className="py-2 text-right whitespace-nowrap font-medium text-slate-700">
                      {log.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
