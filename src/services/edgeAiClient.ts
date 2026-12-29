import type { ParsedFinanceAction } from '@/services/localCommandParser';

export interface ModelProgressEvent {
  model: 'stt' | 'llm';
  status: string;
  progress?: number;
  file?: string;
}

type ProgressListener = (event: ModelProgressEvent) => void;

class EdgeAiClient {
  private worker: Worker | null = null;
  private pending = new Map<
    string,
    { resolve: (val: unknown) => void; reject: (err: Error) => void }
  >();
  private listeners = new Set<ProgressListener>();
  public sttReady = false;
  public llmReady = false;

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('../workers/edgeAiWorker.ts', import.meta.url), {
        type: 'module',
      });

      this.worker.addEventListener('message', (event: MessageEvent) => {
        const msg = event.data as {
          id?: string;
          type: 'progress' | 'result' | 'error';
          model?: 'stt' | 'llm';
          status?: string;
          progress?: number;
          file?: string;
          data?: unknown;
          error?: string;
        };

        if (msg.type === 'progress' && msg.model) {
          this.listeners.forEach((fn) =>
            fn({
              model: msg.model!,
              status: msg.status || 'loading',
              progress: msg.progress,
              file: msg.file,
            })
          );
          return;
        }

        if (msg.id && this.pending.has(msg.id)) {
          const entry = this.pending.get(msg.id)!;
          this.pending.delete(msg.id);
          if (msg.type === 'error') {
            entry.reject(new Error(msg.error || 'Edge AI error'));
          } else {
            entry.resolve(msg.data);
          }
        }
      });
    }
    return this.worker;
  }

  onProgress(listener: ProgressListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private callWorker<T>(payload: Record<string, unknown>, transfer?: Transferable[]): Promise<T> {
    const worker = this.ensureWorker();
    const id = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (val: unknown) => void,
        reject,
      });
      worker.postMessage({ id, ...payload }, transfer || []);
    });
  }

  async loadSttModel(): Promise<void> {
    await this.callWorker({ type: 'load_stt' });
    this.sttReady = true;
  }

  async loadLlmModel(): Promise<void> {
    await this.callWorker({ type: 'load_llm' });
    this.llmReady = true;
  }

  async transcribeOffline(audio: Float32Array): Promise<string> {
    const res = await this.callWorker<{ text: string }>(
      { type: 'transcribe', audio },
      [audio.buffer]
    );
    this.sttReady = true;
    return res.text;
  }

  async parseWithEdgeLlm(
    text: string,
    expenseNames: string[],
    todayIso: string
  ): Promise<ParsedFinanceAction | null> {
    const res = await this.callWorker<{ action: ParsedFinanceAction | null }>({
      type: 'parse_command',
      text,
      expenseNames,
      todayIso,
    });
    this.llmReady = true;
    return res.action || null;
  }
}

export const edgeAiClient = new EdgeAiClient();
