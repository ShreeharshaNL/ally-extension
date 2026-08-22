/**
 * ALLY DualAssistantWidget — Extension Content-Script Floating Panel
 * ─────────────────────────────────────────────────────────────────────
 * Spec §3:
 *  - Single FAB (Floating Action Button) that toggles the glassmorphic panel
 *  - Top toggle: [🎙️ Voice] | [💬 Chat]
 *  - Voice Mode: streams audio via WebSocket (VoiceStreamer)
 *  - Chat Mode: typed messages → POST /api/v1/ai/chat REST endpoint
 *  - Both modes call the same Groq backend (Llama 3.3 70B)
 *  - DayNight Studio aesthetic: zinc-950 bg, emerald accents, glassmorphism
 *  - z-index: 2147483647 (isolated maximum)
 *  - Alt + Space global hotkey to open/close
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  MessageSquare,
  X,
  Send,
  Sparkles,
  ChevronDown,
  Loader2,
  Volume2,
  VolumeX,
} from 'lucide-react';

import { VoiceStreamer } from '../speech/voice_streamer';
import { FormAutomator } from '../automation/form_automator';
import { DOMAnalyzer } from '../analyzer/dom_analyzer';

/* ─── Types ─────────────────────────────────────────────────────────────── */

type Mode = 'voice' | 'chat';
type PanelStatus = 'idle' | 'connecting' | 'ready' | 'error';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

/* ─── Constants ─────────────────────────────────────────────────────────── */

const API_BASE =
  (typeof chrome !== 'undefined' && chrome.runtime?.id
    ? 'http://localhost:8000/api/v1'
    : (window as any).__VITE_API_URL__ || 'http://localhost:8000/api/v1');

const WS_URL = 'ws://localhost:8000/ws/agent';

/* ─── Inline styles — no Tailwind in content scripts ────────────────────── */
// Using inline style objects so the component works both as a standalone
// web widget and as an extension content-script (where Tailwind may not apply).

