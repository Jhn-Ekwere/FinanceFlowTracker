import { env, pipeline } from '@huggingface/transformers';

// Allow browser cache for offline execution once downloaded
env.allowLocalModels = false;
env.useBrowserCache = true;

const STT_MODEL_ID = 'onnx-community/whisper-tiny.en';
const LLM_MODEL_ID = 'HuggingFaceTB/SmolLM2-360M-Instruct';

type PipelineFn = (input: unknown, options?: Record<string, unknown>) => Promise<unknown>;

let sttPipeline: PipelineFn | null = null;
let llmPipeline: PipelineFn | null = null;

interface ProgressInfo {
  status?: string;
  progress?: number;
  file?: string;
}

function postProgress(model: 'stt' | 'llm', info: ProgressInfo) {
  self.postMessage({
    type: 'progress',
    model,
    status: info.status || 'loading',
    progress: typeof info.progress === 'number' ? Math.round(info.progress) : undefined,
    file: info.file,
  });
}

async function ensureStt() {
  if (!sttPipeline) {
    sttPipeline = (await pipeline('automatic-speech-recognition', STT_MODEL_ID, {
      dtype: 'q8',
      progress_callback: (info: ProgressInfo) => postProgress('stt', info),
    })) as unknown as PipelineFn;
  }
  return sttPipeline;
}

async function ensureLlm() {
  if (!llmPipeline) {
    llmPipeline = (await pipeline('text-generation', LLM_MODEL_ID, {
      dtype: 'q4',
      progress_callback: (info: ProgressInfo) => postProgress('llm', info),
    })) as unknown as PipelineFn;
  }
  return llmPipeline;
}

function buildFinancePrompt(text: string, expenseNames: string[], todayIso: string): string {
  const expensesList = expenseNames.length > 0 ? expenseNames.join(', ') : 'Groceries, Water, Transportation';
  return [
    'Convert the user finance command into ONE strict JSON object and nothing else.',
    `Today is ${todayIso}. Known essential expenses: ${expensesList}.`,
    'Allowed schemas:',
    '1) {"type":"add_expense_spend_log","expenseName":"Groceries","title":"Rice and oil","amount":6500,"date":"YYYY-MM-DD"}',
    '2) {"type":"mark_expense_paid","expenseName":"Water","date":"YYYY-MM-DD"}',
    '3) {"type":"add_free_spending","title":"Lunch","category":"Dining","amount":3000,"date":"YYYY-MM-DD"}',
    '4) {"type":"add_emergency_log","title":"Top up","entryType":"deposit","amount":10000,"date":"YYYY-MM-DD"}',
    '5) {"type":"add_reminder_note","text":"Buy cooking gas on Friday"}',
    '6) {"type":"mark_wealth_completed","kind":"savings"}',
    `Command: "${text}"`,
    'JSON:',
  ].join('\n');
}

self.addEventListener('message', async (event: MessageEvent) => {
  const msg = event.data as {
    id: string;
    type: 'load_stt' | 'load_llm' | 'transcribe' | 'parse_command';
    audio?: Float32Array;
    text?: string;
    expenseNames?: string[];
    todayIso?: string;
  };

  try {
    if (msg.type === 'load_stt') {
      await ensureStt();
      self.postMessage({ id: msg.id, type: 'result', data: { ready: true } });
      return;
    }

    if (msg.type === 'load_llm') {
      await ensureLlm();
      self.postMessage({ id: msg.id, type: 'result', data: { ready: true } });
      return;
    }

    if (msg.type === 'transcribe') {
      if (!msg.audio) throw new Error('Missing audio buffer');
      const stt = await ensureStt();
      const output = (await stt(msg.audio, {
        chunk_length_s: 30,
        stride_length_s: 5,
      })) as { text?: string };
      self.postMessage({
        id: msg.id,
        type: 'result',
        data: { text: (output?.text || '').trim() },
      });
      return;
    }

    if (msg.type === 'parse_command') {
      const llm = await ensureLlm();
      const prompt = buildFinancePrompt(
        msg.text || '',
        msg.expenseNames || [],
        msg.todayIso || new Date().toISOString().slice(0, 10)
      );
      const output = (await llm(prompt, {
        max_new_tokens: 120,
        temperature: 0.1,
        do_sample: false,
        return_full_text: false,
      })) as Array<{ generated_text?: string }>;

      const raw = output?.[0]?.generated_text || '';
      const jsonMatch = raw.match(/\{[\s\S]*?\}/);
      const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      self.postMessage({ id: msg.id, type: 'result', data: { action: parsed, raw } });
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      type: 'error',
      error: err instanceof Error ? err.message : 'Edge AI worker error',
    });
  }
});
