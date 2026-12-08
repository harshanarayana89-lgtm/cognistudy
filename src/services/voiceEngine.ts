import { getLocalAiConfig } from './aiService';
import { musicEngine } from './musicEngine';

export type VoiceRate = 0.9 | 1 | 1.15 | 1.3;

const RATE_STORAGE_KEY = 'cognistudy_v2_voice_rate';
const VOICE_PREF_KEY = 'cognistudy_v2_voice_name';

function isCloudOrNeuralVoice(voice: SpeechSynthesisVoice): boolean {
  const name = voice.name.toLowerCase();
  return (
    name.includes('natural') ||
    name.includes('neural') ||
    name.includes('online') ||
    name.includes('google') ||
    !voice.localService ||
    name.includes('samantha') ||
    name.includes('karen') ||
    name.includes('serena') ||
    name.includes('daniel')
  );
}

function scoreVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  if (!lang.startsWith('en')) return -100;

  let score = 10;

  if (name.includes('natural') || name.includes('neural') || name.includes('online')) {
    score += 140;
  }
  if (name.includes('multilingual')) score += 20;

  if (name.includes('google uk english female') || name.includes('google us english')) {
    score += 90;
  } else if (name.includes('google')) {
    score += 65;
  }

  if (
    name.includes('aria') ||
    name.includes('ava') ||
    name.includes('emma') ||
    name.includes('jenny') ||
    name.includes('neerja') ||
    name.includes('andrew') ||
    name.includes('brian') ||
    name.includes('sonia') ||
    name.includes('libby') ||
    name.includes('natasha') ||
    name.includes('samantha') ||
    name.includes('karen') ||
    name.includes('serena') ||
    name.includes('daniel')
  ) {
    score += 50;
  }

  if (!voice.localService) score += 45;
  if (lang === 'en-in' || lang === 'en-us' || lang === 'en-gb') score += 8;

  if (!name.includes('natural') && !name.includes('online')) {
    if (name.includes('zira') || name.includes('mark')) score -= 25;
    else if (
      name.includes('ravi') ||
      name.includes('heera') ||
      name.includes('kalpana') ||
      name.includes('hemant') ||
      name.includes('david') ||
      name.includes('hazel') ||
      name.includes('george') ||
      name.includes('susan') ||
      name.includes('espeak')
    ) {
      score -= 65;
    }
  }

  return score;
}

