/**
 * ALLY VoiceStreamer — Full-Duplex Audio Engine
 * ------------------------------------------------
 * Spec §7:
 *  - Captures mic via AudioWorklet (PCM linear16, 16 kHz, mono)
 *  - Streams raw PCM frames as binary WebSocket messages to backend
 *  - Sends session_init, dom_update, barge_in, mic_toggle control frames
 *  - Receives: status, transcript_partial, transcript_final, agent_action,
 *              agent_speech_start, tts_audio_chunk (base64 MP3), agent_speech_end, error
 *  - Barge-in: Web Audio RMS > threshold → sends {type:"barge_in"} to backend
 *              + stops local audio queue drain
 *  - Plays back streamed TTS chunks via AudioContext (MP3 → decoded PCM)
 *  - DOM observer sends dom_update every 400ms debounce (not per keystroke)
 */

import { DOMAnalyzer } from '../analyzer/dom_analyzer';

/* ─── AudioWorklet processor source (inlined to avoid extra file at build) ─── */
const WORKLET_SRC = `
class PCMCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = [];
    this._chunkSize = 1024; // ~64ms at 16kHz
  }
  process(inputs) {
    const ch = inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this._buf.push(ch[i]);
      if (this._buf.length >= this._chunkSize) {
        const out = new Int16Array(this._chunkSize);
        for (let j = 0; j < this._chunkSize; j++) {
          out[j] = Math.max(-32768, Math.min(32767, this._buf[j] * 32767));
        }
        this.port.postMessage(out.buffer, [out.buffer]);
        this._buf = [];
      }
    }
    return true;
  }
}
registerProcessor('pcm-capture-processor', PCMCaptureProcessor);
`;

type TranscriptCallback = (text: string, isFinal: boolean) => void;
type ActionCallback = (actions: any[], spokenResponse: string) => void;
type StatusCallback = (status: 'connecting' | 'ready' | 'error', detail?: string) => void;

export class VoiceStreamer {
  /* ── private state ── */
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private bargeRafId: number | null = null;
  private isRunning = false;
  private isSpeaking = false;          // true while backend TTS is playing
  private ttsQueue: ArrayBuffer[] = []; // decoded PCM buffers waiting to play
  private ttsPlaying = false;
  private domCleanup: (() => void) | null = null;
  private domDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  /* ── callbacks ── */
  private readonly onTranscript: TranscriptCallback;
  private readonly onAction: ActionCallback;
  private readonly onStatus: StatusCallback;
  private readonly sessionId: string;

  constructor(
    sessionId: string,
    onTranscript: TranscriptCallback,
    onAction: ActionCallback,
    onStatus: StatusCallback = () => {},
  ) {
    this.sessionId = sessionId;
    this.onTranscript = onTranscript;
    this.onAction = onAction;
    this.onStatus = onStatus;
  }

  /* ────────────────────────────── PUBLIC API ────────────────────────────── */

  public async start(wsUrl = 'ws://localhost:8000/ws/agent') {
    if (this.isRunning) return;
    this.isRunning = true;
    this.onStatus('connecting');

    try {
      /* 1. Mic capture */
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      /* 2. AudioContext + AudioWorklet */
      this.audioCtx = new AudioContext({ sampleRate: 16000 });

      // Inline the worklet as a Blob URL so we don't need a static file
      const blob = new Blob([WORKLET_SRC], { type: 'application/javascript' });
      const workletUrl = URL.createObjectURL(blob);
      await this.audioCtx.audioWorklet.addModule(workletUrl);
      URL.revokeObjectURL(workletUrl);

      const source = this.audioCtx.createMediaStreamSource(this.stream);
      this.workletNode = new AudioWorkletNode(this.audioCtx, 'pcm-capture-processor');
      source.connect(this.workletNode);
      // Note: workletNode NOT connected to destination — we don't want mic playback

      /* 3. Barge-in AnalyserNode */
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;
      source.connect(this.analyserNode);

      /* 4. Open WebSocket */
      this.ws = new WebSocket(wsUrl);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => this._onWsOpen();
      this.ws.onmessage = (ev) => this._onWsMessage(ev);
      this.ws.onerror = (err) => {
        console.error('[VoiceStreamer] WS error', err);
        this.onStatus('error', 'WebSocket error');
      };
      this.ws.onclose = () => {
        if (this.isRunning) this.stop();
      };

    } catch (err) {
      console.error('[VoiceStreamer] start() failed:', err);
      this.onStatus('error', String(err));
      this.stop();
    }
  }

  public stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    this.isSpeaking = false;

    // Stop worklet
    this.workletNode?.disconnect();
    this.workletNode = null;

    // Close WS
    try { this.ws?.close(); } catch (_) {}
    this.ws = null;

