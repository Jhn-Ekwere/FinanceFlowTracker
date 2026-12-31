import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { edgeAiClient } from '@/services/edgeAiClient';
import {
  parseFinanceCommandLocally,
  type ParsedFinanceAction,
} from '@/services/localCommandParser';
import {
  isWebSpeechSupported,
  requestMicrophonePermission,
  startOfflineAudioRecorder,
  startWebSpeechRecognition,
} from '@/services/webSpeech';
import type { CurrencyCode, FreeSpendingLog } from '@/types/finance';
import { formatCurrency, getTodayISO } from '@/utils/finance';

interface VoiceAssistantDialogProps {
  open: boolean;
  onClose: () => void;
  expenseNames: string[];
  currency: CurrencyCode;
  preferOfflineStt?: boolean;
  onExecuteAction: (action: ParsedFinanceAction) => Promise<void>;
}

const EXAMPLE_COMMANDS = [
  'Add 6500 for rice and beans to groceries',
  'Log 3000 lunch under free spending',
  'Mark water as paid',
  'Deposit 10000 to emergency fund',
  'Remind me to buy cooking gas on Friday',
];

const FREE_CATEGORIES: FreeSpendingLog['category'][] = [
  'Dining',
  'Entertainment',
  'Shopping',
  'Gifts',
  'Subscriptions',
  'Other',
];