const STYLES = {
  root: {
    position: 'fixed' as const,
    bottom: '24px',
    right: '24px',
    zIndex: 2147483647,
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    WebkitFontSmoothing: 'antialiased',
  },
  fab: (isOpen: boolean) => ({
    width: '52px',
    height: '52px',
    borderRadius: '50%',
    background: isOpen
      ? 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
      : 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: isOpen
      ? '0 0 0 0 transparent'
      : '0 0 20px rgba(5,150,105,0.45), 0 8px 24px rgba(0,0,0,0.4)',
    transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
    outline: 'none',
    color: '#fff',
  }),
  panel: {
    position: 'absolute' as const,
    bottom: '64px',
    right: '0',
    width: '360px',
    background: 'rgba(18, 18, 20, 0.96)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    borderRadius: '20px',
    border: '1px solid rgba(255,255,255,0.08)',
    boxShadow: '0 24px 64px -12px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.05)',
    overflow: 'hidden',
    color: '#e4e4e7',
    animation: 'allyScaleIn 0.22s cubic-bezier(0.16,1,0.3,1) both',
  },
  header: {
    padding: '14px 16px 0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  brandDot: {
    width: '26px',
    height: '26px',
    borderRadius: '8px',
    background: 'linear-gradient(135deg, #059669, #0d9488)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '13px',
    fontWeight: 800,
    color: '#fff',
  },
  brandLabel: {
    fontWeight: 700,
    fontSize: '13px',
    color: '#f4f4f5',
    letterSpacing: '-0.2px',
  },
  closeBtn: {
    background: 'rgba(255,255,255,0.06)',
    border: 'none',
    borderRadius: '8px',
    width: '28px',
    height: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: '#a1a1aa',
    transition: 'all 0.15s',
  },
  modeToggle: {
    margin: '12px 16px 0',
    display: 'flex',
    background: 'rgba(255,255,255,0.05)',
    borderRadius: '12px',
    padding: '3px',
    gap: '2px',
  },
  modeBtn: (active: boolean) => ({
    flex: 1,
    padding: '7px 0',
    borderRadius: '9px',
    border: 'none',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    transition: 'all 0.18s',
    background: active ? 'rgba(5,150,105,0.2)' : 'transparent',
    color: active ? '#34d399' : '#71717a',
    boxShadow: active ? 'inset 0 0 0 1px rgba(5,150,105,0.3)' : 'none',
  }),
  body: {
    padding: '14px 16px 16px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
  },
  statusRow: (status: PanelStatus) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    borderRadius: '12px',
    background:
      status === 'error'
        ? 'rgba(239,68,68,0.08)'
        : status === 'connecting'
        ? 'rgba(251,191,36,0.08)'
        : status === 'ready'
        ? 'rgba(16,185,129,0.08)'
        : 'rgba(255,255,255,0.04)',
    border: `1px solid ${
      status === 'error'
        ? 'rgba(239,68,68,0.2)'
        : status === 'connecting'
        ? 'rgba(251,191,36,0.2)'
        : status === 'ready'
        ? 'rgba(16,185,129,0.2)'
        : 'rgba(255,255,255,0.06)'
    }`,
  }),
  statusDot: (status: PanelStatus) => ({
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    background:
      status === 'error'
        ? '#ef4444'
        : status === 'connecting'
        ? '#fbbf24'
        : status === 'ready'
        ? '#10b981'
        : '#52525b',
    flexShrink: 0,
  }),
  statusText: (status: PanelStatus) => ({
    fontSize: '12px',
    fontWeight: 500,
    color:
      status === 'error'
        ? '#f87171'
        : status === 'connecting'
        ? '#fcd34d'
        : status === 'ready'
        ? '#34d399'
        : '#71717a',
  }),
  transcriptBox: {
    fontSize: '12px',
    color: '#fbbf24',
    background: 'rgba(251,191,36,0.04)',
    padding: '8px 12px',
    borderRadius: '12px',
    border: '1px solid rgba(251,191,36,0.12)',
    fontStyle: 'italic',
    wordBreak: 'break-word' as const,
  },
  chatLog: {
    maxHeight: '220px',
    overflowY: 'auto' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
    scrollbarWidth: 'thin' as const,
  },
  chatBubble: (role: 'user' | 'assistant') => ({
    maxWidth: '88%',
    alignSelf: role === 'user' ? ('flex-end' as const) : ('flex-start' as const),
    background:
      role === 'user'
        ? 'linear-gradient(135deg, #059669 0%, #0d9488 100%)'
        : 'rgba(255,255,255,0.06)',
    color: role === 'user' ? '#fff' : '#e4e4e7',
    borderRadius: role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
    padding: '9px 12px',
    fontSize: '13px',
    lineHeight: '1.5',
    wordBreak: 'break-word' as const,
  }),
  chatInput: {
    display: 'flex',
    gap: '8px',
    alignItems: 'flex-end',
  },
  chatTextArea: {
    flex: 1,
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '12px',
    padding: '10px 12px',
    color: '#f4f4f5',
    fontSize: '13px',
    resize: 'none' as const,
    outline: 'none',
    fontFamily: 'inherit',
    lineHeight: '1.5',
    maxHeight: '96px',
    overflow: 'auto',
  },
  sendBtn: (disabled: boolean) => ({
    width: '38px',
    height: '38px',
    flexShrink: 0,
    borderRadius: '10px',
    border: 'none',
    background: disabled ? 'rgba(255,255,255,0.06)' : 'linear-gradient(135deg, #059669, #0d9488)',
    color: disabled ? '#52525b' : '#fff',
    cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.15s',
    boxShadow: disabled ? 'none' : '0 0 12px rgba(5,150,105,0.35)',
  }),
  voiceBtn: (isActive: boolean) => ({
    width: '100%',
    padding: '12px',
    borderRadius: '14px',
    border: 'none',
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontSize: '13px',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    transition: 'all 0.2s',
    background: isActive
      ? 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)'
      : 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
    color: '#fff',
    boxShadow: isActive
      ? '0 4px 14px rgba(220,38,38,0.35)'
      : '0 4px 14px rgba(5,150,105,0.35)',
  }),
  divider: {
    height: '1px',
    background: 'rgba(255,255,255,0.06)',
    margin: '0 -16px',
  },
  footer: {
    padding: '10px 16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    fontSize: '10px',
    color: '#52525b',
  },
} as const;

/* ─── CSS keyframes injected once ───────────────────────────────────────── */
function ensureKeyframes() {
  if (document.getElementById('ally-widget-kf')) return;
  const style = document.createElement('style');
  style.id = 'ally-widget-kf';
  style.textContent = `
    @keyframes allyScaleIn {
      from { opacity: 0; transform: scale(0.88) translateY(8px); }
      to   { opacity: 1; transform: scale(1)   translateY(0);    }
    }
    @keyframes allyPulse {
      0%, 100% { transform: scale(1);    opacity: 1;   }
      50%       { transform: scale(1.12); opacity: 0.8; }
    }
    .ally-pulse { animation: allyPulse 1.4s ease-in-out infinite; }
    @keyframes allyFabGlow {
      0%, 100% { box-shadow: 0 0 20px rgba(5,150,105,0.45), 0 8px 24px rgba(0,0,0,0.4); }
      50%       { box-shadow: 0 0 32px rgba(5,150,105,0.65), 0 8px 24px rgba(0,0,0,0.4); }
    }
    .ally-fab-idle { animation: allyFabGlow 2.5s ease-in-out infinite; }
  `;
  document.head.appendChild(style);
}

