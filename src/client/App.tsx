import { LogOut } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import type { SalarySettingDTO, UserDTO } from '../shared/schemas';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { PayoutHistoryView } from './components/PayoutHistoryView';
import { SalarySettingsView } from './components/SalarySettingsView';
import { Button } from './components/ui/button';
import { authApi, setUnauthorizedHandler } from './lib/api';
import { cn } from './lib/utils';

type NavTab = 'dashboard' | 'history' | 'settings';

export default function App() {
  const [user, setUser] = React.useState<UserDTO | null>(null);
  const [settings, setSettings] = React.useState<SalarySettingDTO | null>(null);
  const [bootstrapping, setBootstrapping] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<NavTab>('dashboard');
  const [payoutRefreshSignal, setPayoutRefreshSignal] = React.useState(0);

  React.useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSettings(null);
      toast.error('Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  React.useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (active) {
          setUser(res.user);
          setSettings(res.settings);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setSettings(null);
        }
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = (
    nextUser: UserDTO,
    nextSettings: SalarySettingDTO
  ) => {
    setUser(nextUser);
    setSettings(nextSettings);
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
      setUser(null);
      setSettings(null);
      toast.success('Signed out');
    } catch {
      toast.error('Failed to sign out');
    }
  };

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-full max-w-md px-6 space-y-3">
          <div className="h-6 w-32 rounded bg-slate-200 animate-pulse mx-auto" />
          <div className="h-32 rounded-xl bg-slate-100 border border-border animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user || !settings) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'dashboard', label: 'Calendar' },
    { id: 'history', label: 'Payout History' },
    { id: 'settings', label: 'Salary Settings' },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-lg font-bold tracking-tight text-foreground whitespace-nowrap shrink-0 cursor-pointer"
          >
            DayLedger
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer',
                    active
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-sm text-muted-foreground truncate max-w-[160px]">
              {user.name}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden border-t border-border px-4 gap-5 overflow-x-auto"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  'py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer',
                  active
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-600'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            settings={settings}
            onNavigateToSettings={() => setActiveTab('settings')}
            onPayoutSettled={() => setPayoutRefreshSignal((n) => n + 1)}
          />
        )}

        {activeTab === 'history' && (
          <PayoutHistoryView
            currency={settings.currency}
            refreshSignal={payoutRefreshSignal}
            onNavigateToCalendar={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'settings' && (
          <SalarySettingsView
            settings={settings}
            onSettingsUpdated={(updated) => setSettings(updated)}
          />
        )}
      </main>
    </div>
  );
}