    // Stop mic
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;

    // Close audio context
    try { this.audioCtx?.close(); } catch (_) {}
    this.audioCtx = null;

    // Cancel RAF
    if (this.bargeRafId !== null) {
      cancelAnimationFrame(this.bargeRafId);
      this.bargeRafId = null;
    }

    // DOM observer cleanup
    this.domCleanup?.();
    this.domCleanup = null;
    if (this.domDebounceTimer) {
      clearTimeout(this.domDebounceTimer);
      this.domDebounceTimer = null;
    }

    // Clear TTS queue
    this.ttsQueue = [];
    this.ttsPlaying = false;
  }

  /* ────────────────────────────── PRIVATE ───────────────────────────────── */

  private _onWsOpen() {
    if (!this.ws) return;

    /* Send session_init with current DOM schema */
    const schema = DOMAnalyzer.getLiveFormSchema();
    this._send({
      type: 'session_init',
      session_id: this.sessionId,
      schema,
    });

    /* Wire PCM worklet → WS */
    this.workletNode!.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(ev.data);
      }
    };

    /* Start barge-in loop */
    this._startBargeIn();

    /* Start DOM observer (debounced 400ms) */
    this.domCleanup = DOMAnalyzer.observeDOMChanges((fields) => {
      if (this.domDebounceTimer) clearTimeout(this.domDebounceTimer);
      this.domDebounceTimer = setTimeout(() => {
        this._send({ type: 'dom_update', fields });
      }, 400);
    });
  }

  private _onWsMessage(ev: MessageEvent) {
    let msg: any;
    try {
      msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : null;
    } catch {
      return;
    }
    if (!msg) return;

    switch (msg.type) {
      case 'status':
        if (msg.status === 'ready') this.onStatus('ready');
        break;

      case 'transcript_partial':
        this.onTranscript(msg.text, false);
        break;

      case 'transcript_final':
        this.onTranscript(msg.text, true);
        break;

      case 'agent_action':
        this.onAction(msg.actions ?? [], '');
        break;

      case 'agent_speech_start':
        this.isSpeaking = true;
        this.ttsQueue = [];
        this.ttsPlaying = false;
        break;

      case 'tts_audio_chunk':
        if (msg.data) {
          this._enqueueTTSChunk(msg.data);
        }
        break;

      case 'agent_speech_end':
        this.isSpeaking = false;
        break;

      case 'error':
        console.error('[VoiceStreamer] Backend error:', msg.code, msg.message);
        this.onStatus('error', msg.message);
        break;

      /* legacy compat */
      case 'transcript':
        this.onTranscript(msg.text, msg.isFinal ?? false);
        break;
      case 'execution':
        this.onAction(msg.actions ?? [], msg.spokenResponse ?? '');
        break;
    }
  }

  /* ── TTS Playback ── */

  private async _enqueueTTSChunk(base64Data: string) {
    if (!this.audioCtx) return;

    try {
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      const decoded = await this.audioCtx.decodeAudioData(bytes.buffer.slice(0));
      this.ttsQueue.push(decoded.getChannelData(0).buffer);

      if (!this.ttsPlaying) {
        this._drainTTSQueue();
      }
    } catch (err) {
      console.warn('[VoiceStreamer] TTS decode error:', err);
    }
  }

  private _drainTTSQueue() {
    if (!this.audioCtx || this.ttsQueue.length === 0 || !this.isRunning) {
      this.ttsPlaying = false;
      return;
    }
    this.ttsPlaying = true;
    const bufferData = this.ttsQueue.shift()!;
    const float32 = new Float32Array(bufferData);
    const audioBuf = this.audioCtx.createBuffer(1, float32.length, this.audioCtx.sampleRate);
    audioBuf.copyToChannel(float32, 0);

    const src = this.audioCtx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(this.audioCtx.destination);
    src.onended = () => this._drainTTSQueue();
    src.start();
  }

  /* ── Barge-in ── */

  private _startBargeIn() {
    if (!this.analyserNode) return;
    const buf = new Uint8Array(this.analyserNode.frequencyBinCount);

    const check = () => {
      if (!this.isRunning) return;

      this.analyserNode!.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / buf.length);

      // If user is speaking while backend TTS is playing → barge-in
      if (rms > 0.04 && this.isSpeaking) {
        this.isSpeaking = false;
        this.ttsQueue = [];
        this.ttsPlaying = false;
        // Notify backend
        this._send({ type: 'barge_in' });
      }

      this.bargeRafId = requestAnimationFrame(check);
    };

    this.bargeRafId = requestAnimationFrame(check);
  }

  /* ── Helpers ── */

  private _send(obj: object) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }
}
