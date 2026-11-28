import type { PayoutRecordDTO } from '../../shared/schemas';

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);
  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCsvAmount(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return rounded.toFixed(2);
}

export function formatCsvDate(dateStr: string): string {
  // Normalize to unambiguous YYYY-MM-DD format for spreadsheet compatibility
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return dateStr;
  }
  return parsed.toISOString().slice(0, 10);
}

export function buildPayoutsCsv(
  payouts: PayoutRecordDTO[],
  currency: string
): string {
  const headers = [
    'Payout Date',
    'Period Start',
    'Period End',
    'Status',
    'Currency',
    'Weekday Days',
    'Weekday Pay',
    'Half-Day Leaves',
    'Half-Day Pay',
    'Saturday OT Days',
    'Saturday OT Base Pay',
    'Saturday Bonuses Earned',
    'Saturday Bonus Pay',
    'Full Leaves',
    'Holidays',
    'Total Logged Days',
    'Total Amount',
    'Note',
  ];

  const sorted = [...payouts].sort((a, b) =>
    a.payoutDate.localeCompare(b.payoutDate)
  );

  const rows = sorted.map((p) => [
    formatCsvDate(p.payoutDate),
    formatCsvDate(p.startDate),
    formatCsvDate(p.endDate),
    'Settled',
    currency,
    p.workedDaysCount,
    formatCsvAmount(p.weekdayTotal),
    p.halfDaysCount,
    formatCsvAmount(p.halfDayTotal),
    p.saturdayOtCount,
    formatCsvAmount(p.saturdayOtTotal),
    p.saturdayBonusCount,
    formatCsvAmount(p.bonusTotal),
    p.fullLeaveCount,
    p.holidayCount,
    p.totalLogsCount,
    formatCsvAmount(p.totalAmount),
    p.note ?? '',
  ]);

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  // Include UTF-8 BOM for clean Excel compatibility
  return `\uFEFF${csvLines.join('\r\n')}`;
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
