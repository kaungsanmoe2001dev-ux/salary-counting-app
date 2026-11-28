import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import type { AttendanceLogDTO } from '../../shared/schemas';
import {
  buildMondayFirstCalendarGrid,
  cn,
  formatMonthHeading,
  formatPlainNumber,
  getCurrentMonthString,
  getTodayString,
  shiftMonth,
  STATUS_META,
} from '../lib/utils';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

interface AttendanceCalendarProps {
  month: string;
  onMonthChange: (nextMonth: string) => void;
  logsByDate: Map<string, AttendanceLogDTO>;
  currency: string;
  loading: boolean;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function AttendanceCalendar({
  month,
  onMonthChange,
  logsByDate,
  currency,
  loading,
  onSelectDate,
}: AttendanceCalendarProps) {
  const cells = buildMondayFirstCalendarGrid(month);
  const today = getTodayString();
  const currentMonth = getCurrentMonthString();

  return (
    <Card>
      <CardHeader className="pb-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="text-xl font-bold tracking-tight">
              {formatMonthHeading(month)}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Click any date to log attendance, leave, or holiday
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous month"
              onClick={() => onMonthChange(shiftMonth(month, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onMonthChange(currentMonth)}
              disabled={month === currentMonth}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next month"
              onClick={() => onMonthChange(shiftMonth(month, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-1 border-t border-border">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            <span>Worked (Mon–Fri)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
            <span>Saturday OT</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
            <span>Half-Day Leave</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
            <span>Full Leave</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
            <span>Holiday</span>
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Lock className="h-3 w-3" />
            <span>Settled / Locked</span>
          </span>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
          {WEEKDAY_HEADERS.map((day, idx) => (
            <div
              key={day}
              className={cn(
                'text-center text-xs font-semibold py-1',
                idx === 5
                  ? 'text-indigo-700'
                  : idx === 6
                    ? 'text-slate-400'
                    : 'text-slate-600'
              )}
            >
              {day}
            </div>
          ))}
        </div>

        <div
          className={cn(
            'grid grid-cols-7 gap-1.5 sm:gap-2 transition-opacity duration-150',
            loading ? 'opacity-60' : 'opacity-100'
          )}
        >
          {cells.map((cell) => {
            const log = logsByDate.get(cell.date);
            const isToday = cell.date === today;
            const isLocked = Boolean(log?.payoutId);
            const isSunday = cell.dayOfWeek === 0;
            const meta = log ? STATUS_META[log.status] : null;

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => onSelectDate(cell.date)}
                className={cn(
                  'group relative flex flex-col justify-between rounded-lg border p-2 text-left min-h-[76px] sm:min-h-[92px] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  !cell.inCurrentMonth && 'opacity-45',
                  log && meta
                    ? meta.cellClass
                    : isSunday
                      ? 'bg-slate-50/50 border-slate-200/80 hover:border-slate-300'
                      : 'bg-card border-border hover:bg-slate-50 hover:border-slate-300',
                  isLocked && 'opacity-85',
                  isToday && 'ring-2 ring-slate-900 ring-offset-1'
                )}
              >
                <div className="flex items-start justify-between gap-1 w-full">
                  <span
                    className={cn(
                      'font-mono text-xs sm:text-sm font-semibold tabular-nums',
                      isToday ? 'text-slate-950' : 'text-slate-700'
                    )}
                  >
                    {cell.dayNumber}
                  </span>

                  <div className="flex items-center gap-1">
                    {isLocked && (
                      <Lock
                        aria-label="Settled entry"
                        className="h-3 w-3 text-slate-500 shrink-0"
                      />
                    )}
                    {log && meta && (
                      <span
                        className={cn(
                          'h-2 w-2 rounded-full shrink-0',
                          meta.dotClass
                        )}
                      />
                    )}
                  </div>
                </div>

                {log && meta ? (
                  <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                    <p
                      className={cn(
                        'text-[11px] sm:text-xs font-semibold truncate',
                        meta.textClass
                      )}
                    >
                      {meta.shortLabel}
                    </p>

                    {log.status === 'SATURDAY_OT' && (
                      <p
                        className={cn(
                          'text-[10px] font-medium truncate',
                          log.bonusPay > 0
                            ? 'text-indigo-700'
                            : 'text-slate-500'
                        )}
                      >
                        {log.bonusPay > 0
                          ? `+${formatPlainNumber(log.bonusPay)} Bonus`
                          : 'Base only'}
                      </p>
                    )}

                    <p className="hidden sm:block font-mono text-[11px] tabular-nums text-slate-600 truncate">
                      {log.totalEarned > 0
                        ? `${formatPlainNumber(log.totalEarned)} ${currency}`
                        : '0'}
                    </p>
                  </div>
                ) : (
                  <div className="mt-auto">
                    <span className="hidden sm:inline text-[11px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                      Log day
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
