import {
  Briefcase,
  CalendarOff,
  Clock,
  Coffee,
  Lock,
  Trash2,
  XCircle,
} from 'lucide-react';
import * as React from 'react';
import type {
  AttendanceAction,
  AttendanceLogDTO,
  SalarySettingDTO,
} from '../../shared/schemas';
import {
  checkWeekBonusEligibilityFromLogs,
  cn,
  formatDateReadable,
  formatMoney,
  getDayOfWeekUTC,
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

interface AttendanceLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string | null;
  existingLog: AttendanceLogDTO | undefined;
  logsByDate: Map<string, AttendanceLogDTO>;
  settings: SalarySettingDTO;
  onSave: (
    date: string,
    action: AttendanceAction,
    note?: string
  ) => Promise<void>;
  onDelete: (date: string) => Promise<void>;
}

export function AttendanceLogDialog({
  open,
  onOpenChange,
  date,
  existingLog,
  logsByDate,
  settings,
  onSave,
  onDelete,
}: AttendanceLogDialogProps) {
  const [step, setStep] = React.useState<'primary' | 'reason'>('primary');
  const [note, setNote] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setStep('primary');
      setNote(existingLog?.note ?? '');
    }
  }, [open, date, existingLog]);

  if (!date) return null;

  const dow = getDayOfWeekUTC(date);
  const isSunday = dow === 0;
  const isSaturday = dow === 6;
  const isWeekday = dow >= 1 && dow <= 5;
  const isLocked = Boolean(existingLog?.payoutId);

  const bonusPreview = checkWeekBonusEligibilityFromLogs(date, logsByDate);
  const currency = settings.currency;

  const handleAction = async (action: AttendanceAction) => {
    setSaving(true);
    try {
      await onSave(date, action, note.trim() || undefined);
      onOpenChange(false);
    } catch {
      // Error toast is already surfaced by the caller
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      await onDelete(date);
      onOpenChange(false);
    } catch {
      // Error toast is already surfaced by the caller
    } finally {
      setSaving(false);
    }
  };

  const dayKindLabel = isSunday
    ? 'Sunday · Non-working rest day'
    : isSaturday
      ? 'Saturday · Overtime day'
      : 'Weekday · Standard work day';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {formatDateReadable(date)}
          </DialogTitle>
          <DialogDescription>{dayKindLabel}</DialogDescription>
        </DialogHeader>

        {existingLog && (
          <div
            className={cn(
              'rounded-lg border p-3.5 text-sm',
              STATUS_META[existingLog.status].cellClass
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <span
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    STATUS_META[existingLog.status].dotClass
                  )}
                />
                <span>{STATUS_META[existingLog.status].label}</span>
                {isLocked && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                    <Lock className="h-3.5 w-3.5" />
                    Settled
                  </span>
                )}
              </div>
              <span className="font-mono font-semibold tabular-nums">
                {formatMoney(existingLog.totalEarned, currency)}
              </span>
            </div>

            {existingLog.status === 'SATURDAY_OT' && (
              <p className="mt-1 text-xs text-indigo-800">
                Base OT: {formatMoney(existingLog.basePay, currency)} · Bonus:{' '}
                {existingLog.bonusPay > 0
                  ? `+${formatMoney(existingLog.bonusPay, currency)} (Clean Mon–Fri)`
                  : '0 (Disqualified by weekday leave)'}
              </p>
            )}
            {existingLog.note && (
              <p className="mt-1.5 text-xs text-slate-700">
                Note: {existingLog.note}
              </p>
            )}
          </div>
        )}

        {isLocked ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-2">
              <div className="flex items-center gap-2 font-medium text-slate-900">
                <Lock className="h-4 w-4 text-slate-600" />
                <span>Locked Entry</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                This attendance record is linked to a settled payout and cannot
                be modified or removed. Rate snapshot used:{' '}
                <span className="font-mono">
                  Weekday {formatMoney(existingLog!.weekdayRateSnap, currency)},
                  Half-Day {formatMoney(existingLog!.halfDayRateSnap, currency)},
                  Sat OT {formatMoney(existingLog!.saturdayOtRateSnap, currency)}
                </span>
                .
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="day-note" className="text-xs text-muted-foreground">
                Optional Note
              </Label>
              <Input
                id="day-note"
                placeholder="e.g., Client deployment, national holiday, clinic visit"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={240}
                disabled={saving}
              />
            </div>

            {isSaturday && (
              <div
                className={cn(
                  'rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed',
                  bonusPreview.eligible
                    ? 'border-indigo-200 bg-indigo-50/70 text-indigo-900'
                    : 'border-amber-200 bg-amber-50/70 text-amber-900'
                )}
              >
                {bonusPreview.eligible ? (
                  <span>
                    Mon–Fri this week has 0 leaves. Working Saturday earns{' '}
                    <strong className="font-mono tabular-nums">
                      {formatMoney(settings.saturdayOtRate, currency)}
                    </strong>{' '}
                    +{' '}
                    <strong className="font-mono tabular-nums">
                      {formatMoney(settings.saturdayBonusRate, currency)}
                    </strong>{' '}
                    attendance bonus.
                  </span>
                ) : (
                  <span>
                    Weekday leave logged on{' '}
                    <strong className="font-mono">
                      {bonusPreview.disqualifyingDates.join(', ')}
                    </strong>
                    . Working Saturday earns base OT{' '}
                    <strong className="font-mono tabular-nums">
                      {formatMoney(settings.saturdayOtRate, currency)}
                    </strong>{' '}
                    without bonus.
                  </span>
                )}
              </div>
            )}

            {step === 'primary' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={saving || isSunday}
                  onClick={() => handleAction('WORKED')}
                  className={cn(
                    'flex flex-col items-start gap-2 rounded-lg border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSunday
                      ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                      : 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 hover:border-emerald-400 text-slate-900'
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <Briefcase className="h-5 w-5 text-emerald-700" />
                    {!isSunday && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-emerald-800">
                        {isSaturday
                          ? formatMoney(
                              settings.saturdayOtRate +
                                (bonusPreview.eligible
                                  ? settings.saturdayBonusRate
                                  : 0),
                              currency
                            )
                          : formatMoney(settings.weekdayRate, currency)}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">
                      Worked (ရုံးတက်တယ်)
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {isSunday
                        ? 'Sundays are rest days'
                        : isSaturday
                          ? 'Logs Saturday OT shift'
                          : 'Logs full weekday attendance'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setStep('reason')}
                  className="flex flex-col items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-4 text-left transition-colors hover:bg-slate-100 hover:border-slate-300 text-slate-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center justify-between w-full">
                    <CalendarOff className="h-5 w-5 text-slate-700" />
                    <span className="text-xs font-medium text-slate-600">
                      Choose reason →
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-sm">
                      Did Not Work (မတက်ဘူး)
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Holiday, Full Leave, or Half-Day
                    </p>
                  </div>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">
                    Select reason for not working full day
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep('primary')}
                    disabled={saving}
                  >
                    Back
                  </Button>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleAction('HOLIDAY')}
                  className="w-full flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-left transition-colors hover:bg-slate-100 hover:border-slate-300 cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <Coffee className="h-4 w-4 text-slate-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Holiday / Off-Day
                      </p>
                      <p className="text-xs text-slate-600">
                        Earns 0 · Preserves Saturday attendance bonus eligibility
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-medium tabular-nums text-slate-700 shrink-0">
                    {formatMoney(0, currency)}
                  </span>
                </button>

                {isWeekday && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleAction('HALF_DAY')}
                      className="w-full flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 text-left transition-colors hover:bg-amber-50 hover:border-amber-400 cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <Clock className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            Half-Day Leave
                          </p>
                          <p className="text-xs text-amber-800">
                            Earns half-day rate · Disqualifies Saturday bonus
                            for this week
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold tabular-nums text-amber-900 shrink-0">
                        {formatMoney(settings.halfDayRate, currency)}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleAction('FULL_LEAVE')}
                      className="w-full flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50/60 p-3.5 text-left transition-colors hover:bg-rose-50 hover:border-rose-400 cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <XCircle className="h-4 w-4 text-rose-700 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            Full Leave
                          </p>
                          <p className="text-xs text-rose-800">
                            Earns 0 · Disqualifies Saturday bonus for this week
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums text-rose-800 shrink-0">
                        {formatMoney(0, currency)}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}

            <Separator />

            <DialogFooter className="flex items-center justify-between sm:justify-between gap-2">
              {existingLog ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClear}
                  disabled={saving}
                  className="text-rose-700 border-rose-200 hover:bg-rose-50 hover:text-rose-800"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear Entry
                </Button>
              ) : (
                <span />
              )}
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Cancel
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
