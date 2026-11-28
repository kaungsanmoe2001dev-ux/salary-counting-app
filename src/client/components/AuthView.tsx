import { CalendarCheck2, Lock, ShieldCheck } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import {
  loginSchema,
  registerSchema,
  type SalarySettingDTO,
  type UserDTO,
} from '../../shared/schemas';
import { ApiError, authApi } from '../lib/api';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

interface AuthViewProps {
  onAuthenticated: (user: UserDTO, settings: SalarySettingDTO) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = React.useState<'login' | 'register'>('login');
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid login details');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login(parsed.data);
      toast.success(`Welcome back, ${res.user.name}`);
      onAuthenticated(res.user, res.settings);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to sign in right now';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? 'Invalid registration details'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.register(parsed.data);
      toast.success('Account created. Default salary rates initialized.');
      onAuthenticated(res.user, res.settings);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to create account right now';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold tracking-tight text-slate-600">
              DayLedger
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground text-balance">
              Daily attendance and manual-payout payroll, kept exact.
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed max-w-xl">
              Track weekday attendance, leaves, holidays, and Saturday overtime
              with automatic weekly bonus rules and immutable salary settlement
              records.
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-border">
            <div className="flex items-start gap-3">
              <CalendarCheck2 className="h-5 w-5 text-emerald-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Weekly Saturday Bonus Evaluation
                </p>
                <p className="text-sm text-muted-foreground">
                  Holidays preserve bonus eligibility; any weekday full or
                  half-day leave automatically adjusts unsettled Saturday OT.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-indigo-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Rate Snapshotting Per Day
                </p>
                <p className="text-sm text-muted-foreground">
                  Each logged day stores your exact rates at entry time so
                  future salary changes never alter past figures.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Flexible Manual Settlements
                </p>
                <p className="text-sm text-muted-foreground">
                  Settle salary on any date you get paid, locking settled logs
                  into a permanent payout breakdown.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <Card className="w-full max-w-md mx-auto">
            <CardHeader>
              <CardTitle>
                {mode === 'login' ? 'Sign in to DayLedger' : 'Create your ledger'}
              </CardTitle>
              <CardDescription>
                {mode === 'login'
                  ? 'Enter your email and password to access your attendance calendar.'
                  : 'Set up your personal attendance and payroll account.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={mode}
                onValueChange={(val) => {
                  setMode(val as 'login' | 'register');
                  setErrorMsg(null);
                }}
              >
                <TabsList className="grid w-full grid-cols-2 mb-5">
                  <TabsTrigger value="login">Sign In</TabsTrigger>
                  <TabsTrigger value="register">Register</TabsTrigger>
                </TabsList>

                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
                  >
                    {errorMsg}
                  </div>
                )}

                <TabsContent value="login" className="mt-0">
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email">Email</Label>
                      <Input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={submitting}
                    >
                      {submitting ? 'Signing in...' : 'Sign In'}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="register" className="mt-0">
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="register-name">Full Name</Label>
                      <Input
                        id="register-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Aung Kyaw"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="register-email">Email</Label>
                      <Input
                        id="register-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="register-password">Password</Label>
                      <Input
                        id="register-password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={submitting}
                    >
                      {submitting ? 'Creating account...' : 'Create Account'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
