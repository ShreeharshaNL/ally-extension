import { DOMScraper } from './DOMScraper';

export class VoiceEngine {
  private mediaRecorder: MediaRecorder | null = null;
  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private isSpeaking: boolean = false;
  private sessionId: string;
  private onTranscriptCallback: (text: string, isFinal: boolean) => void;
  private onExecutionCallback: (actions: any[], spokenResponse: string) => void;

  constructor(
    sessionId: string,
    onTranscript: (text: string, isFinal: boolean) => void,
    onExecution: (actions: any[], spokenResponse: string) => void
  ) {
    this.sessionId = sessionId;
    this.onTranscriptCallback = onTranscript;
    this.onExecutionCallback = onExecution;
  }

  /**
   * Initializes WebSocket and MediaRecorder for 250ms audio chunking.
   * Enables continuous full-duplex conversational flow.
   */
  public async startSession(backendUrl: string = 'ws://localhost:8000/api/v1/ws/voice-agent') {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    
    this.ws = new WebSocket(backendUrl);
    
    this.ws.onopen = () => {
      // Step 1: Handshake initial configuration
      const schema = DOMScraper.scrapeActiveForm();
      this.ws?.send(JSON.stringify({
        sessionId: this.sessionId,
        schema: schema
      }));

      // Step 2: Begin MediaRecorder chunking
      this.mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      this.mediaRecorder.ondataavailable = async (e) => {
        if (e.data.size > 0 && this.ws?.readyState === WebSocket.OPEN) {
          // Send 250ms raw binary chunk over WebSocket
          const buffer = await e.data.arrayBuffer();
          this.ws.send(buffer);
        }
      };
      
      // Request data every 250ms
      this.mediaRecorder.start(250);
    };

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'transcript') {
        // Stop speaking immediately if user speaks (Barge-in / interruption)
        this.handleBargeIn();
        this.onTranscriptCallback(msg.text, msg.isFinal);
      } else if (msg.type === 'execution') {
        this.onExecutionCallback(msg.actions, msg.spokenResponse);
        if (msg.spokenResponse) {
          this.speakResponse(msg.spokenResponse);
        }
      }
    };

    // Monitor DOM mutations to send schema updates dynamically
    this.setupMutationObserver();
  }

  public stopSession() {
    this.mediaRecorder?.stop();
    this.ws?.close();
    this.handleBargeIn();
  }

  private handleBargeIn() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
  }

  private speakResponse(text: string) {
    this.handleBargeIn();
    this.isSpeaking = true;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => {
      this.isSpeaking = false;
    };
    window.speechSynthesis.speak(utterance);
  }

  private setupMutationObserver() {
    const observer = new MutationObserver(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        const schema = DOMScraper.scrapeActiveForm();
        this.ws.send(JSON.stringify({
          type: 'schema_update',
          schema: schema
        }));
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['required', 'aria-required', 'disabled', 'aria-disabled']
    });
  }
}