export function VoiceAssistantDialog({
  open,
  onClose,
  expenseNames,
  currency,
  preferOfflineStt = false,
  onExecuteAction,
}: VoiceAssistantDialogProps) {
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [parsed, setParsed] = useState<ParsedFinanceAction | null>(null);
  const [parsedBy, setParsedBy] = useState<'instant' | 'edge-llm' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const webSpeechRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const offlineRecorderRef = useRef<{
    stop: () => Promise<Float32Array>;
    cancel: () => void;
  } | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    globalThis.addEventListener('online', onOnline);
    globalThis.addEventListener('offline', onOffline);
    return () => {
      globalThis.removeEventListener('online', onOnline);
      globalThis.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      webSpeechRef.current?.abort();
      webSpeechRef.current = null;
      offlineRecorderRef.current?.cancel();
      offlineRecorderRef.current = null;
      setListening(false);
    }
    return () => {
      webSpeechRef.current?.abort();
      webSpeechRef.current = null;
      offlineRecorderRef.current?.cancel();
      offlineRecorderRef.current = null;
    };
  }, [open]);

  const runParse = async (textToParse: string, forceEdgeLlm = false) => {
    const clean = textToParse.trim();
    if (!clean) return;
    setError(null);
    setParsed(null);

    if (!forceEdgeLlm) {
      const localResult = parseFinanceCommandLocally(clean, {
        expenseNames,
        todayIso: getTodayISO(),
      });
      if (localResult) {
        setParsed(localResult);
        setParsedBy('instant');
        return;
      }
    }

    // Only invoke Offline Edge LLM automatically if it is already loaded; avoid surprise 250MB downloads
    if (!forceEdgeLlm && !edgeAiClient.llmReady) {
      setError(
        'Could not match that command instantly. Try e.g. "Add 6500 for rice to groceries" or "Mark water as paid", or download the Offline Edge LLM in Settings for complex sentences.'
      );
      return;
    }

    // Fallback to Offline Edge LLM (SmolLM2-360M-Instruct in Web Worker)
    setParsing(true);
    try {
      const edgeResult = await edgeAiClient.parseWithEdgeLlm(
        clean,
        expenseNames,
        getTodayISO()
      );
      if (edgeResult && typeof edgeResult.type === 'string') {
        setParsed(edgeResult);
        setParsedBy('edge-llm');
      } else {
        setError(
          'Could not understand that command. Try e.g. "Add 4500 for rice to groceries" or "Mark water as paid".'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not parse command. Try a simpler phrase or download the Offline Edge LLM in Settings.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleToggleMic = async () => {
    setError(null);

    if (listening) {
      setListening(false);
      if (webSpeechRef.current) {
        webSpeechRef.current.stop();
        webSpeechRef.current = null;
        return;
      }
      if (offlineRecorderRef.current) {
        const activeRecorder = offlineRecorderRef.current;
        offlineRecorderRef.current = null;
        setTranscribing(true);
        try {
          const audio = await activeRecorder.stop();
          const text = await edgeAiClient.transcribeOffline(audio);
          setTranscript(text);
          if (text) await runParse(text);
          else setError('No speech detected. Please try speaking clearly.');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Offline transcription failed.');
        } finally {
          setTranscribing(false);
        }
      }
      return;
    }

    const useOfflineWhisper = preferOfflineStt || isOffline || !isWebSpeechSupported();

    // Explicitly request microphone permission so the browser shows the Allow prompt
    const perm = await requestMicrophonePermission();
    if (!perm.granted) {
      setError(perm.error || 'Microphone permission denied. Please allow mic access.');
      return;
    }

    if (!useOfflineWhisper) {
      setListening(true);
      let latest = '';
      webSpeechRef.current = startWebSpeechRecognition({
        onTranscript: (text) => {
          latest = text;
          setTranscript(text);
        },
        onEnd: () => {
          setListening(false);
          webSpeechRef.current = null;
          if (latest.trim()) {
            void runParse(latest);
          }
        },
        onError: (msg) => {
          setListening(false);
          webSpeechRef.current = null;
          setError(msg);
        },
      });
      return;
    }

    // Offline Whisper Tiny recording
    try {
      offlineRecorderRef.current = await startOfflineAudioRecorder();
      setListening(true);
    } catch {
      setError('Microphone access denied or unavailable.');
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runParse(transcript);
  };

  const handleConfirm = async () => {
    if (!parsed) return;
    setExecuting(true);
    setError(null);
    try {
      await onExecuteAction(parsed);
      setParsed(null);
      setTranscript('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to execute action');
    } finally {
      setExecuting(false);
    }
  };

  const usingOfflineWhisper = preferOfflineStt || isOffline || !isWebSpeechSupported();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="emerald" className="gap-1">
              <Cpu className="h-3 w-3" />
              {usingOfflineWhisper ? 'Offline Whisper Edge STT' : 'Voice + Offline Edge AI'}
            </Badge>
            {isOffline && (
              <Badge variant="pending" className="gap-1">
                <WifiOff className="h-3 w-3" />
                Offline Mode
              </Badge>
            )}
          </div>
          <DialogTitle className="pt-1">Voice Finance Assistant</DialogTitle>
          <DialogDescription>
            Speak or type a command to add Groceries spending logs, mark bills paid, log free
            spending, or add reminders.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Mic Button */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 px-4 py-5">
            <button
              type="button"
              disabled={transcribing || parsing}
              onClick={handleToggleMic}
              className={`flex h-16 w-16 items-center justify-center rounded-full shadow-md transition-all cursor-pointer ${
                listening
                  ? 'animate-pulse bg-rose-600 text-white ring-4 ring-rose-200'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
              aria-label={listening ? 'Stop recording' : 'Start speaking'}
            >
              {transcribing || parsing ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : listening ? (
                <MicOff className="h-7 w-7" />
              ) : (
                <Mic className="h-7 w-7" />
              )}
            </button>
            <p className="mt-3 text-xs font-medium text-muted-foreground">
              {transcribing
                ? 'Transcribing offline with Whisper Tiny…'
                : parsing
                ? 'Understanding command with Offline Edge LLM…'
                : listening
                ? usingOfflineWhisper
                  ? 'Recording… tap again when finished speaking'
                  : 'Listening… speak your command'
                : 'Tap the microphone to speak, or type below'}
            </p>
          </div>

          {/* Text Input Fallback */}
          <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
            <Input
              type="text"
              placeholder='e.g. "Add 6500 for rice and beans to groceries"'
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
            <Button type="submit" size="icon" disabled={!transcript.trim() || parsing}>
              <Send className="h-4 w-4" />
            </Button>
          </form>

          {/* Example Chips */}
          {!parsed && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Try saying or clicking:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => {
                      setTranscript(cmd);
                      void runParse(cmd);
                    }}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground cursor-pointer"
                  >
                    “{cmd}”
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Editable Confirmation Preview Card */}
          {parsed && (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  Confirm Action
                </span>
                <Badge variant="neutral" className="text-[10px]">
                  {parsedBy === 'edge-llm' ? 'Offline Edge LLM' : 'Instant Local AI'}
                </Badge>
              </div>

              {parsed.type === 'add_expense_spend_log' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Essential Expense</Label>
                      {expenseNames.length > 0 ? (
                        <Select
                          value={parsed.expenseName}
                          onValueChange={(v) => setParsed({ ...parsed, expenseName: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from(new Set([parsed.expenseName, ...expenseNames])).map(
                              (name) => (
                                <SelectItem key={name} value={name}>
                                  {name}
                                </SelectItem>
                              )
                            )}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          value={parsed.expenseName}
                          onChange={(e) => setParsed({ ...parsed, expenseName: e.target.value })}
                        />
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label>Amount ({formatCurrency(parsed.amount, currency)})</Label>
                      <Input
                        type="number"
                        min={1}
                        value={parsed.amount}
                        onChange={(e) =>
                          setParsed({ ...parsed, amount: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Item / Description</Label>
                      <Input
                        value={parsed.title}
                        onChange={(e) => setParsed({ ...parsed, title: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Date</Label>
                      <DatePicker
                        value={parsed.date}
                        onChange={(d) => setParsed({ ...parsed, date: d })}
                      />
                    </div>
                  </div>
                </div>
              )}

              {parsed.type === 'mark_expense_paid' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label>Mark Expense Paid</Label>
                    <Input
                      value={parsed.expenseName}
                      onChange={(e) => setParsed({ ...parsed, expenseName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Paid Date</Label>
                    <DatePicker
                      value={parsed.date}
                      onChange={(d) => setParsed({ ...parsed, date: d })}
                    />
                  </div>
                </div>
              )}

              {parsed.type === 'add_free_spending' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Description</Label>
                      <Input
                        value={parsed.title}
                        onChange={(e) => setParsed({ ...parsed, title: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Amount</Label>
                      <Input
                        type="number"
                        min={1}
                        value={parsed.amount}
                        onChange={(e) =>
                          setParsed({ ...parsed, amount: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Category</Label>
                      <Select
                        value={parsed.category}
                        onValueChange={(v) =>
                          setParsed({ ...parsed, category: v as FreeSpendingLog['category'] })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FREE_CATEGORIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Date</Label>
                      <DatePicker
                        value={parsed.date}
                        onChange={(d) => setParsed({ ...parsed, date: d })}
                      />
                    </div>
                  </div>
                </div>
              )}

              {parsed.type === 'add_emergency_log' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label>Emergency {parsed.entryType === 'deposit' ? 'Deposit' : 'Withdrawal'}</Label>
                    <Input
                      value={parsed.title}
                      onChange={(e) => setParsed({ ...parsed, title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Amount</Label>
                    <Input
                      type="number"
                      min={1}
                      value={parsed.amount}
                      onChange={(e) =>
                        setParsed({ ...parsed, amount: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="tabular-nums"
                    />
                  </div>
                </div>
              )}

              {parsed.type === 'add_reminder_note' && (
                <div className="space-y-1">
                  <Label>Gentle Reminder Note</Label>
                  <Input
                    value={parsed.text}
                    onChange={(e) => setParsed({ ...parsed, text: e.target.value })}
                  />
                </div>
              )}

              {parsed.type === 'mark_wealth_completed' && (
                <p className="text-sm font-medium text-foreground">
                  Mark this month&apos;s{' '}
                  <strong className="capitalize">{parsed.kind}</strong> transfer as completed today.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setParsed(null)}>
                  Cancel
                </Button>
                <Button type="button" size="sm" disabled={executing} onClick={handleConfirm}>
                  {executing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Confirm &amp; Save
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
