import { ArrowUpRight, Wallet } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import type {
  AttendanceAction,
  AttendanceLogDTO,
  SalarySettingDTO,
  UnsettledSummaryDTO,
} from '../../shared/schemas';
import { ApiError, attendanceApi, payoutsApi } from '../lib/api';
import {
  formatMoney,
  formatShortDate,
  getCurrentMonthString,
} from '../lib/utils';
import { AttendanceCalendar } from './AttendanceCalendar';
import { AttendanceLogDialog } from './AttendanceLogDialog';
import { SettlePayoutDialog } from './SettlePayoutDialog';
import { Button } from './ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './ui/card';
import { Separator } from './ui/separator';

interface DashboardViewProps {
  settings: SalarySettingDTO;
  onNavigateToSettings: () => void;
  onPayoutSettled: () => void;
}

const EMPTY_SUMMARY: UnsettledSummaryDTO = {
  totalAmount: 0,
  weekdayTotal: 0,
  halfDayTotal: 0,
  saturdayOtTotal: 0,
  bonusTotal: 0,
  workedDaysCount: 0,
  halfDaysCount: 0,
  saturdayOtCount: 0,
  saturdayBonusCount: 0,
  fullLeaveCount: 0,
  holidayCount: 0,
  totalLogsCount: 0,
  startDate: null,
  endDate: null,
};

export function DashboardView({
  settings,
  onNavigateToSettings,
  onPayoutSettled,
}: DashboardViewProps) {
  const [month, setMonth] = React.useState(getCurrentMonthString());
  const [logs, setLogs] = React.useState<AttendanceLogDTO[]>([]);
  const [unsettledLogs, setUnsettledLogs] = React.useState<AttendanceLogDTO[]>(
    []
  );
  const [summary, setSummary] =
    React.useState<UnsettledSummaryDTO>(EMPTY_SUMMARY);
  const [loading, setLoading] = React.useState(true);
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);
  const [logDialogOpen, setLogDialogOpen] = React.useState(false);
  const [settleDialogOpen, setSettleDialogOpen] = React.useState(false);

  const loadMonthData = React.useCallback(async (targetMonth: string) => {
    setLoading(true);
    try {
      const res = await attendanceApi.listByMonth(targetMonth);
      setLogs(res.logs);
      setUnsettledLogs(res.unsettledLogs);
      setSummary(res.unsettledSummary);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Failed to load attendance data'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadMonthData(month);
  }, [month, loadMonthData]);

  const logsByDate = React.useMemo(() => {
    const map = new Map<string, AttendanceLogDTO>();
    for (const log of logs) {
      map.set(log.date, log);
    }
    return map;
  }, [logs]);

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    setLogDialogOpen(true);
  };

  const handleSaveDay = async (
    date: string,
    action: AttendanceAction,
    note?: string
  ) => {
    try {
      await attendanceApi.logDay({ date, action, note });
      toast.success(`Saved entry for ${formatShortDate(date)}`);
      await loadMonthData(month);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to save entry';
      toast.error(msg);
      throw err;
    }
  };

  const handleDeleteDay = async (date: string) => {
    try {
      await attendanceApi.deleteDay(date);
      toast.success(`Cleared entry for ${formatShortDate(date)}`);
      await loadMonthData(month);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to clear entry';
      toast.error(msg);
      throw err;
    }
  };

  const handleConfirmSettle = async (payoutDate: string, note?: string) => {
    try {
      const res = await payoutsApi.settle({ payoutDate, note });
      toast.success(
        `Settled ${formatMoney(res.payout.totalAmount, settings.currency)} across ${res.payout.totalLogsCount} days`
      );
      await loadMonthData(month);
      onPayoutSettled();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to settle payout';
      toast.error(msg);
      throw err;
    }
  };

  const currency = settings.currency;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8">
        <AttendanceCalendar
          month={month}
          onMonthChange={setMonth}
          logsByDate={logsByDate}
          currency={currency}
          loading={loading}
          onSelectDate={handleSelectDate}
        />
      </div>

      <div className="lg:col-span-4 space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <CardDescription className="text-xs font-medium text-slate-500">
              Unsettled Balance
            </CardDescription>
            <CardTitle className="font-mono text-3xl font-bold tracking-tight tabular-nums text-foreground">
              {formatMoney(summary.totalAmount, currency)}
            </CardTitle>
            <p className="text-xs text-muted-foreground pt-1">
              {summary.startDate && summary.endDate
                ? `${formatShortDate(summary.startDate)} – ${formatShortDate(summary.endDate)} · ${summary.totalLogsCount} logged days`
                : 'No unsettled logs in current cycle'}
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Weekday Work ({summary.workedDaysCount})
                </span>
                <span className="font-mono tabular-nums font-medium text-foreground">
                  {formatMoney(summary.weekdayTotal, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Half-Day Leave ({summary.halfDaysCount})
                </span>
                <span className="font-mono tabular-nums font-medium text-foreground">
                  {formatMoney(summary.halfDayTotal, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Saturday OT Base ({summary.saturdayOtCount})
                </span>
                <span className="font-mono tabular-nums font-medium text-foreground">
                  {formatMoney(summary.saturdayOtTotal, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Saturday Bonus ({summary.saturdayBonusCount})
                </span>
                <span className="font-mono tabular-nums font-medium text-indigo-700">
                  {formatMoney(summary.bonusTotal, currency)}
                </span>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Non-paid days logged</span>
              <span className="font-mono tabular-nums">
                {summary.fullLeaveCount} Full Leave · {summary.holidayCount}{' '}
                Holiday
              </span>
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={summary.totalLogsCount === 0}
              onClick={() => setSettleDialogOpen(true)}
            >
              <Wallet className="h-4 w-4" />
              Settle / Payout Salary
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">
                Current Active Rates
              </CardTitle>
              <button
                type="button"
                onClick={onNavigateToSettings}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Edit Rates
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <CardDescription className="text-xs">
              Applied to newly recorded entries going forward
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1">
              <span className="text-muted-foreground">Weekday Daily Rate</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {formatMoney(settings.weekdayRate, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-t border-border">
              <span className="text-muted-foreground">Half-Day Leave Rate</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {formatMoney(settings.halfDayRate, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-t border-border">
              <span className="text-muted-foreground">Saturday OT Base</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {formatMoney(settings.saturdayOtRate, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 border-t border-border">
              <span className="text-muted-foreground">
                Saturday Attendance Bonus
              </span>
              <span className="font-mono tabular-nums font-medium text-indigo-700">
                +{formatMoney(settings.saturdayBonusRate, currency)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <AttendanceLogDialog
        open={logDialogOpen}
        onOpenChange={setLogDialogOpen}
        date={selectedDate}
        existingLog={selectedDate ? logsByDate.get(selectedDate) : undefined}
        logsByDate={logsByDate}
        settings={settings}
        onSave={handleSaveDay}
        onDelete={handleDeleteDay}
      />

      <SettlePayoutDialog
        open={settleDialogOpen}
        onOpenChange={setSettleDialogOpen}
        summary={summary}
        unsettledLogs={unsettledLogs}
        currency={currency}
        onConfirmSettle={handleConfirmSettle}
      />
    </div>
  );
}
