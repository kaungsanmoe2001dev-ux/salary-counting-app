import { Lock } from 'lucide-react';
import * as React from 'react';
import type {
  AttendanceLogDTO,
  UnsettledSummaryDTO,
} from '../../shared/schemas';
import {
  formatMoney,
  formatShortDate,
  getTodayString,
  STATUS_META,
} from '../lib/utils';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Separator } from './ui/separator';

interface SettlePayoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: UnsettledSummaryDTO;
  unsettledLogs: AttendanceLogDTO[];
  currency: string;
  onConfirmSettle: (payoutDate: string, note?: string) => Promise<void>;
}

export function SettlePayoutDialog({
  open,
  onOpenChange,
  summary,
  unsettledLogs,
  currency,
  onConfirmSettle,
}: SettlePayoutDialogProps) {
  const [payoutDate, setPayoutDate] = React.useState(getTodayString());
  const [note, setNote] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setPayoutDate(getTodayString());
      setNote('');
    }
  }, [open]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirmSettle(payoutDate, note.trim() || undefined);
      onOpenChange(false);
    } catch {
      // Error toast is already surfaced by the caller
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>Confirm Salary Settlement</DialogTitle>
          <DialogDescription>
            {summary.startDate && summary.endDate
              ? `Covering ${formatShortDate(summary.startDate)} – ${formatShortDate(summary.endDate)} (${summary.totalLogsCount} logged days)`
              : 'Settle all unsettled attendance entries'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-lg border border-border bg-slate-50/70 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Weekday Pay ({summary.workedDaysCount} days)
              </span>
              <span className="font-mono tabular-nums font-medium">
                {formatMoney(summary.weekdayTotal, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Half-Day Pay ({summary.halfDaysCount} days)
              </span>
              <span className="font-mono tabular-nums font-medium">
                {formatMoney(summary.halfDayTotal, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Saturday OT Base ({summary.saturdayOtCount} days)
              </span>
              <span className="font-mono tabular-nums font-medium">
                {formatMoney(summary.saturdayOtTotal, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Saturday Attendance Bonus ({summary.saturdayBonusCount} earned)
              </span>
              <span className="font-mono tabular-nums font-medium text-indigo-700">
                {formatMoney(summary.bonusTotal, currency)}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between pt-0.5">
              <span className="font-semibold text-foreground">
                Total Payout Amount
              </span>
              <span className="font-mono text-lg font-bold tabular-nums text-foreground">
                {formatMoney(summary.totalAmount, currency)}
              </span>
            </div>
          </div>

          <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border text-xs">
            {unsettledLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-slate-700">
                    {log.date}
                  </span>
                  <span className={STATUS_META[log.status].textClass}>
                    {STATUS_META[log.status].shortLabel}
                  </span>
                  {log.status === 'SATURDAY_OT' && log.bonusPay > 0 && (
                    <span className="text-indigo-700 font-medium">
                      +Bonus
                    </span>
                  )}
                </div>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatMoney(log.totalEarned, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="payout-date">Payout Received Date</Label>
              <Input
                id="payout-date"
                type="date"
                value={payoutDate}
                onChange={(e) => setPayoutDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payout-note">Reference Note (Optional)</Label>
              <Input
                id="payout-note"
                placeholder="e.g., Mid-month transfer"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={240}
              />
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            <Lock className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <span>
              Settling creates a permanent payout record and locks all{' '}
              {summary.totalLogsCount} entries above against future edits.
            </span>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Settling...' : 'Confirm & Settle Payout'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
