import React, { useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Mic,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { edgeAiClient } from '@/services/edgeAiClient';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog, SectionHeader } from '@/components/ui/Primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import type { AuthUser } from '@/services/api';
import type { ExchangeRateResult } from '@/services/exchangeRates';
import type { CurrencyCode, UserSettings } from '@/types/finance';
import { CURRENCIES } from '@/utils/finance';

interface SettingsPageProps {
  settings: UserSettings;
  authUser: AuthUser;
  onUpdateSettings: (updates: Partial<UserSettings>) => void;
  onChangeCurrency: (currency: CurrencyCode) => Promise<ExchangeRateResult | null>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onSendDueEmailNow: () => Promise<{ ok: boolean; dueCount: number; emailSent: boolean; message: string }>;
  onExport: () => void;
  onImport: (jsonText: string) => boolean;
  onResetDemo: () => void;
}

export function SettingsPage({
  settings,
  authUser,
  onUpdateSettings,
  onChangeCurrency,
  onChangePassword,
  onSendDueEmailNow,
  onExport,
  onImport,
  onResetDemo,
}: SettingsPageProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [convertingCurrency, setConvertingCurrency] = useState(false);
  const [conversionInfo, setConversionInfo] = useState<ExchangeRateResult | null>(null);
  const [conversionError, setConversionError] = useState<string | null>(null);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);

  const [sttLoading, setSttLoading] = useState(false);
  const [sttProgress, setSttProgress] = useState(edgeAiClient.sttReady ? 100 : 0);
  const [sttReady, setSttReady] = useState(edgeAiClient.sttReady);
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmProgress, setLlmProgress] = useState(edgeAiClient.llmReady ? 100 : 0);
  const [llmReady, setLlmReady] = useState(edgeAiClient.llmReady);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleDownloadStt = async () => {
    setAiError(null);
    setSttLoading(true);
    const unsub = edgeAiClient.onProgress((ev) => {
      if (ev.model === 'stt' && typeof ev.progress === 'number') setSttProgress(ev.progress);
    });
    try {
      await edgeAiClient.loadSttModel();
      setSttProgress(100);
      setSttReady(true);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to download Whisper STT model');
    } finally {
      unsub();
      setSttLoading(false);
    }
  };

  const handleDownloadLlm = async () => {
    setAiError(null);
    setLlmLoading(true);
    const unsub = edgeAiClient.onProgress((ev) => {
      if (ev.model === 'llm' && typeof ev.progress === 'number') setLlmProgress(ev.progress);
    });
    try {
      await edgeAiClient.loadLlmModel();
      setLlmProgress(100);
      setLlmReady(true);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to download Offline Edge LLM');
    } finally {
      unsub();
      setLlmLoading(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImport(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('Your password has been updated and a confirmation email was sent.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings & Security"
        subtitle="Personalize your workspace, change your password, and manage encrypted backups."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile &amp; Preferences</CardTitle>
            <CardDescription>Applies across your workspace and new budgets.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Workspace / Profile Name</Label>
              <Input
                type="text"
                value={settings.userName}
                onChange={(e) => onUpdateSettings({ userName: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Default Currency (Live Conversion)</Label>
              <Select
                value={settings.defaultCurrency}
                disabled={convertingCurrency}
                onValueChange={async (v) => {
                  const next = v as CurrencyCode;
                  if (next === settings.defaultCurrency) return;
                  setConversionError(null);
                  setConvertingCurrency(true);
                  try {
                    const res = await onChangeCurrency(next);
                    if (res) setConversionInfo(res);
                  } catch (err) {
                    setConversionError(
                      err instanceof Error ? err.message : 'Currency conversion failed'
                    );
                  } finally {
                    setConvertingCurrency(false);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(CURRENCIES).map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.symbol} · {c.name} ({c.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {convertingCurrency && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin text-primary" />
                  Fetching live exchange rate &amp; converting budgets…
                </p>
              )}
              {conversionInfo && !convertingCurrency && (
                <p className="text-xs text-primary">
                  Converted at 1 {conversionInfo.base} = {conversionInfo.rate.toFixed(4)}{' '}
                  {conversionInfo.quote} ({conversionInfo.source} · {conversionInfo.date})
                </p>
              )}
              {conversionError && (
                <p className="text-xs font-medium text-destructive">{conversionError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Emergency Fund Target (Months of Essential Expenses)</Label>
              <Input
                type="number"
                min={1}
                max={24}
                value={settings.emergencyFundMonths}
                onChange={(e) =>
                  onUpdateSettings({
                    emergencyFundMonths: Math.max(1, Number(e.target.value) || 3),
                  })
                }
                className="tabular-nums"
              />
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <Checkbox
                id="compact-numbers"
                checked={settings.compactNumbers}
                onCheckedChange={(checked) =>
                  onUpdateSettings({ compactNumbers: Boolean(checked) })
                }
              />
              <Label htmlFor="compact-numbers" className="font-normal text-sm cursor-pointer">
                Use compact currency formatting on Dashboard KPI cards (e.g. ₦187.6k)
              </Label>
            </div>
          </CardContent>
        </Card>

        {/* Account Security & Change Password */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Account Security &amp; Password</CardTitle>
                <CardDescription className="mt-1">{authUser.email}</CardDescription>
              </div>
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              {pwError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {pwSuccess}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="cp-current">Current Password</Label>
                <div className="relative">
                  <Input
                    id="cp-current"
                    type={showCurrent ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((p) => !p)}
                    aria-label={showCurrent ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-new">New Password</Label>
                <div className="relative">
                  <Input
                    id="cp-new"
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Min 8 chars, include a letter & number"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((p) => !p)}
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-confirm">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="cp-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={pwLoading} className="w-full">
                {pwLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                {pwLoading ? 'Updating password...' : 'Change Password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Payment Reminders & Cron Notifications */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Essential Expense Reminders &amp; Notifications</CardTitle>
                <CardDescription className="mt-1">
                  Automated daily cron job (08:00 UTC) checks your Essential Expenses and sends email
                  &amp; in-app alerts when payments are due or overdue.
                </CardDescription>
              </div>
              <Badge variant={settings.emailRemindersEnabled !== false ? 'emerald' : 'neutral'}>
                <Bell className="h-3 w-3" />
                {settings.emailRemindersEnabled !== false ? 'Active' : 'Paused'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="email-reminders"
                    checked={settings.emailRemindersEnabled !== false}
                    onCheckedChange={(checked) =>
                      onUpdateSettings({ emailRemindersEnabled: Boolean(checked) })
                    }
                  />
                  <Label htmlFor="email-reminders" className="text-sm font-normal cursor-pointer">
                    Send daily email reminders to <strong>{authUser.email}</strong>
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="browser-notifs"
                    checked={Boolean(settings.browserNotificationsEnabled)}
                    onCheckedChange={async (checked) => {
                      const want = Boolean(checked);
                      if (want && typeof Notification !== 'undefined') {
                        const perm = await Notification.requestPermission();
                        if (perm !== 'granted') {
                          setReminderFeedback(
                            'Browser notification permission was blocked. Allow notifications in your browser settings.'
                          );
                          return;
                        }
                      }
                      onUpdateSettings({ browserNotificationsEnabled: want });
                    }}
                  />
                  <Label htmlFor="browser-notifs" className="text-sm font-normal cursor-pointer">
                    Enable desktop / browser notifications for due expenses
                  </Label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Remind Me Before Due Date</Label>
                <Select
                  value={String(settings.remindDaysBefore ?? 1)}
                  onValueChange={(v) => onUpdateSettings({ remindDaysBefore: Number(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">On the due date</SelectItem>
                    <SelectItem value="1">1 day before due date</SelectItem>
                    <SelectItem value="2">2 days before due date</SelectItem>
                    <SelectItem value="3">3 days before due date</SelectItem>
                    <SelectItem value="5">5 days before due date</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {reminderFeedback && (
              <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-foreground">
                {reminderFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="outline"
                disabled={sendingReminder}
                onClick={async () => {
                  setSendingReminder(true);
                  setReminderFeedback(null);
                  try {
                    const res = await onSendDueEmailNow();
                    setReminderFeedback(res.message);
                  } catch (err) {
                    setReminderFeedback(
                      err instanceof Error ? err.message : 'Failed to check/send reminder'
                    );
                  } finally {
                    setSendingReminder(false);
                  }
                }}
              >
                {sendingReminder ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4" />
                )}
                {sendingReminder ? 'Checking due expenses…' : 'Check & Send Reminder Email Now'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Voice & Offline Edge AI */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Voice Assistant &amp; Offline Edge AI</CardTitle>
                <CardDescription className="mt-1">
                  100% free in-browser speech-to-text and offline command parsing. Download models
                  once to cache them in your browser for offline use.
                </CardDescription>
              </div>
              <Badge variant="emerald">
                <Cpu className="h-3 w-3" />
                Free Edge AI
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="prefer-offline-stt"
                checked={Boolean(settings.preferOfflineStt)}
                onCheckedChange={(checked) =>
                  onUpdateSettings({ preferOfflineStt: Boolean(checked) })
                }
              />
              <Label htmlFor="prefer-offline-stt" className="text-sm font-normal cursor-pointer">
                Always use Offline Whisper Tiny STT (instead of browser Web Speech API)
              </Label>
            </div>

            {aiError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {aiError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Offline Speech-to-Text (Whisper Tiny)
                    </p>
                    <p className="text-xs text-muted-foreground">~40 MB quantized ONNX · Cached offline</p>
                  </div>
                  {sttReady && <Badge variant="paid">Ready</Badge>}
                </div>
                {(sttLoading || sttProgress > 0) && (
                  <Progress value={sttProgress} className="h-2" />
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={sttLoading}
                  onClick={handleDownloadStt}
                  className="w-full"
                >
                  {sttLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                  {sttLoading
                    ? `Downloading… ${sttProgress}%`
                    : sttReady
                    ? 'Cached & Ready Offline'
                    : 'Download Offline STT (~40 MB)'}
                </Button>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Offline Edge LLM (SmolLM2-360M)
                    </p>
                    <p className="text-xs text-muted-foreground">
                      ~250 MB quantized q4 · Handles complex voice phrases offline
                    </p>
                  </div>
                  {llmReady && <Badge variant="paid">Ready</Badge>}
                </div>
                {(llmLoading || llmProgress > 0) && (
                  <Progress value={llmProgress} className="h-2" />
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={llmLoading}
                  onClick={handleDownloadLlm}
                  className="w-full"
                >
                  {llmLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Cpu className="h-3.5 w-3.5" />
                  )}
                  {llmLoading
                    ? `Downloading… ${llmProgress}%`
                    : llmReady
                    ? 'Cached & Ready Offline'
                    : 'Download Offline Edge LLM (~250 MB)'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Data Backup & Restore */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Cloud &amp; JSON Backup</CardTitle>
            <CardDescription>
              Your workspace is synced directly to MongoDB Atlas. You can also export or import a
              local JSON snapshot anytime.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button onClick={onExport} className="w-full">
                <Download className="h-4 w-4" />
                Export All Budgets (JSON Backup)
              </Button>

              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button variant="outline" onClick={() => fileRef.current?.click()} className="w-full">
                <Upload className="h-4 w-4" />
                Import Backup JSON
              </Button>
            </div>

            <Separator className="my-2" />

            <Button
              variant="destructive"
              onClick={() => setResetDialogOpen(true)}
              className="w-full sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Workspace (Start Fresh)
            </Button>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        onConfirm={onResetDemo}
        title="Reset Workspace"
        description="Reset your workspace to a fresh blank budget? All current budgets, goals, and payment records will be permanently cleared."
        confirmLabel="Yes, Reset Workspace"
      />
    </div>
  );
}
