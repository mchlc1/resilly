import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { RiskLevel } from '../lib/types.ts';

interface RiskBadgeProps {
  level: RiskLevel;
  prefix?: string;
}

export function RiskBadge({ level, prefix }: RiskBadgeProps) {
  const styles: Record<RiskLevel, string> = {
    Rendah: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    Sedang: 'text-amber-700 bg-amber-50 border-amber-200',
    Tinggi: 'text-orange-700 bg-orange-50 border-orange-200',
    Kritis: 'text-red-700 bg-red-50 border-red-200',
  };

  const Icon =
    level === 'Rendah'
      ? CheckCircle2
      : level === 'Sedang'
        ? Info
        : level === 'Tinggi'
          ? AlertTriangle
          : ShieldAlert;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${styles[level]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{prefix ? `${prefix}: ${level}` : level}</span>
    </span>
  );
}
