import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { StorageManager } from '../storage/storage_manager';
import { AccessibilityPreferences, UserProfile } from '@relay/shared-types';

const PopupApp: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<chrome.tabs.Tab | null>(null);
  const [preferences, setPreferences] = useState<AccessibilityPreferences | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [apiConnected, setApiConnected] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('Ready to assist');

  useEffect(() => {
    // Get active tab
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) setCurrentTab(tabs[0]);
      });
    }

    // Load preferences
    StorageManager.getPreferences().then(setPreferences);
    StorageManager.getProfile().then(setUserProfile);

    // Check backend health
    StorageManager.getApiUrl().then((url) => {
      fetch(`${url.replace('/api/v1', '')}/health`)
        .then((res) => setApiConnected(res.ok))
        .catch(() => setApiConnected(false));
    });
  }, []);

  const sendTabMessage = (action: string, payload?: any) => {
    if (typeof chrome !== 'undefined' && chrome.tabs && currentTab?.id) {
      chrome.tabs.sendMessage(currentTab.id, { type: 'TRIGGER_ACTION', action, payload }, (res) => {
        if (chrome.runtime.lastError) {
          setStatusMessage('Please refresh page to activate Relay.');
        } else {
          setStatusMessage(`Triggered: ${action}`);
        }
      });
    }
  };

  const toggleLanguage = () => {
    if (!preferences) return;
    const nextLang = preferences.preferredSpeechLang === 'kn-IN' ? 'en-IN' : 'kn-IN';
    const updated = { ...preferences, preferredSpeechLang: nextLang as any };
    setPreferences(updated);
    StorageManager.savePreferences(updated);
    sendTabMessage('SET_LANGUAGE', nextLang);
  };

  const toggleHighContrast = () => {
    if (!preferences) return;
    const updated = { ...preferences, highContrast: !preferences.highContrast };
    setPreferences(updated);
    StorageManager.savePreferences(updated);
    sendTabMessage('TOGGLE_HIGH_CONTRAST', updated.highContrast);
  };

  const openOptionsPage = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open('../options/options.html', '_blank');
    }
  };

  const openDashboard = () => {
    window.open('http://localhost:5173/dashboard', '_blank');
  };

  const isKannada = preferences?.preferredSpeechLang === 'kn-IN';

  return (
    <div className="p-4 flex flex-col gap-3.5 bg-slate-50 min-h-[460px] text-slate-800">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b pb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
            R
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 leading-none">RELAY</h1>
            <p className="text-[11px] text-slate-500 mt-0.5">Accessibility Assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleLanguage}
            className="px-2 py-1 text-xs font-semibold rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition border border-indigo-200"
            title="Toggle Language"
          >
            {isKannada ? 'ಕನ್ನಡ' : 'English'}
          </button>
          <span
            className={`w-2.5 h-2.5 rounded-full ${apiConnected ? 'bg-emerald-500' : 'bg-amber-400'}`}
            title={apiConnected ? 'API Connected' : 'Local Fallback Mode'}
          />
        </div>
      </div>

      {/* Active Webpage Card */}
      <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-sm text-xs">
        <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">Active Service</div>
        <div className="font-semibold text-slate-800 truncate" title={currentTab?.title}>
          {currentTab?.title || 'Citizen Portal'}
        </div>
        <div className="text-[11px] text-slate-500 truncate mt-0.5" title={currentTab?.url}>
          {currentTab?.url || 'http://localhost:5173/demo'}
        </div>
      </div>

      {/* Core Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => sendTabMessage('START_VOICE')}
          className="col-span-2 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition"
        >
          <span>🎙️</span>
          <span>{isKannada ? 'ಧ್ವನಿ ಸಹಾಯಕ ಪ್ರಾರಂಭಿಸಿ' : 'Start Voice Assistant'}</span>
        </button>

        <button
          onClick={() => sendTabMessage('ANALYZE_PAGE')}
          className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs border border-slate-200 flex items-center gap-1.5 shadow-sm transition"
        >
          <span>🔍</span>
          <span>{isKannada ? 'ಪುಟ ವಿಶ್ಲೇಷಿಸಿ' : 'Analyze Page'}</span>
        </button>

        <button
          onClick={() => sendTabMessage('FILL_FORM')}
          className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs border border-slate-200 flex items-center gap-1.5 shadow-sm transition"
        >
          <span>✍️</span>
          <span>{isKannada ? 'ಫಾರ್ಮ್ ಭರ್ತಿ ಮಾಡಿ' : 'Fill Form'}</span>
        </button>

        <button
          onClick={() => sendTabMessage('READ_PAGE')}
          className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs border border-slate-200 flex items-center gap-1.5 shadow-sm transition"
        >
          <span>🔊</span>
          <span>{isKannada ? 'ಪುಟ ಓದಿ' : 'Read Page'}</span>
        </button>

        <button
          onClick={() => sendTabMessage('EXPLAIN_PAGE')}
          className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs border border-slate-200 flex items-center gap-1.5 shadow-sm transition"
        >
          <span>💡</span>
          <span>{isKannada ? 'ವಿವರಿಸಿ' : 'Explain Page'}</span>
        </button>
      </div>

      {/* Accessibility Quick Toggles */}
      <div className="bg-slate-100/80 rounded-lg p-2.5 border border-slate-200 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">High Contrast Mode</span>
        <button
          onClick={toggleHighContrast}
          className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
            preferences?.highContrast
              ? 'bg-amber-500 text-black'
              : 'bg-white text-slate-600 border border-slate-300'
          }`}
        >
          {preferences?.highContrast ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Footer Navigation */}
      <div className="mt-auto pt-2 border-t flex justify-between text-[11px] text-slate-500">
        <button onClick={openDashboard} className="hover:text-emerald-700 font-medium">
          Open Dashboard →
        </button>
        <button onClick={openOptionsPage} className="hover:text-slate-800">
          Settings ⚙️
        </button>
      </div>
    </div>
  );
};

const rootEl = document.getElementById('popup-root');
if (rootEl) {
  createRoot(rootEl).render(<PopupApp />);
}
