import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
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
import type { CurrencyCode, UserSettings } from '@/types/finance';
import { CURRENCIES } from '@/utils/finance';

interface SettingsPageProps {
  settings: UserSettings;
  onUpdateSettings: (updates: Partial<UserSettings>) => void;
  onExport: () => void;
  onImport: (jsonText: string) => boolean;
  onResetDemo: () => void;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onExport,
  onImport,
  onResetDemo,
}: SettingsPageProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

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

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings & Data Backup"
        subtitle="Personalize your workspace, default currency, emergency fund rule, and browser storage backups."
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
              <Label>Default Currency</Label>
              <Select
                value={settings.defaultCurrency}
                onValueChange={(v) => onUpdateSettings({ defaultCurrency: v as CurrencyCode })}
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

        <Card>
          <CardHeader>
            <CardTitle>Local Storage Backup &amp; Restore</CardTitle>
            <CardDescription>
              Your data is stored privately in your browser (localStorage) with zero backend cost.
              Export a JSON backup to move between devices or keep a safe copy.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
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

            <Separator className="my-2" />

            <Button
              variant="destructive"
              onClick={() => setResetDialogOpen(true)}
              className="w-full"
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
