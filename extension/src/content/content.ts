import React from 'react';
import { createRoot } from 'react-dom/client';
import { InPageRelay } from './inpage_relay';
import { DOMAnalyzer } from '../analyzer/dom_analyzer';
import { FormAutomator } from '../automation/form_automator';

let activeRecognition: any = null;

// Chrome Extension message bus listener
if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'PING') {
      sendResponse({ status: 'alive', url: window.location.href, title: document.title });
      return true;
    }

    if (request.type === 'GET_PAGE_DATA') {
      try {
        const analysis = DOMAnalyzer.analyzePage();
        const docs = DOMAnalyzer.extractDocuments();
        const links = DOMAnalyzer.extractPageLinks();
        const jargon = DOMAnalyzer.detectPageJargon();
        sendResponse({
          elements: analysis.elements || [],
          docs,
          links,
          jargon,
          url: window.location.href,
          title: document.title
        });
      } catch (err) {
        sendResponse({
          elements: [],
          docs: [],
          links: [],
          jargon: [],
          url: window.location.href,
          title: document.title
        });
      }
      return true;
    }

    if (request.type === 'AUTO_FILL_ACTIONS') {
      (async () => {
        const actions: Array<{ targetId: string; value: any }> = request.actions || [];
        let filledCount = 0;

        for (const action of actions) {
          if (action.targetId && action.value !== undefined) {
            const ok = await FormAutomator.executeAction({
              type: 'FILL',
              targetId: action.targetId,
              value: action.value
            });
            if (ok) filledCount++;
          }
        }

        sendResponse({ success: true, filledCount });
      })();
      return true;
    }

    if (request.type === 'AUTO_FILL_MAPPINGS') {
      (async () => {
        const mappings: Record<string, string> = request.mappings || {};
        const filledCount = await FormAutomator.fillFormFromMappings(mappings);
        sendResponse({ success: true, filledCount });
      })();
      return true;
    }

    if (request.type === 'JUMP_TO_ELEMENT') {
      const el = document.querySelector<HTMLElement>(`[data-relay-id="${request.elementId}"]`) ||
                 document.getElementById(request.elementId) ||
                 document.querySelector<HTMLElement>(`[name="${request.elementId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
        FormAutomator.highlightElement(el);
      }
      sendResponse({ success: true });
      return true;
    }

    if (request.type === 'SEARCH_ELEMENT') {
      const res = DOMAnalyzer.searchAndHighlight(request.query);
      sendResponse(res);
      return true;
    }

    // In-Page Direct Voice Speech Recognition (Bypasses Chrome Extension SidePanel audio isolation)
    if (request.type === 'START_TAB_VOICE') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        sendResponse({ success: false, message: 'Web Speech API not supported in tab.' });
        return true;
      }

      if (activeRecognition) {
        try { activeRecognition.stop(); } catch (e) {}
      }

      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = request.language || 'en-IN';

        recognition.onstart = () => {
          chrome.runtime.sendMessage({ type: 'TAB_VOICE_STARTED' });
        };

        recognition.onresult = (event: any) => {
          let text = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            text += event.results[i][0].transcript;
          }
          const isFinal = event.results[event.results.length - 1].isFinal;
          chrome.runtime.sendMessage({
            type: isFinal ? 'TAB_VOICE_FINAL' : 'TAB_VOICE_INTERIM',
            transcript: text
          });
        };

        recognition.onerror = (err: any) => {
          chrome.runtime.sendMessage({ type: 'TAB_VOICE_ERROR', error: String(err.error || err) });
        };

        recognition.onend = () => {
          chrome.runtime.sendMessage({ type: 'TAB_VOICE_END' });
        };

        recognition.start();
        activeRecognition = recognition;
        sendResponse({ success: true });
      } catch (e: any) {
        sendResponse({ success: false, error: e.message });
      }
      return true;
    }

    if (request.type === 'STOP_TAB_VOICE') {
      if (activeRecognition) {
        try { activeRecognition.stop(); } catch (e) {}
        activeRecognition = null;
      }
      sendResponse({ success: true });
      return true;
    }
  });
}

// Avoid double injection for floating in-page UI
if (!document.getElementById('relay-accessibility-root')) {
  const container = document.createElement('div');
  container.id = 'relay-accessibility-root';
  document.body.appendChild(container);

  const root = createRoot(container);
  root.render(React.createElement(InPageRelay));
}
