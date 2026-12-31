import { useCallback, useEffect, useRef, useState } from 'react';
import { Languages, Mic, MicOff, Volume2, X } from 'lucide-react';

interface LiveTranslatorModalProps {
  open: boolean;
  onClose: () => void;
}

const TARGET_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi · हिन्दी' },
  { code: 'ta', label: 'Tamil · தமிழ்' },
  { code: 'te', label: 'Telugu · తెలుగు' },
  { code: 'ml', label: 'Malayalam · മലയാളം' },
  { code: 'kn', label: 'Kannada · ಕನ್ನಡ' },
  { code: 'pa', label: 'Punjabi · ਪੰਜਾਬੀ' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ko', label: 'Korean · 한국어' },
  { code: 'ja', label: 'Japanese · 日本語' },
  { code: 'ar', label: 'Arabic' },
  { code: 'pt', label: 'Portuguese' },
];

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToInt16(b64: string): Int16Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export function LiveTranslatorModal({ open, onClose }: LiveTranslatorModalProps) {
  const [targetLang, setTargetLang] = useState('en');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inputTranscript, setInputTranscript] = useState('');
  const [outputTranscript, setOutputTranscript] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const cleanup = useCallback(() => {
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }

    setStatus('idle');
  }, []);

  useEffect(() => {
    if (!open) {
      cleanup();
    }
    return () => {
      cleanup();
    };
  }, [open, cleanup]);

  const schedulePcm24k = useCallback((b64: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === 'suspended') {
      void outCtx.resume().catch(() => undefined);
    }
    const pcm16 = base64ToInt16(b64);
    const floatData = new Float32Array(pcm16.length);
    for (let i = 0; i < pcm16.length; i++) {
      floatData[i] = pcm16[i] / 0x8000;
    }
    const buffer = outCtx.createBuffer(1, floatData.length, 24000);
    buffer.getChannelData(0).set(floatData);
    const src = outCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(outCtx.destination);
    const startAt = Math.max(outCtx.currentTime, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(src);
    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
    };
  }, []);

  const startSession = async () => {
    cleanup();
    setErrorMsg(null);
    setInputTranscript('');
    setOutputTranscript('');
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/translate?target=${encodeURIComponent(targetLang)}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            ready?: boolean;
            error?: string;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
          };
          if (msg.error) {
            setErrorMsg(msg.error);
            setStatus('error');
            return;
          }
          if (msg.ready) {
            setStatus('live');
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            processor.onaudioprocess = (ev) => {
              if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
              const samples = ev.inputBuffer.getChannelData(0);
              const pcm = new Int16Array(samples.length);
              for (let i = 0; i < samples.length; i++) {
                const s = Math.max(-1, Math.min(1, samples[i]));
                pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
              }
              wsRef.current.send(JSON.stringify({ audio: int16ToBase64(pcm) }));
            };
            source.connect(processor);
            processor.connect(inputCtx.destination);
          }
          if (msg.inputTranscript) {
            setInputTranscript((prev) => `${prev}${prev ? ' ' : ''}${msg.inputTranscript}`.slice(-500));
          }
          if (msg.outputTranscript) {
            setOutputTranscript((prev) => `${prev}${prev ? ' ' : ''}${msg.outputTranscript}`.slice(-500));
          }
          if (msg.audio) {
            schedulePcm24k(msg.audio);
          }
          if (msg.interrupted) {
            activeSourcesRef.current.forEach((s) => {
              try {
                s.stop();
              } catch {
                // ignore
              }
            });
            activeSourcesRef.current = [];
            nextStartTimeRef.current = 0;
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onerror = () => {
        setErrorMsg('Connection to live translation server failed.');
        setStatus('error');
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access was denied.';
      setErrorMsg(msg);
      setStatus('error');
      cleanup();
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Voice Translator"
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#0F131D] border border-white/12 text-slate-100 shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-white">Live Voice Translator</h2>
              <p className="text-[11px] text-slate-400">Real-time speech-to-speech lyric & voice translation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              cleanup();
              onClose();
            }}
            aria-label="Close Live Voice Translator"
            className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-6 space-y-5">
          <div>
            <label htmlFor="translate-target-lang" className="block text-xs font-semibold text-slate-300 mb-2">
              Translate Speech Into
            </label>
            <select
              id="translate-target-lang"
              value={targetLang}
              disabled={status === 'live' || status === 'connecting'}
              onChange={(e) => setTargetLang(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-white/[0.06] border border-white/12 text-sm text-white focus:outline-none focus:border-emerald-400 disabled:opacity-50"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-[#0F131D] text-white">
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col items-center gap-3 py-3">
            {status === 'live' ? (
              <button
                type="button"
                onClick={cleanup}
                className="w-20 h-20 rounded-full bg-rose-500/20 border-2 border-rose-400 text-rose-300 flex items-center justify-center shadow-lg shadow-rose-950/40 animate-pulse cursor-pointer"
                aria-label="Stop live translation"
              >
                <MicOff className="w-8 h-8" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startSession()}
                disabled={status === 'connecting'}
                className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-[#07090E] flex items-center justify-center shadow-xl shadow-emerald-950/50 transition-transform active:scale-95 disabled:opacity-60 cursor-pointer"
                aria-label="Start live translation"
              >
                <Mic className="w-8 h-8" />
              </button>
            )}
            <p className="text-xs font-medium text-slate-300">
              {status === 'connecting'
                ? 'Connecting microphone stream…'
                : status === 'live'
                  ? 'Listening & translating live — tap to stop'
                  : 'Tap the microphone to start translating'}
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-xl bg-rose-500/12 border border-rose-400/35 px-4 py-2.5 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 min-h-[76px]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Heard Speech
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {inputTranscript || 'Speak or play lyrics near your mic…'}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-3.5 min-h-[76px]">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300 mb-1">
                <Volume2 className="w-3.5 h-3.5" />
                <span>Live Translation ({targetLang.toUpperCase()})</span>
              </div>
              <p className="text-sm text-white leading-relaxed">
                {outputTranscript || 'Translated voice and text will appear here in real time.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
