import type { ParsedFinanceAction } from '@/services/localCommandParser';

const OFFLINE_QUEUE_KEY = 'financeflowtracker_offline_voice_queue_v1';

export interface QueuedVoiceAction {
  id: string;
  action: ParsedFinanceAction;
  createdAt: string;
}

export function getOfflineActionQueue(): QueuedVoiceAction[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedVoiceAction[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(action: ParsedFinanceAction): QueuedVoiceAction[] {
  const current = getOfflineActionQueue();
  const next: QueuedVoiceAction[] = [
    ...current,
    {
      id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      action,
      createdAt: new Date().toISOString(),
    },
  ];
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function clearOfflineActionQueue(): void {
  try {
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch {
    // ignore
  }
}
