interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const g = globalThis as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return g.SpeechRecognition || g.webkitSpeechRecognition || null;
}

export function isWebSpeechSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

/**
 * Explicitly prompts the browser for microphone permission before starting SpeechRecognition.
 */
export async function requestMicrophonePermission(): Promise<{ granted: boolean; error?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      granted: false,
      error: 'Microphone API is not available in this browser (HTTPS or localhost required).',
    };
  }

  // If already granted, skip opening/closing getUserMedia so we don't interrupt SpeechRecognition's audio stream
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (status.state === 'granted') {
        return { granted: true };
      }
      if (status.state === 'denied') {
        return {
          granted: false,
          error:
            'Microphone permission is blocked. Click the lock/site-settings icon in your browser address bar, set Microphone to Allow, and try again.',
        };
      }
    }
  } catch {
    // Permissions API not supported in this browser; fall through to getUserMedia
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    // Brief pause so macOS/browser releases the mic cleanly before SpeechRecognition opens it
    await new Promise((r) => setTimeout(r, 200));
    return { granted: true };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        granted: false,
        error:
          'Microphone permission is blocked. Click the lock/site-settings icon in your browser address bar, set Microphone to Allow, and try again.',
      };
    }
    if (name === 'NotFoundError') {
      return { granted: false, error: 'No microphone was found on this device.' };
    }
    return {
      granted: false,
      error: 'Could not access microphone. Please check your browser and OS privacy settings.',
    };
  }
}

export function startWebSpeechRecognition(callbacks: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}): { stop: () => void; abort: () => void } | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  let ended = false;
  const finishOnce = () => {
    if (ended) return;
    ended = true;
    callbacks.onEnd();
  };

  recognition.onresult = (event) => {
    let full = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      full += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    callbacks.onTranscript(full.trim(), isFinal);
  };

  recognition.onerror = (event) => {
    if (event.error === 'not-allowed') {
      callbacks.onError('Microphone permission denied. Please allow mic access.');
    } else if (event.error === 'no-speech') {
      callbacks.onError(
        'No speech heard. Check your selected microphone in macOS Sound Settings / Chrome mic icon, speak right after tapping, or enable Offline Whisper STT in Settings.'
      );
    } else if (event.error === 'audio-capture') {
      callbacks.onError(
        'Microphone could not capture audio. Check macOS System Settings → Privacy & Security → Microphone.'
      );
    } else if (event.error === 'network') {
      callbacks.onError('Browser speech needs internet. Switch to Offline Whisper STT in Settings.');
    } else if (event.error !== 'aborted') {
      callbacks.onError(`Speech error: ${event.error}`);
    }
    finishOnce();
  };

  recognition.onend = () => {
    finishOnce();
  };

  recognition.start();
  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // ignore stop errors
      }
      // Guarantee mic hardware is released even if browser delays onend
      setTimeout(() => {
        if (!ended) {
          try {
            recognition.abort();
          } catch {
            // ignore
          }
          finishOnce();
        }
      }, 600);
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // ignore
      }
      finishOnce();
    },
  };
}

/**
 * Records microphone audio and decodes it to 16 kHz mono Float32Array for Offline Whisper ONNX.
 */
export async function startOfflineAudioRecorder(): Promise<{
  stop: () => Promise<Float32Array>;
  cancel: () => void;
}> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream);

  const releaseMic = () => {
    stream.getTracks().forEach((t) => {
      if (t.readyState !== 'ended') t.stop();
    });
  };

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.start();

  return {
    stop: () =>
      new Promise<Float32Array>((resolve, reject) => {
        recorder.onstop = async () => {
          releaseMic();
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const arrayBuffer = await blob.arrayBuffer();
            const audioCtx = new AudioContext({ sampleRate: 16000 });
            const decoded = await audioCtx.decodeAudioData(arrayBuffer);
            const channel = decoded.getChannelData(0);
            const copy = new Float32Array(channel.length);
            copy.set(channel);
            await audioCtx.close();
            resolve(copy);
          } catch (err) {
            reject(err instanceof Error ? err : new Error('Failed to decode microphone audio.'));
          }
        };
        recorder.onerror = () => {
          releaseMic();
          reject(new Error('Audio recording failed.'));
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          releaseMic();
        }
      }),
    cancel: () => {
      try {
        if (recorder.state !== 'inactive') {
          recorder.onstop = null;
          recorder.stop();
        }
      } catch {
        // ignore
      }
      releaseMic();
    },
  };
}