/* ─── Component ─────────────────────────────────────────────────────────── */

export const DualAssistantWidget: React.FC = () => {
  // ── Panel state ──
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('voice');

  // ── Voice state ──
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<PanelStatus>('idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [lastResponse, setLastResponse] = useState('Press Alt + Space or tap the ✦ button to open ALLY.');
  const streamerRef = useRef<VoiceStreamer | null>(null);

  // ── Chat state ──
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatLogRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ensureKeyframes();
  }, []);

  // Auto-scroll chat log
  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [chatMessages]);

  /* ── Voice mode handlers ── */

  const startVoice = useCallback(async () => {
    if (isListening) return;
    const sessionId = `ally-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const streamer = new VoiceStreamer(
      sessionId,
      // onTranscript
      (text, isFinal) => {
        setLiveTranscript(isFinal ? '' : text);
        if (isFinal && text) setLastResponse(`"${text}"`);
      },
      // onAction
      (actions, _spoken) => {
        actions.forEach((action: any) => {
          const targetId = action.field_id ?? action.targetId;
          const value = action.value ?? '';
          if (targetId) {
            FormAutomator.executeAction({ type: 'FILL', targetId, value });
          }
        });
      },
      // onStatus
      (status, detail) => {
        setVoiceStatus(status);
        if (status === 'ready') {
          setLastResponse('Listening… speak to fill forms or ask for help.');
        }
        if (status === 'error') {
          setLastResponse(`Connection error: ${detail ?? 'check backend'}`);
        }
      },
    );

    streamerRef.current = streamer;
    setIsListening(true);
    setVoiceStatus('connecting');
    setLastResponse('Connecting to AI voice engine…');
    await streamer.start(WS_URL);
  }, [isListening]);

  const stopVoice = useCallback(() => {
    streamerRef.current?.stop();
    streamerRef.current = null;
    setIsListening(false);
    setVoiceStatus('idle');
    setLiveTranscript('');
    setLastResponse('Voice co-worker stopped.');
  }, []);

  const toggleVoice = useCallback(() => {
    if (isListening) stopVoice();
    else startVoice();
  }, [isListening, startVoice, stopVoice]);

  /* ── Chat mode handlers ── */

  const sendChat = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const schema = DOMAnalyzer.getLiveFormSchema();
      const res = await fetch(`${API_BASE}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('relay_token')
            ? { Authorization: `Bearer ${localStorage.getItem('relay_token')}` }
            : {}),
        },
        body: JSON.stringify({
          message: text,
          page_context: {
            title: document.title,
            url: window.location.href,
          },
          dom_schema: schema,
        }),
      });

      const data = res.ok ? await res.json() : { mode: 'faq', response: 'Backend unreachable.' };

      // If assistant detected form-fill intent, execute actions
      if (data.mode === 'fill' && Array.isArray(data.actions)) {
        data.actions.forEach((action: any) => {
          const targetId = action.field_id ?? action.targetId;
          const value = action.value ?? '';
          if (targetId) FormAutomator.executeAction({ type: 'FILL', targetId, value });
        });
      }

      const reply = data.response ?? data.spoken_response ?? 'Done.';
      setChatMessages(prev => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply, timestamp: Date.now() },
      ]);
    } catch {
      setChatMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the backend. Make sure the API server is running.',
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }, [chatInput, chatLoading]);

  const handleChatKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChat();
    }
  };

  /* ── Alt + Space global shortcut ── */

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* ── Cleanup on unmount ── */

  useEffect(() => {
    return () => {
      streamerRef.current?.stop();
    };
  }, []);

  /* ── Derived UI values ── */

  const statusLabel =
    voiceStatus === 'connecting'
      ? 'Connecting…'
      : voiceStatus === 'error'
      ? 'Connection Error'
      : voiceStatus === 'ready'
      ? 'Live Voice Feed Active'
      : isListening
      ? 'Listening…'
      : 'Ready';

  /* ── Render ── */

  return (
    <div style={STYLES.root}>
      {/* ── Floating Panel ── */}
      {isOpen && (
        <div style={STYLES.panel}>
          {/* Header */}
          <div style={STYLES.header}>
            <div style={STYLES.brandRow}>
              <div style={STYLES.brandDot}>✦</div>
              <span style={STYLES.brandLabel}>ALLY Co-worker</span>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <span style={{
                fontSize: '10px',
                background: 'rgba(255,255,255,0.06)',
                padding: '3px 7px',
                borderRadius: '6px',
                color: '#71717a',
                fontWeight: 600,
              }}>
                Alt + Space
              </span>
              <button
                onClick={() => setIsOpen(false)}
                style={STYLES.closeBtn}
                title="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Mode toggle */}
          <div style={STYLES.modeToggle}>
            <button
              style={STYLES.modeBtn(mode === 'voice')}
              onClick={() => setMode('voice')}
              id="ally-mode-voice"
            >
              🎙️ Voice
            </button>
            <button
              style={STYLES.modeBtn(mode === 'chat')}
              onClick={() => setMode('chat')}
              id="ally-mode-chat"
            >
              💬 Chat
            </button>
          </div>

          <div style={STYLES.body}>
            {/* ── VOICE MODE ── */}
            {mode === 'voice' && (
              <>
                {/* Status indicator */}
                <div style={STYLES.statusRow(voiceStatus)}>
                  <div
                    style={STYLES.statusDot(voiceStatus)}
                    className={isListening && voiceStatus === 'ready' ? 'ally-pulse' : ''}
                  />
                  <span style={STYLES.statusText(voiceStatus)}>{statusLabel}</span>
                </div>

                {/* Assistant message */}
                <div style={{
                  background: 'rgba(255,255,255,0.04)',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  fontSize: '13px',
                  lineHeight: '1.55',
                  color: '#d4d4d8',
                  border: '1px solid rgba(255,255,255,0.05)',
                  minHeight: '52px',
                }}>
                  {lastResponse}
                </div>

                {/* Live transcript */}
                {liveTranscript && (
                  <div style={STYLES.transcriptBox}>
                    🎙️ "{liveTranscript}"
                  </div>
                )}

                {/* Start/Stop button */}
                <button
                  onClick={toggleVoice}
                  style={STYLES.voiceBtn(isListening)}
                  id="ally-voice-toggle"
                >
                  {isListening ? (
                    <>
                      <MicOff size={15} />
                      <span>Stop Co-worker</span>
                    </>
                  ) : (
                    <>
                      <Mic size={15} className={!isListening ? '' : 'ally-pulse'} />
                      <span>Start Co-worker</span>
                    </>
                  )}
                </button>
              </>
            )}

            {/* ── CHAT MODE ── */}
            {mode === 'chat' && (
              <>
                {/* Chat log */}
                <div style={STYLES.chatLog} ref={chatLogRef}>
                  {chatMessages.length === 0 && (
                    <div style={{
                      textAlign: 'center',
                      color: '#52525b',
                      fontSize: '12px',
                      padding: '20px 0',
                    }}>
                      <Sparkles size={18} style={{ margin: '0 auto 8px', color: '#3f3f46' }} />
                      Ask a question or give a form-fill command.
                    </div>
                  )}
                  {chatMessages.map(msg => (
                    <div key={msg.id} style={STYLES.chatBubble(msg.role)}>
                      {msg.text}
                    </div>
                  ))}
                  {chatLoading && (
                    <div style={{ ...STYLES.chatBubble('assistant'), display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                      <span>Thinking…</span>
                    </div>
                  )}
                </div>

                {/* Chat input */}
                <div style={STYLES.chatInput}>
                  <textarea
                    ref={chatInputRef}
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={handleChatKeyDown}
                    placeholder="Ask a question or type a command…"
                    rows={1}
                    style={STYLES.chatTextArea}
                    id="ally-chat-input"
                  />
                  <button
                    onClick={sendChat}
                    disabled={!chatInput.trim() || chatLoading}
                    style={STYLES.sendBtn(!chatInput.trim() || chatLoading)}
                    id="ally-chat-send"
                    title="Send (Enter)"
                  >
                    {chatLoading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={14} />}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div style={STYLES.divider} />
          <div style={STYLES.footer}>
            <Sparkles size={10} />
            <span>ALLY — The Web, Within Everyone's Reach</span>
          </div>
        </div>
      )}

      {/* ── FAB (Floating Action Button) ── */}
      <button
        onClick={() => setIsOpen(prev => !prev)}
        style={STYLES.fab(isOpen)}
        className={!isOpen ? 'ally-fab-idle' : ''}
        id="ally-fab"
        title="Open ALLY Co-worker (Alt + Space)"
        aria-label="Toggle ALLY AI Assistant"
      >
        {isOpen ? (
          <ChevronDown size={20} />
        ) : (
          <Sparkles size={20} />
        )}
      </button>
    </div>
  );
};

export default DualAssistantWidget;
