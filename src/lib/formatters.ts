import type { CurrencyCode } from './types.ts';

export function formatIDR(value: number, compact = false): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  if (compact) {
    const abs = Math.abs(safeValue);
    const sign = safeValue < 0 ? '-' : '';
    if (abs >= 1_000_000_000) {
      return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
    }
    if (abs >= 1_000_000) {
      return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
    }
    if (abs >= 1_000) {
      return `${sign}Rp ${(abs / 1_000).toFixed(0)} Rb`;
    }
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(safeValue));
}

export function formatFX(value: number, currency: CurrencyCode = 'USD'): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safeValue);
}

export function formatRate(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safeValue));
}

export function formatPercent(value: number, decimals = 2, withSign = false): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted = Math.abs(safeValue).toFixed(decimals).replace('.', ',');
  if (withSign) {
    if (safeValue > 0) return `+${formatted}%`;
    if (safeValue < 0) return `-${formatted}%`;
  } else if (safeValue < 0) {
    return `-${formatted}%`;
  }
  return `${formatted}%`;
}

export function formatDateId(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeId(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