export function cleanTextForSpeech(raw: string): string {
  let text = raw
    .replace(/\r?\n+/g, '. ')
    .replace(/\s*\|\s*/g, '. ')
    .replace(/\bkm\s*\/\s*h\b/gi, 'kilometres per hour')
    .replace(/\bm\s*\/\s*s²\b|\bm\s*\/\s*s2\b/gi, 'metres per second squared')
    .replace(/\bm\s*\/\s*s\b/gi, 'metres per second')
    .replace(/\bp\s*\/\s*q\b/gi, 'p over q')
    .replace(/\b5s\s*\/\s*Q\b/gi, '5 seconds per question')
    .replace(/\be\.g\.,?\s*/gi, 'for example, ')
    .replace(/\bi\.e\.,?\s*/gi, 'that is, ')
    .replace(/\betc\./gi, 'and so on')
    .replace(/\bvs\.?\b/gi, 'versus')
    .replace(/\b1-on-1\b/gi, 'one on one')
    .replace(/=([A-Z]{2,})\(([A-Z]+\d+):([A-Z]+\d+)\)/g, 'equals $1 from $2 to $3')
    .replace(/=([A-Z]{2,})\(([^)]*)\)/g, 'equals $1 of $2')
    .replace(/\$[A-Z]+\$\d+/g, (m) => `locked cell ${m.replace(/\$/g, '').split('').join(' ')}`)
    .replace(/\s*(?:→|-+>)\s*/g, ', leads to ')
    .replace(/\s*<->\s*|\s*↔\s*/g, ' connects with ')
    .replace(/\s*(?:⟹|⇒)\s*/g, ', therefore ')
    .replace(/\s*(?:≠|!=)\s*/g, ' is not equal to ')
    .replace(/≥/g, ' greater than or equal to ')
    .replace(/≤/g, ' less than or equal to ')
    .replace(/\s*×\s*/g, ' times ')
    .replace(/\s*÷\s*/g, ' divided by ')
    .replace(/\bCtrl\s*\+\s*/gi, 'Control ')
    .replace(/\bShift\s*\+\s*/gi, 'Shift ')
    .replace(/\bAI\s*\/\s*IT\b/g, 'A I and I T')
    .replace(/\bITeS\b/g, 'I T enabled services')
    .replace(/\bCO2\b|CO₂/g, 'C O 2')
    .replace(/\bH2O\b|H₂O/g, 'H 2 O')
    .replace(/²/g, ' squared')
    .replace(/³/g, ' cubed')
    .replace(/√/g, 'square root of ')
    .replace(/([A-Za-z0-9-]+)\s*\/\s*([A-Za-z0-9-]+)\s*\/\s*([A-Za-z0-9-]+)/g, '$1, $2, or $3')
    .replace(/([A-Za-z0-9-]+)\s*\/\s*([A-Za-z0-9-]+)/g, '$1 or $2')
    .replace(/\s*\/\s*/g, ', or ')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\(([^)]{1,90})\)/g, ', $1, ')
    .replace(/([A-Za-z]{2,}\)?)\s*=\s*/g, '$1, ')
    .replace(/(?:[A-Za-z0-9)]{2,},?)\s*\+\s*([A-Za-z]{2,})/g, (full, rhs) =>
      full.replace(/\s*\+\s*[A-Za-z]{2,}$/, `, and ${rhs}`)
    )
    .replace(/,\s*\+\s*([A-Za-z]{2,})/g, ', and $1')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/(?:^|[.;:\s])\s*1\.\s+/g, '. First, ')
    .replace(/(?:^|[.;:\s])\s*2\.\s+/g, '. Second, ')
    .replace(/(?:^|[.;:\s])\s*3\.\s+/g, '. Third, ')
    .replace(/(?:^|[.;:\s])\s*4\.\s+/g, '. Fourth, ')
    .replace(/<<([^>]+)>>/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_#“”"]/g, '');

  text = text
    .replace(/,\s*,+/g, ',')
    .replace(/\s+([.,;!?])/g, '$1')
    .replace(/,\s*([.!?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/^\s*[.,]\s*/, '')
    .replace(/,\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

function splitIntoSmoothChunks(text: string): string[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return [];
  const rawSentences = cleaned.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let buffer = '';

  for (const part of rawSentences) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (buffer && buffer.length + trimmed.length > 380) {
      chunks.push(buffer);
      buffer = trimmed;
    } else {
      buffer = buffer ? `${buffer} ${trimmed}` : trimmed;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

function pcm16ToWavBlob(base64Pcm: string, sampleRate = 24000): Blob {
  const binary = atob(base64Pcm);
  const pcmLen = binary.length;
  const buffer = new ArrayBuffer(44 + pcmLen);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmLen, true);

  const bytes = new Uint8Array(buffer, 44);
  for (let i = 0; i < pcmLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

class SmoothVoiceEngine {
  private speaking = false;
  private rate: VoiceRate = 1;
  private preferredVoiceName: string = 'auto';
  private runToken = 0;
  private keepAliveId: number | null = null;
  private startTimerId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioUrl: string | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    try {
      const saved = Number(localStorage.getItem(RATE_STORAGE_KEY));
      if ([0.9, 1, 1.15, 1.3].includes(saved)) {
        this.rate = saved as VoiceRate;
      }
      const savedVoice = localStorage.getItem(VOICE_PREF_KEY);
      if (savedVoice) this.preferredVoiceName = savedVoice;
    } catch {
      // ignore storage errors
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this.notify());
    }
  }

  public isSupported(): boolean {
    const cfg = getLocalAiConfig();
    if (cfg?.apiKey && (cfg.provider === 'openai' || cfg.provider === 'gemini')) return true;
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public getRate(): VoiceRate {
    return this.rate;
  }

  public setRate(nextRate: VoiceRate): void {
    this.rate = nextRate;
    try {
      localStorage.setItem(RATE_STORAGE_KEY, String(nextRate));
    } catch {
      // ignore
    }
    this.notify();
  }

  public getPreferredVoiceName(): string {
    return this.preferredVoiceName;
  }

  public setPreferredVoiceName(voiceName: string): void {
    this.preferredVoiceName = voiceName || 'auto';
    try {
      localStorage.setItem(VOICE_PREF_KEY, this.preferredVoiceName);
    } catch {
      // ignore
    }
    this.notify();
  }

  public getEnglishVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    return [...window.speechSynthesis.getVoices()]
      .filter((v) => v.lang.toLowerCase().startsWith('en'))
      .sort((a, b) => scoreVoice(b) - scoreVoice(a));
  }

  public hasNeuralHumanVoice(): boolean {
    const cfg = getLocalAiConfig();
    if (cfg?.apiKey && (cfg.provider === 'openai' || cfg.provider === 'gemini')) return true;
    const v = this.pickBestVoice();
    return Boolean(v && isCloudOrNeuralVoice(v));
  }

  public getBestVoiceName(): string {
    const cfg = getLocalAiConfig();
    if (cfg?.apiKey && cfg.provider === 'openai') return 'OpenAI Studio Nova';
    if (cfg?.apiKey && cfg.provider === 'gemini') return 'Gemini Studio Kore';
    const v = this.pickBestVoice();
    if (!v) return 'Browser Voice';
    return v.name
      .replace(/Microsoft\s+/i, '')
      .replace(/\s*\(Natural\)/i, '')
      .replace(/\s*Online\s*/i, ' ')
      .trim();
  }

  private pickBestVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null;
    if (this.preferredVoiceName !== 'auto') {
      const exact = voices.find((v) => v.name === this.preferredVoiceName);
      if (exact) return exact;
    }
    return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || voices[0];
  }

  private waitForVoices(): Promise<SpeechSynthesisVoice | null> {
    return new Promise((resolve) => {
      const immediate = this.pickBestVoice();
      if (immediate) {
        resolve(immediate);
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(null);
        return;
      }
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
        resolve(this.pickBestVoice());
      };
      const onVoices = () => finish();
      window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
      window.setTimeout(finish, 320);
    });
  }

  private clearTimers(): void {
    if (this.keepAliveId !== null) {
      window.clearInterval(this.keepAliveId);
      this.keepAliveId = null;
    }
    if (this.startTimerId !== null) {
      window.clearTimeout(this.startTimerId);
      this.startTimerId = null;
    }
  }

  private cleanupAudio(): void {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.audioUrl) {
      URL.revokeObjectURL(this.audioUrl);
      this.audioUrl = null;
    }
  }

  public stop(): void {
    this.runToken++;
    this.clearTimers();
    this.cleanupAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.speaking = false;
    musicEngine.setDucked(false);
    this.notify();
  }

  private async playBlobAudio(blob: Blob, myToken: number, onDone?: () => void): Promise<boolean> {
    if (this.runToken !== myToken) return false;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = this.rate;
    this.audioUrl = url;
    this.audioEl = audio;
    audio.onended = () => {
      if (this.runToken === myToken) {
        this.cleanupAudio();
        this.speaking = false;
        musicEngine.setDucked(false);
        this.notify();
        onDone?.();
      }
    };
    audio.onerror = () => {
      if (this.runToken === myToken) {
        this.stop();
      }
    };
    await audio.play();
    return true;
  }

  private async tryCloudNaturalVoice(
    cleanText: string,
    myToken: number,
    onDone?: () => void
  ): Promise<boolean> {
    const cfg = getLocalAiConfig();
    if (!cfg || !cfg.apiKey) return false;

    if (cfg.provider === 'openai') {
      try {
        const res = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: 'tts-1',
            voice: 'nova',
            input: cleanText.slice(0, 1400),
            speed: this.rate,
          }),
        });
        if (!res.ok || this.runToken !== myToken) return false;
        const blob = await res.blob();
        return await this.playBlobAudio(blob, myToken, onDone);
      } catch {
        return false;
      }
    }

    if (cfg.provider === 'gemini') {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(
            cfg.apiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Speak warmly and naturally like a helpful tutor explaining this to a Class 9 student: ${cleanText.slice(
                        0,
                        1200
                      )}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                },
              },
            }),
          }
        );
        if (!res.ok || this.runToken !== myToken) return false;
        const json = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
            };
          }>;
        };
        const b64 = json.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!b64) return false;
        const wav = pcm16ToWavBlob(b64, 24000);
        return await this.playBlobAudio(wav, myToken, onDone);
      } catch {
        return false;
      }
    }

    return false;
  }

  public speak(text: string, onDone?: () => void): void {
    const cleanWhole = cleanTextForSpeech(text);
    const chunks = splitIntoSmoothChunks(text);
    if (!cleanWhole || chunks.length === 0) return;

    this.stop();
    const myToken = this.runToken;
    this.speaking = true;
    musicEngine.setDucked(true);
    this.notify();

    void (async () => {
      const usedCloud = await this.tryCloudNaturalVoice(cleanWhole, myToken, onDone);
      if (usedCloud || this.runToken !== myToken) return;

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this.speaking = false;
        musicEngine.setDucked(false);
        this.notify();
        return;
      }

      const synth = window.speechSynthesis;
      const voice = await this.waitForVoices();
      if (this.runToken !== myToken) return;

      const isNeural = Boolean(voice && isCloudOrNeuralVoice(voice));

      this.keepAliveId = window.setInterval(() => {
        if (this.runToken !== myToken) {
          this.clearTimers();
          return;
        }
        if (synth.speaking && synth.paused) {
          synth.resume();
        }
      }, 3000);

      const speakNext = (idx: number) => {
        if (this.runToken !== myToken) return;
        if (idx >= chunks.length) {
          this.clearTimers();
          this.speaking = false;
          musicEngine.setDucked(false);
          this.notify();
          onDone?.();
          return;
        }

        const utter = new SpeechSynthesisUtterance(chunks[idx]);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = 'en-IN';
        }
        utter.rate = isNeural ? this.rate : Math.max(0.85, Math.min(1.15, this.rate * 0.95));
        utter.pitch = isNeural ? 1.0 : 0.98;
        utter.volume = 1;

        utter.onend = () => {
          if (this.runToken === myToken) {
            speakNext(idx + 1);
          }
        };

        utter.onerror = () => {
          if (this.runToken === myToken) {
            this.clearTimers();
            this.speaking = false;
            musicEngine.setDucked(false);
            this.notify();
          }
        };

        synth.speak(utter);
      };

      this.startTimerId = window.setTimeout(() => {
        if (this.runToken === myToken) speakNext(0);
      }, 55);
    })();
  }
}

export const voiceEngine = new SmoothVoiceEngine();
