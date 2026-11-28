import { Info, Save } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import {
  updateSettingsSchema,
  type SalarySettingDTO,
} from '../../shared/schemas';
import { ApiError, settingsApi } from '../lib/api';
import { formatMoney } from '../lib/utils';
import { Button } from './ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Separator } from './ui/separator';

interface SalarySettingsViewProps {
  settings: SalarySettingDTO;
  onSettingsUpdated: (updated: SalarySettingDTO) => void;
}

export function SalarySettingsView({
  settings,
  onSettingsUpdated,
}: SalarySettingsViewProps) {
  const [weekdayRate, setWeekdayRate] = React.useState(
    String(settings.weekdayRate)
  );
  const [halfDayRate, setHalfDayRate] = React.useState(
    String(settings.halfDayRate)
  );
  const [saturdayOtRate, setSaturdayOtRate] = React.useState(
    String(settings.saturdayOtRate)
  );
  const [saturdayBonusRate, setSaturdayBonusRate] = React.useState(
    String(settings.saturdayBonusRate)
  );
  const [currency, setCurrency] = React.useState(settings.currency);
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    setWeekdayRate(String(settings.weekdayRate));
    setHalfDayRate(String(settings.halfDayRate));
    setSaturdayOtRate(String(settings.saturdayOtRate));
    setSaturdayBonusRate(String(settings.saturdayBonusRate));
    setCurrency(settings.currency);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = updateSettingsSchema.safeParse({
      weekdayRate,
      halfDayRate,
      saturdayOtRate,
      saturdayBonusRate,
      currency,
    });

    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? 'Please enter valid salary rates'
      );
      return;
    }

    setSaving(true);
    try {
      const res = await settingsApi.update(parsed.data);
      onSettingsUpdated(res.settings);
      toast.success(
        'Salary rates updated. New rates apply to future entries going forward.'
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Failed to update salary settings';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const parsedPreviewOt = Number(saturdayOtRate) || 0;
  const parsedPreviewBonus = Number(saturdayBonusRate) || 0;
  const previewCurrency = currency.trim().toUpperCase() || 'MMK';

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          Salary Rate Settings
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configure your personal daily, half-day, and Saturday overtime rates
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
        <Info className="h-4 w-4 text-slate-600 mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          <strong>Forward-only snapshotting:</strong> Updating your rates here
          applies only to newly recorded entries going forward. Past attendance
          logs and settled payout records keep their original rate snapshots.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pay Rates Configuration</CardTitle>
          <CardDescription>
            Customize how each attendance status calculates earnings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
              >
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="weekday-rate">Weekday Daily Rate (Mon–Fri)</Label>
                <Input
                  id="weekday-rate"
                  type="number"
                  min={0}
                  step="any"
                  className="font-mono tabular-nums"
                  value={weekdayRate}
                  onChange={(e) => setWeekdayRate(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Paid for a full worked weekday (default: 23,000)
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="halfday-rate">Half-Day Leave Rate</Label>
                <Input
                  id="halfday-rate"
                  type="number"
                  min={0}
                  step="any"
                  className="font-mono tabular-nums"
                  value={halfDayRate}
                  onChange={(e) => setHalfDayRate(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Paid for half-day leave on Mon–Fri (default: 11,500)
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sat-ot-rate">Saturday OT Base Rate</Label>
                <Input
                  id="sat-ot-rate"
                  type="number"
                  min={0}
                  step="any"
                  className="font-mono tabular-nums"
                  value={saturdayOtRate}
                  onChange={(e) => setSaturdayOtRate(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Base pay for working on Saturday (default: 25,000)
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sat-bonus-rate">
                  Saturday Attendance Bonus
                </Label>
                <Input
                  id="sat-bonus-rate"
                  type="number"
                  min={0}
                  step="any"
                  className="font-mono tabular-nums"
                  value={saturdayBonusRate}
                  onChange={(e) => setSaturdayBonusRate(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Added when Mon–Fri has zero leaves (default: 3,000)
                </p>
              </div>
            </div>

            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="currency-code">Currency Label</Label>
              <Input
                id="currency-code"
                type="text"
                maxLength={10}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                required
              />
            </div>

            <Separator />

            <div className="rounded-lg border border-border bg-slate-50/70 p-4 space-y-1.5 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Saturday OT Rule Preview
              </p>
              <p>
                With 0 leaves Mon–Fri (holidays allowed):{' '}
                <span className="font-mono font-semibold tabular-nums text-indigo-700">
                  {formatMoney(
                    parsedPreviewOt + parsedPreviewBonus,
                    previewCurrency
                  )}
                </span>
              </p>
              <p>
                With any full or half-day leave Mon–Fri:{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatMoney(parsedPreviewOt, previewCurrency)}
                </span>
              </p>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? 'Saving Rates...' : 'Save Salary Rates'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
