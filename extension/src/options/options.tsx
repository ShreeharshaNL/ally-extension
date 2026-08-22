import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { StorageManager } from '../storage/storage_manager';
import { AccessibilityPreferences } from '@relay/shared-types';
import { Mic, CheckCircle2, AlertCircle, Volume2, ShieldCheck, RefreshCw } from 'lucide-react';

const OptionsApp: React.FC = () => {
  const [apiUrl, setApiUrl] = useState<string>('http://localhost:8000/api/v1');
  const [preferences, setPreferences] = useState<AccessibilityPreferences>({
    highContrast: false,
    largeText: false,
    voiceSpeed: 1.0,
    voicePitch: 1.0,
    preferredSpeechLang: 'en-IN',
    autoReadPageOnLoad: false,
    showFocusRing: true,
    focusRingColor: '#10b981',
    audioFeedbackEnabled: true,
    keyboardShortcutsEnabled: true
  });
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [micPermissionState, setMicPermissionState] = useState<'prompt' | 'granted' | 'denied' | 'testing'>('prompt');
  const [micStatusMsg, setMicStatusMsg] = useState<string>('Click button below to grant & test microphone access.');

  useEffect(() => {
    StorageManager.getApiUrl().then(setApiUrl);
    StorageManager.getPreferences().then(setPreferences);

    // Check existing mic permission
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' as PermissionName }).then((res) => {
        setMicPermissionState(res.state as any);
        if (res.state === 'granted') {
          setMicStatusMsg('✓ Microphone permission is active and granted for ALLY.');
        }
      }).catch(() => {});
    }
  }, []);

  const testAndGrantMicrophone = async () => {
    setMicPermissionState('testing');
    setMicStatusMsg('Requesting microphone permission from Chrome...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop());
      setMicPermissionState('granted');
      setMicStatusMsg('✓ SUCCESS! Microphone permission granted permanently to ALLY extension.');
    } catch (err: any) {
      setMicPermissionState('denied');
      setMicStatusMsg('❌ Microphone blocked. Please click the camera/mic icon in the Chrome URL address bar above and select "Always allow".');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await StorageManager.saveApiUrl(apiUrl);
    await StorageManager.savePreferences(preferences);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="max-w-2xl mx-auto my-8 bg-white rounded-3xl shadow-2xl p-8 border border-slate-200 font-sans">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-5 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center p-2">
            <img src="/image.png" alt="ALLY" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">ALLY Extension Settings</h1>
            <p className="text-xs font-semibold text-emerald-600">Universal Web Accessibility & Voice Assistant</p>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      {/* Microphone Permission Center */}
      <div className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 text-white border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Microphone Permission Center</h2>
          </div>
          <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full ${
            micPermissionState === 'granted' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
            micPermissionState === 'denied' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
            'bg-amber-500/20 text-amber-300 border border-amber-500/40'
          }`}>
            {micPermissionState.toUpperCase()}
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Chrome requires one-time permission inside an extension tab to allow the Side Panel and In-Page voice assistant to capture speech.
        </p>

        <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 text-xs font-mono text-slate-300 flex items-center gap-2">
          {micPermissionState === 'granted' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />}
          <span>{micStatusMsg}</span>
        </div>

        <button
          type="button"
          onClick={testAndGrantMicrophone}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition"
        >
          {micPermissionState === 'testing' ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Prompting Microphone in Chrome...</span>
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" />
              <span>Click to Test & Grant Microphone Permission</span>
            </>
          )}
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Speech & Language Settings */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Voice & Speech Preferences</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Default Speech Recognition Language
              </label>
              <select
                value={preferences.preferredSpeechLang}
                onChange={(e) => setPreferences({ ...preferences, preferredSpeechLang: e.target.value as any })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-semibold bg-white"
              >
                <option value="en-IN">English (India) — en-IN</option>
                <option value="kn-IN">Kannada (ಕನ್ನಡ) — kn-IN</option>
                <option value="hi-IN">Hindi (हिन्दी) — hi-IN</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Voice Assistant Speech Speed ({preferences.voiceSpeed}x)
              </label>
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.1"
                value={preferences.voiceSpeed}
                onChange={(e) => setPreferences({ ...preferences, voiceSpeed: parseFloat(e.target.value) })}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600 mt-3"
              />
            </div>
          </div>
        </div>

        {/* Backend API Configuration */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <label className="block text-xs font-bold text-slate-700">
            ALLY API Endpoint URL
          </label>
          <input
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-xs text-slate-800"
            placeholder="http://localhost:8000/api/v1"
            required
          />
        </div>

        {/* Keyboard Shortcuts Summary */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div className="font-bold text-slate-700 uppercase tracking-wider">Keyboard Shortcuts</div>
          <div className="flex justify-between items-center text-slate-600">
            <span>Toggle ALLY Side Panel</span>
            <kbd className="px-2.5 py-1 bg-white border border-slate-300 rounded-md font-mono font-bold text-slate-800 shadow-sm">Alt + R</kbd>
          </div>
          <div className="flex justify-between items-center text-slate-600">
            <span>Toggle Voice Assistant</span>
            <kbd className="px-2.5 py-1 bg-white border border-slate-300 rounded-md font-mono font-bold text-slate-800 shadow-sm">Alt + V</kbd>
          </div>
        </div>

        {/* Submit */}
        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
};

const rootEl = document.getElementById('options-root');
if (rootEl) {
  createRoot(rootEl).render(<OptionsApp />);
}
