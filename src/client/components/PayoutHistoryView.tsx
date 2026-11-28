import { Calendar, Download, Eye, Lock } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import type { PayoutRecordDTO } from '../../shared/schemas';
import { ApiError, payoutsApi } from '../lib/api';
import { buildPayoutsCsv, downloadCsvFile } from '../lib/csv';
import {
  cn,
  formatMoney,
  formatShortDate,
  STATUS_META,
} from '../lib/utils';
import { Button } from './ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Separator } from './ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './ui/table';

interface PayoutHistoryViewProps {
  currency: string;
  refreshSignal: number;
  onNavigateToCalendar: () => void;
}

export function PayoutHistoryView({
  currency,
  refreshSignal,
  onNavigateToCalendar,
}: PayoutHistoryViewProps) {
  const [payouts, setPayouts] = React.useState<PayoutRecordDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedPayout, setSelectedPayout] =
    React.useState<PayoutRecordDTO | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    payoutsApi
      .list()
      .then((res) => {
        if (active) setPayouts(res.payouts);
      })
      .catch((err) => {
        toast.error(
          err instanceof ApiError
            ? err.message
            : 'Failed to load payout history'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshSignal]);

  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await payoutsApi.getById(id);
      setSelectedPayout(res.payout);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Unable to load payout details'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const currentYear = String(new Date().getFullYear());
  const currentYearPayouts = React.useMemo(
    () => payouts.filter((p) => p.payoutDate.startsWith(`${currentYear}-`)),
    [payouts, currentYear]
  );

  const handleDownloadCsv = () => {
    if (currentYearPayouts.length === 0) {
      toast.error(`No settled payouts found for ${currentYear}`);
      return;
    }

    const csv = buildPayoutsCsv(currentYearPayouts, currency);
    downloadCsvFile(`dayledger-payouts-${currentYear}.csv`, csv);
    toast.success(
      `Exported ${currentYearPayouts.length} payout${currentYearPayouts.length === 1 ? '' : 's'} for ${currentYear}`
    );
  };

  const lifetimeTotal = payouts.reduce((acc, p) => acc + p.totalAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Payout History
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Immutable records of settled salary cycles and locked daily logs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="text-left sm:text-right">
            <p className="text-xs text-muted-foreground">
              Total Settled Across {payouts.length} Payouts
            </p>
            <p className="font-mono text-xl font-bold tabular-nums text-foreground">
              {formatMoney(lifetimeTotal, currency)}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleDownloadCsv}
            disabled={loading || currentYearPayouts.length === 0}
            className="whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Download CSV ({currentYear})
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-11 rounded-md bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : payouts.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <Calendar className="h-9 w-9 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">
                  No settled payouts yet
                </p>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Log your daily attendance on the calendar and click Settle /
                  Payout Salary whenever you receive a payment.
                </p>
              </div>
              <Button type="button" onClick={onNavigateToCalendar}>
                Go to Attendance Calendar
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payout Date</TableHead>
                  <TableHead>Period Covered</TableHead>
                  <TableHead>Attendance Breakdown</TableHead>
                  <TableHead className="text-right">Total Paid</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payouts.map((payout) => (
                  <TableRow key={payout.id}>
                    <TableCell className="font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                      {formatShortDate(payout.payoutDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <span>{formatShortDate(payout.startDate)}</span>
                      <span className="mx-1.5">–</span>
                      <span>{formatShortDate(payout.endDate)}</span>
                      <span className="mx-1.5">·</span>
                      <span>{payout.totalLogsCount} days</span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {payout.workedDaysCount} Worked · {payout.halfDaysCount}{' '}
                      Half-Day · {payout.saturdayOtCount} Sat OT (
                      {payout.saturdayBonusCount} Bonus) ·{' '}
                      {payout.fullLeaveCount} Leave · {payout.holidayCount}{' '}
                      Holiday
                      {payout.note && (
                        <p className="text-slate-500 mt-0.5 truncate max-w-xs">
                          Note: {payout.note}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {formatMoney(payout.totalAmount, currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={detailLoading}
                        onClick={() => handleOpenDetail(payout.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedPayout)}
        onOpenChange={(open) => {
          if (!open) setSelectedPayout(null);
        }}
      >
        <DialogContent className="sm:max-w-[640px]">
          {selectedPayout && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span>
                    Payout on {formatShortDate(selectedPayout.payoutDate)}
                  </span>
                  <Lock className="h-4 w-4 text-slate-500" />
                </DialogTitle>
                <DialogDescription>
                  Period: {formatShortDate(selectedPayout.startDate)} –{' '}
                  {formatShortDate(selectedPayout.endDate)} ·{' '}
                  {selectedPayout.totalLogsCount} locked days
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-slate-50/70 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Weekday Pay</p>
                    <p className="font-mono font-semibold tabular-nums text-sm mt-0.5">
                      {formatMoney(selectedPayout.weekdayTotal, currency)}
                    </p>
                    <p className="text-slate-500">
                      {selectedPayout.workedDaysCount} days
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Half-Day Pay</p>
                    <p className="font-mono font-semibold tabular-nums text-sm mt-0.5">
                      {formatMoney(selectedPayout.halfDayTotal, currency)}
                    </p>
                    <p className="text-slate-500">
                      {selectedPayout.halfDaysCount} days
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Saturday OT</p>
                    <p className="font-mono font-semibold tabular-nums text-sm mt-0.5">
                      {formatMoney(selectedPayout.saturdayOtTotal, currency)}
                    </p>
                    <p className="text-slate-500">
                      {selectedPayout.saturdayOtCount} days
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Sat Bonus</p>
                    <p className="font-mono font-semibold tabular-nums text-sm mt-0.5 text-indigo-700">
                      {formatMoney(selectedPayout.bonusTotal, currency)}
                    </p>
                    <p className="text-slate-500">
                      {selectedPayout.saturdayBonusCount} earned
                    </p>
                  </div>
                </div>

                {selectedPayout.note && (
                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-900">Note:</span>{' '}
                    {selectedPayout.note}
                  </p>
                )}

                <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Base</TableHead>
                        <TableHead className="text-right">Bonus</TableHead>
                        <TableHead className="text-right">Earned</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedPayout.attendanceLogs?.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-mono text-xs tabular-nums whitespace-nowrap">
                            {log.date}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span
                              className={cn(
                                'font-medium',
                                STATUS_META[log.status].textClass
                              )}
                            >
                              {STATUS_META[log.status].label}
                            </span>
                            {log.note && (
                              <span className="block text-slate-500 text-[11px]">
                                {log.note}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs tabular-nums">
                            {formatMoney(log.basePay, currency)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs tabular-nums text-indigo-700">
                            {log.bonusPay > 0
                              ? `+${formatMoney(log.bonusPay, currency)}`
                              : '0'}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                            {formatMoney(log.totalEarned, currency)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">
                    Total Settled Payout
                  </span>
                  <span className="font-mono text-lg font-bold tabular-nums text-foreground">
                    {formatMoney(selectedPayout.totalAmount, currency)}
                  </span>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedPayout(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
