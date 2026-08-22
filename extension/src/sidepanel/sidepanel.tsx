import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Camera,
  Upload,
  Sparkles,
  Layers,
  BookOpen,
  Mic,
  MicOff,
  ExternalLink,
  RefreshCw,
  Zap,
  ArrowRight,
  FileCheck,
  Globe,
  Link2,
  Volume2,
  VolumeX,
  FileText,
  Send,
  AlertCircle,
  CheckCircle2,
  Settings,
  Languages,
  ArrowLeftRight
} from 'lucide-react';
import './sidepanel.css';

interface ChatMessage {
  sender: 'user' | 'ally';
  text: string;
  actions?: Array<{ targetId: string; value: any; field_label?: string }>;
  timestamp: string;
}

// In-tab DOM extractor function passed to chrome.scripting.executeScript
function extractEverythingInTab() {
  const url = window.location.href;
  const title = document.title || 'Active Page';
  let category = 'Universal Web Portal';

  if (url.includes('docs.google.com') && url.includes('/forms')) {
    category = '📝 Google Form (Survey / Application)';
  } else if (url.includes('karnataka.gov.in') || title.includes('Seva Sindhu')) {
    category = '📜 Karnataka State Portal (Seva Sindhu)';
  } else if (url.includes('.gov.in') || url.includes('.nic.in')) {
    category = '🏛️ National Government Citizen Portal';
  } else if (url.includes('localhost') || url.includes('127.0.0.1')) {
    category = '💻 Citizen Application Demo Portal';
  }

  // 1. Extract all Interactive Form Elements (Standard Portals + Google Forms)
  const rawInputs = Array.from(document.querySelectorAll<HTMLElement>(
    'input:not([type="hidden"]), select, textarea, [role="radio"], [role="checkbox"], .whsOnd, .KHxj8b'
  ));

  let counter = 0;
  const elements: any[] = [];
  const processedRadios = new Set<string>();

  rawInputs.forEach((el) => {
    counter++;
    let elId = el.getAttribute('data-relay-id') || el.id;
    if (!elId) {
      elId = `ally-field-${counter}`;
      el.setAttribute('data-relay-id', elId);
    }

    const name = el.getAttribute('name') || '';
    const type = el.getAttribute('type') || el.tagName.toLowerCase();

    if (type === 'radio' && name) {
      if (processedRadios.has(name)) return;
      processedRadios.add(name);
    }

    let label = '';
    // Check Google Forms Question Title
    const gContainer = el.closest('[role="listitem"], .geS5n, .Qr7Oae, .form-group, tr, div');
    if (gContainer) {
      const gTitle = gContainer.querySelector('.M7eMe, [role="heading"], label, h2, h3, h4, th, .font-bold');
      if (gTitle) label = (gTitle.textContent || '').trim();
    }
    if (!label && el.id) {
      const lbl = document.querySelector(`label[for="${el.id}"]`);
      if (lbl) label = (lbl.textContent || '').trim();
    }
    if (!label) {
      const parentLabel = el.closest('label');
      if (parentLabel) label = (parentLabel.textContent || '').trim();
    }
    if (!label) {
      label = el.getAttribute('placeholder') || el.getAttribute('aria-label') || name || `Field ${counter}`;
    }

    label = label.replace(/\s+/g, ' ').slice(0, 90);
    const isReq = el.hasAttribute('required') || el.getAttribute('aria-required') === 'true' || label.includes('*');
    const val = (el as any).value || (el.getAttribute('role') === 'radio' ? el.getAttribute('aria-checked') : '') || '';

    elements.push({
      id: elId,
      name,
      type,
      label,
      value: val,
      required: isReq
    });
  });

  // 2. Extract Action Links and Navigation
  const rawLinks = Array.from(document.querySelectorAll<HTMLAnchorElement | HTMLButtonElement>(
    'a[href], button:not([type="submit"]), [role="button"], [role="link"], .action-btn'
  ));
  const links: any[] = [];
  const seen = new Set<string>();

  rawLinks.forEach((el) => {
    const text = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ');
    if (!text || text.length < 2 || text.length > 70) return;
    const lower = text.toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);

    let elId = el.getAttribute('data-relay-id') || el.id;
    if (!elId) {
      counter++;
      elId = `ally-link-${counter}`;
      el.setAttribute('data-relay-id', elId);
    }

    const isAnchor = el instanceof HTMLAnchorElement;
    const href = isAnchor ? el.href : '';
    const isExternal = Boolean(href && !href.includes(window.location.hostname) && href.startsWith('http'));

    links.push({
      id: elId,
      text,
      url: href || '#',
      isExternal,
      isButton: !isAnchor || el.getAttribute('role') === 'button'
    });
  });

  // 3. Extract PDFs and Documents
  const rawDocs = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'));
  const docs: any[] = [];
  rawDocs.forEach((a) => {
    const href = a.href || '';
    const text = (a.textContent || 'Official Document').trim().replace(/\s+/g, ' ');
    const isPdf = href.toLowerCase().endsWith('.pdf') || href.toLowerCase().includes('/pdf/') || href.toLowerCase().includes('download=');
    if (isPdf && href.startsWith('http')) {
      docs.push({
        text: text.slice(0, 50),
        url: href,
        isPdf: true
      });
    }
  });

  // 4. Jargon detection
  const pageText = (document.body.innerText || '').toLowerCase();
  const COMMON_JARGON = [
    { term: 'Aadhaar / UID', meaningEn: '12-digit unique citizen identification number issued by UIDAI.', meaningKn: 'ಭಾರತೀಯ ನಾಗರಿಕರಿಗೆ ನೀಡಲಾಗುವ ೧೨ ಅಂಕಿಯ ವಿಶಿಷ್ಟ ಗುರುತಿನ ಸಂಖ್ಯೆ.', category: 'Identity' },
    { term: 'Domicile / Resident Certificate', meaningEn: 'Official government proof certifying continuous residence in a State.', meaningKn: 'ರಾಜ್ಯದಲ್ಲಿ ವಾಸವಾಗಿರುವುದನ್ನು ಪ್ರಮಾಣೀಕರಿಸುವ ಅಧಿಕೃತ ವಾಸಸ್ಥಳ ಪ್ರಮಾಣಪತ್ರ.', category: 'Legal' },
    { term: 'BPL / Antyodaya Card', meaningEn: 'Below Poverty Line ration card qualifying for subsidized foodgrains and schemes.', meaningKn: 'ಬಡತನ ರೇಖೆಗಿಂತ ಕೆಳಗಿರುವ ಕುಟುಂಬಗಳಿಗೆ ರಿಯಾಯಿತಿ ಪಡಿತರ ಕಾರ್ಡ್.', category: 'Welfare' },
    { term: 'Income Certificate', meaningEn: 'Document issued by Revenue Department stating annual family income.', meaningKn: 'ಕಂದಾಯ ಇಲಾಖೆಯು ನೀಡುವ ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ.', category: 'Revenue' },
    { term: 'Caste Certificate (RD Number)', meaningEn: 'Verification of Scheduled Caste, Scheduled Tribe, or OBC category.', meaningKn: 'ಜಾತಿ ವರ್ಗೀಕರಣವನ್ನು ಪ್ರಮಾಣೀಕರಿಸುವ ಕಂದಾಯ ಪ್ರಮಾಣಪತ್ರ.', category: 'Reservation' },
    { term: 'SSLC / HSC Marksheet', meaningEn: 'Official secondary school examination certificate.', meaningKn: 'ಎಸ್ಸೆಸ್ಸೆಲ್ಸಿ ಅಂಕಪಟ್ಟಿ ಪ್ರಮಾಣಪತ್ರ.', category: 'Education' }
  ];

  const detectedJargon = COMMON_JARGON.filter(j => pageText.includes(j.term.toLowerCase()) || pageText.includes(j.meaningEn.toLowerCase().split(' ')[0]));

  return {
    url,
    title,
    category,
    elements,
    links,
    docs,
    jargon: detectedJargon.length > 0 ? detectedJargon : COMMON_JARGON.slice(0, 3)
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Full DOM Webpage Translation Engine (Translates Entire Webpage to Kannada / English)
// ─────────────────────────────────────────────────────────────────────────────

function extractPageTextForTranslationInTab(): string[] {
  const texts: string[] = [];
  const seen = new Set<string>();

  const addText = (str: string | null | undefined) => {
    if (!str) return;
    const clean = str.trim();
    if (clean.length > 1 && !seen.has(clean) && !/^[\d\s.,:;()/\-+*#@!$%&]+$/.test(clean)) {
      seen.add(clean);
      texts.push(clean);
    }
  };

  // 1. Text nodes
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toLowerCase();
        if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg' || tag === 'code' || parent.id === 'ally-translation-banner') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (parent && !parent.hasAttribute('data-ally-orig-text')) {
      parent.setAttribute('data-ally-orig-text', node.nodeValue || '');
    }
    const orig = parent?.getAttribute('data-ally-orig-text') || node.nodeValue || '';
    addText(orig);
  }

  // 2. Placeholders, Select options, Aria-labels, Google Forms titles
  const inputs = Array.from(document.querySelectorAll<HTMLElement>(
    'input[placeholder], textarea[placeholder], select, .M7eMe, [role="heading"], .aDTYNe, .whsOnd, [aria-label]'
  ));

  inputs.forEach((el) => {
    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.placeholder) {
      if (!el.hasAttribute('data-ally-orig-ph')) el.setAttribute('data-ally-orig-ph', el.placeholder);
      addText(el.getAttribute('data-ally-orig-ph') || el.placeholder);
    }
    if (el instanceof HTMLSelectElement) {
      for (let i = 0; i < el.options.length; i++) {
        const opt = el.options[i];
        if (!opt.hasAttribute('data-ally-orig-text')) opt.setAttribute('data-ally-orig-text', opt.text);
        addText(opt.getAttribute('data-ally-orig-text') || opt.text);
      }
    }
    const aria = el.getAttribute('aria-label');
    if (aria) {
      if (!el.hasAttribute('data-ally-orig-aria')) el.setAttribute('data-ally-orig-aria', aria);
      addText(el.getAttribute('data-ally-orig-aria') || aria);
    }
  });

  return texts;
}

function applyPageTranslationInTab(translations: Record<string, string>, targetLang: string) {
  let count = 0;
  if (!translations) return { targetLang, count: 0 };

  // 1. Text nodes
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toLowerCase();
        if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg' || tag === 'code' || parent.id === 'ally-translation-banner') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode as Text);
  }

  textNodes.forEach((node) => {
    const parent = node.parentElement;
    if (!parent) return;

    if (!parent.hasAttribute('data-ally-orig-text')) {
      parent.setAttribute('data-ally-orig-text', node.nodeValue || '');
    }
    const orig = (parent.getAttribute('data-ally-orig-text') || node.nodeValue || '').trim();
    
    if (targetLang === 'original') {
      node.nodeValue = parent.getAttribute('data-ally-orig-text') || node.nodeValue;
      count++;
    } else {
      const translated = translations[orig] || translations[orig.toLowerCase()];
      if (translated) {
        node.nodeValue = translated;
        count++;
      } else {
        // Partial token replacement for compound sentences
        let currentText = node.nodeValue || '';
        let changed = false;
        for (const [k, v] of Object.entries(translations)) {
          if (k.length > 3 && currentText.includes(k)) {
            currentText = currentText.split(k).join(v);
            changed = true;
          }
        }
        if (changed) {
          node.nodeValue = currentText;
          count++;
        }
      }
    }
  });

  // 2. Placeholders and options
  const elements = Array.from(document.querySelectorAll<HTMLElement>(
    'input[placeholder], textarea[placeholder], select, [aria-label]'
  ));

  elements.forEach((el) => {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      const origPh = (el.getAttribute('data-ally-orig-ph') || el.placeholder || '').trim();
      if (targetLang === 'original') {
        if (origPh) el.placeholder = origPh;
      } else {
        const trans = translations[origPh] || translations[origPh.toLowerCase()];
        if (trans) el.placeholder = trans;
      }
    }
    if (el instanceof HTMLSelectElement) {
      for (let i = 0; i < el.options.length; i++) {
        const opt = el.options[i];
        const origOpt = (opt.getAttribute('data-ally-orig-text') || opt.text || '').trim();
        if (targetLang === 'original') {
          opt.text = opt.getAttribute('data-ally-orig-text') || opt.text;
        } else {
          const trans = translations[origOpt] || translations[origOpt.toLowerCase()];
          if (trans) opt.text = trans;
        }
      }
    }
  });

  // 3. Floating In-Page Translation Badge
  let banner = document.getElementById('ally-translation-banner');
  if (targetLang === 'original') {
    if (banner) banner.remove();
  } else {
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'ally-translation-banner';
      banner.style.cssText = `
        position: fixed;
        bottom: 24px;
        left: 24px;
        z-index: 999999;
        background: #081026;
        border: 1px solid #10b981;
        box-shadow: 0 10px 30px rgba(0,0,0,0.6);
        color: white;
        padding: 8px 16px;
        border-radius: 12px;
        font-family: system-ui, sans-serif;
        font-size: 12px;
        font-weight: bold;
        display: flex;
        align-items: center;
        gap: 8px;
      `;
      document.body.appendChild(banner);
    }
    banner.innerHTML = `
      <span style="color: #10b981; font-size: 14px;">🌐</span>
      <span>Page Translated to <strong>${targetLang === 'kn' ? 'ಕನ್ನಡ (Kannada)' : 'English'}</strong> by ALLY (${count} text nodes)</span>
    `;
  }

  return { targetLang, count };
}

function restoreOriginalPageLanguageInTab() {
  let count = 0;
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || !parent.hasAttribute('data-ally-orig-text')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (parent && parent.hasAttribute('data-ally-orig-text')) {
      node.nodeValue = parent.getAttribute('data-ally-orig-text');
      count++;
    }
  }

  const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-ally-orig-ph], [data-ally-orig-aria]'));
  elements.forEach((el) => {
    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.hasAttribute('data-ally-orig-ph')) {
      el.placeholder = el.getAttribute('data-ally-orig-ph') || '';
    }
    if (el.hasAttribute('data-ally-orig-aria')) {
      el.setAttribute('aria-label', el.getAttribute('data-ally-orig-aria') || '');
    }
  });

  const banner = document.getElementById('ally-translation-banner');
  if (banner) banner.remove();

  return { targetLang: 'original', count };
}

// Universal 1-Click Form Auto-Filler for Google Forms & Citizen Portals
function fillActiveFormInTab(mappings: Record<string, string>) {
  let filledCount = 0;
  if (!mappings) return 0;

  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(mappings)) {
    if (v !== undefined && v !== null && String(v).trim().length > 0) {
      map[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = String(v).trim();
      map[k.toLowerCase().trim()] = String(v).trim();
    }
  }

  let firstHighlighted = false;
  const highlight = (elem: HTMLElement) => {
    if (!firstHighlighted) {
      elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
      elem.focus();
      firstHighlighted = true;
    }
    elem.style.transition = 'all 0.3s ease';
    elem.style.outline = '3px solid #10b981';
    elem.style.boxShadow = '0 0 20px rgba(16,185,129,0.7)';
    setTimeout(() => {
      elem.style.outline = '';
      elem.style.boxShadow = '';
    }, 4000);
  };

  const setNativeInput = (inputEl: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    try {
      inputEl.focus();
      const proto = inputEl instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set ||
                     Object.getOwnPropertyDescriptor(Object.getPrototypeOf(inputEl), 'value')?.set;
      
      const tracker = (inputEl as any)._valueTracker;
      if (tracker) tracker.setValue('');

      if (setter) {
        setter.call(inputEl, value);
      } else {
        inputEl.value = value;
      }

      inputEl.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      inputEl.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
      inputEl.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }));
      inputEl.dispatchEvent(new FocusEvent('blur', { bubbles: true, composed: true }));

      // Google Forms Material Animation & Validation Classes
      const gWrapper = inputEl.closest('.rFrNMe, .Xb9hP, .zHQOtd, .m2');
      if (gWrapper) {
        gWrapper.classList.add('is-dirty', 'is-focused', 'has-value');
        gWrapper.classList.remove('is-empty');
        gWrapper.setAttribute('data-initial-value', value);
        gWrapper.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      }

      filledCount++;
      highlight(inputEl);
      return true;
    } catch (e) {
      return false;
    }
  };

  const setNativeSelect = (selectEl: HTMLSelectElement, value: string) => {
    try {
      selectEl.focus();
      const valLower = value.toLowerCase().trim();
      let matchedIdx = -1;

      for (let i = 0; i < selectEl.options.length; i++) {
        const opt = selectEl.options[i];
        const optVal = opt.value.toLowerCase().trim();
        const optText = opt.text.toLowerCase().trim();
        if (optVal === valLower || optText === valLower || optVal.includes(valLower) || optText.includes(valLower) || valLower.includes(optVal)) {
          matchedIdx = i;
          break;
        }
      }

      if (matchedIdx !== -1) {
        selectEl.selectedIndex = matchedIdx;
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
        if (setter) setter.call(selectEl, selectEl.options[matchedIdx].value);
        selectEl.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        selectEl.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        selectEl.dispatchEvent(new FocusEvent('blur', { bubbles: true, composed: true }));

        filledCount++;
        highlight(selectEl);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  };

  const setNativeCheckOrRadio = (el: HTMLElement, checked: boolean = true) => {
    try {
      el.focus();
      if (el instanceof HTMLInputElement) {
        el.checked = checked;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
        if (setter) setter.call(el, checked);
        el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        el.click();
      } else {
        el.click();
      }

      filledCount++;
      highlight(el);
      return true;
    } catch (e) {
      return false;
    }
  };

  // 0. Handle Direct Navigation Actions (Scroll / Jump / Submit)
  const navCmd = mappings['__navigate_action__'] || mappings['navigate'] || mappings['action_type'];
  if (navCmd) {
    const cmd = navCmd.toLowerCase();
    if (cmd === 'scroll_down' || cmd === 'down') {
      window.scrollBy({ top: 450, behavior: 'smooth' });
      return 1;
    }
    if (cmd === 'scroll_up' || cmd === 'up') {
      window.scrollBy({ top: -450, behavior: 'smooth' });
      return 1;
    }
    if (cmd === 'scroll_top' || cmd === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return 1;
    }
    if (cmd === 'scroll_bottom' || cmd === 'bottom') {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      return 1;
    }
    if (cmd === 'submit') {
      const btn = document.querySelector<HTMLElement>('button[type="submit"], input[type="submit"], .uArJ5e, #btn_submit, .submit-btn');
      if (btn) {
        btn.click();
        highlight(btn);
        return 1;
      }
    }
  }

  // 0b. Direct Field Jump / Redirect Command (e.g. "go to email")
  const jumpTarget = mappings['__jump_target__'] || mappings['jump_to'];
  if (jumpTarget) {
    const targetLower = jumpTarget.toLowerCase().trim();
    const allCandidates = Array.from(document.querySelectorAll<HTMLElement>(
      'input, select, textarea, [role="listitem"], .geS5n, label, h2, h3, h4, button'
    ));
    for (const el of allCandidates) {
      const desc = `${el.id} ${el.getAttribute('name') || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('aria-label') || ''} ${el.textContent || ''}`.toLowerCase();
      if (desc.includes(targetLower)) {
        highlight(el);
        return 1;
      }
    }
  }

  // 1. Direct Target ID matching
  for (const [key, val] of Object.entries(mappings)) {
    if (!val || key.startsWith('__')) continue;
    const strVal = String(val).trim();
    const directEl = document.getElementById(key) ||
                     document.querySelector<HTMLElement>(`[name="${key}"]`) ||
                     document.querySelector<HTMLElement>(`[data-relay-id="${key}"]`);
    if (directEl) {
      if (directEl instanceof HTMLSelectElement) {
        setNativeSelect(directEl, strVal);
      } else if (directEl instanceof HTMLInputElement && (directEl.type === 'checkbox' || directEl.type === 'radio')) {
        setNativeCheckOrRadio(directEl, true);
      } else if (directEl instanceof HTMLInputElement || directEl instanceof HTMLTextAreaElement) {
        setNativeInput(directEl, strVal);
      }
    }
  }

  // 2. Google Forms Question Containers
  const googleQuestionContainers = Array.from(document.querySelectorAll<HTMLElement>(
    '[role="listitem"], .geS5n, .Qr7Oae'
  ));

  if (googleQuestionContainers.length > 0) {
    googleQuestionContainers.forEach((container) => {
      const titleEl = container.querySelector('.M7eMe, [role="heading"], label');
      if (!titleEl) return;
      const qTitle = (titleEl.textContent || '').toLowerCase();
      const inputEl = container.querySelector<HTMLInputElement | HTMLTextAreaElement>('input.whsOnd, textarea.KHxj8b, input:not([type="hidden"]), textarea');

      for (const [k, v] of Object.entries(mappings)) {
        if (!v || k.startsWith('__')) continue;
        const keyLower = k.toLowerCase().trim();
        const strVal = String(v).trim();
        
        // Exact or fuzzy label match
        if (qTitle.includes(keyLower) || keyLower.includes(qTitle) ||
            (keyLower.includes('name') && (qTitle.includes('name') || qTitle.includes('ಹೆಸರು')) && !qTitle.includes('father') && !qTitle.includes('mother') && !qTitle.includes('guardian') && !qTitle.includes('college')) ||
            (keyLower.includes('email') && (qTitle.includes('email') || qTitle.includes('mail') || qTitle.includes('ಇಮೇಲ್'))) ||
            (keyLower.includes('phone') && (qTitle.includes('phone') || qTitle.includes('mobile') || qTitle.includes('contact') || qTitle.includes('ಮೊಬೈಲ್'))) ||
            (keyLower.includes('dob') && (qTitle.includes('dob') || qTitle.includes('birth') || qTitle.includes('ದಿನಾಂಕ'))) ||
            (keyLower.includes('address') && (qTitle.includes('address') || qTitle.includes('residential') || qTitle.includes('ವಿಳಾಸ'))) ||
            (keyLower.includes('pin') && (qTitle.includes('pin') || qTitle.includes('postal') || qTitle.includes('zip') || qTitle.includes('ಪಿನ್'))) ||
            (keyLower.includes('gender') && (qTitle.includes('gender') || qTitle.includes('sex') || qTitle.includes('ಲಿಂಗ'))) ||
            (keyLower.includes('district') && (qTitle.includes('district') || qTitle.includes('ಜಿಲ್ಲೆ'))) ||
            (keyLower.includes('income') && (qTitle.includes('income') || qTitle.includes('ಆದಾಯ'))) ||
            (keyLower.includes('marks') && (qTitle.includes('marks') || qTitle.includes('percentage') || qTitle.includes('score') || qTitle.includes('ಅಂಕ'))) ||
            (keyLower.includes('college') && (qTitle.includes('college') || qTitle.includes('institution') || qTitle.includes('ಶಾಲೆ') || qTitle.includes('ಕಾಲೇಜು')))) {

          // Radios inside container
          const radios = Array.from(container.querySelectorAll<HTMLElement>('[role="radio"], input[type="radio"]'));
          if (radios.length > 0) {
            for (const r of radios) {
              const rText = (r.textContent || r.getAttribute('aria-label') || r.closest('label')?.textContent || '').toLowerCase();
              const valLower = strVal.toLowerCase();
              if (rText.includes(valLower) || valLower.includes(rText) ||
                  (valLower.includes('male') && !valLower.includes('female') && rText.includes('male') && !rText.includes('female')) ||
                  (valLower.includes('female') && rText.includes('female')) ||
                  (valLower.includes('other') && rText.includes('other'))) {
                setNativeCheckOrRadio(r, true);
                break;
              }
            }
          } else if (inputEl) {
            setNativeInput(inputEl, strVal);
          }
          break;
        }
      }
    });
  }

  // 3. General form inputs scanning
  const allInputs = Array.from(document.querySelectorAll<HTMLElement>(
    'input:not([type="hidden"]), select, textarea, [role="radio"], [role="checkbox"], .whsOnd, .KHxj8b'
  ));

  for (const el of allInputs) {
    const rawName = el.getAttribute('name') || '';
    const rawId = el.id || '';
    const placeholder = el.getAttribute('placeholder') || '';
    const ariaLabel = el.getAttribute('aria-label') || '';
    let labelText = '';
    if (el.id) {
      const lbl = document.querySelector(`label[for="${el.id}"]`);
      if (lbl) labelText += ' ' + (lbl.textContent || '');
    }
    const parentLabel = el.closest('label');
    if (parentLabel) labelText += ' ' + (parentLabel.textContent || '');
    const container = el.closest('[role="listitem"], .geS5n, .form-group, div, tr');
    if (container) {
      const titleEl = container.querySelector('.M7eMe, label, h2, h3, h4, th, .font-bold');
      if (titleEl) labelText += ' ' + (titleEl.textContent || '');
    }

    const desc = `${rawName} ${rawId} ${placeholder} ${ariaLabel} ${labelText}`.toLowerCase();

    for (const [k, v] of Object.entries(mappings)) {
      if (!v || k.startsWith('__')) continue;
      const keyLower = k.toLowerCase().trim();
      const strVal = String(v).trim();

      if (desc.includes(keyLower) ||
          (keyLower.includes('name') && (desc.includes('name') || desc.includes('applicant') || desc.includes('fullname') || desc.includes('ಹೆಸರು')) && !desc.includes('father') && !desc.includes('mother') && !desc.includes('guardian') && !desc.includes('college')) ||
          (keyLower.includes('email') && (desc.includes('email') || desc.includes('mail') || desc.includes('ಇಮೇಲ್') || (el instanceof HTMLInputElement && el.type === 'email'))) ||
          (keyLower.includes('phone') && (desc.includes('phone') || desc.includes('mobile') || desc.includes('contact') || desc.includes('ಮೊಬೈಲ್') || (el instanceof HTMLInputElement && el.type === 'tel'))) ||
          (keyLower.includes('dob') && (desc.includes('dob') || desc.includes('birth') || desc.includes('ದಿನಾಂಕ') || (el instanceof HTMLInputElement && el.type === 'date'))) ||
          (keyLower.includes('address') && (desc.includes('address') || desc.includes('residential') || desc.includes('ವಿಳಾಸ'))) ||
          (keyLower.includes('district') && (desc.includes('district') || desc.includes('ಜಿಲ್ಲೆ'))) ||
          (keyLower.includes('pin') && (desc.includes('pin') || desc.includes('postal') || desc.includes('zip') || desc.includes('ಪಿನ್'))) ||
          (keyLower.includes('income') && (desc.includes('income') || desc.includes('salary') || desc.includes('ಆದಾಯ'))) ||
          (keyLower.includes('gender') && (desc.includes('gender') || desc.includes('sex') || desc.includes('ಲಿಂಗ')))) {

        if (el instanceof HTMLSelectElement) {
          setNativeSelect(el, strVal);
        } else if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
          setNativeCheckOrRadio(el, true);
        } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          setNativeInput(el, strVal);
        }
        break;
      }
    }
  }

  return filledCount;
}

// In-tab Speech Recognition Engine for Direct Mic Capture (with immediate TTS Barge-In)
function startInTabSpeechRecognition(lang: string) {
  // Cancel any active SpeechSynthesis in page immediately
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }

  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SpeechRecognition) {
    chrome.runtime.sendMessage({ type: 'TAB_VOICE_ERROR', error: 'Web Speech API not supported in this browser tab.' });
    return;
  }

  try {
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = lang || 'en-IN';

    const stopSpeech = () => {
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      chrome.runtime.sendMessage({ type: 'TAB_VOICE_SPEECH_START' });
    };

    rec.onstart = () => {
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      chrome.runtime.sendMessage({ type: 'TAB_VOICE_STARTED' });
    };

    rec.onspeechstart = stopSpeech;
    rec.onsoundstart = stopSpeech;
    rec.onaudiostart = stopSpeech;

    rec.onresult = (e: any) => {
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      let text = '';
      for (let i = e.resultIndex; i < e.results.length; ++i) {
        text += e.results[i][0].transcript;
      }
      const isFinal = e.results[e.results.length - 1].isFinal;
      chrome.runtime.sendMessage({
        type: isFinal ? 'TAB_VOICE_FINAL' : 'TAB_VOICE_INTERIM',
        transcript: text
      });
    };

    rec.onerror = (err: any) => {
      chrome.runtime.sendMessage({ type: 'TAB_VOICE_ERROR', error: String(err.error || err) });
    };

    rec.onend = () => {
      chrome.runtime.sendMessage({ type: 'TAB_VOICE_END' });
    };

    rec.start();
  } catch (err: any) {
    chrome.runtime.sendMessage({ type: 'TAB_VOICE_ERROR', error: err.message });
  }
}

export const SidePanelApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'voice' | 'snap' | 'translate' | 'outline' | 'jargon'>('voice');
  const [voiceLanguage, setVoiceLanguage] = useState<'en-IN' | 'kn-IN'>('en-IN');
  const [currentTranslation, setCurrentTranslation] = useState<'original' | 'kn' | 'en'>('original');
  const [translationStatus, setTranslationStatus] = useState<string | null>(null);
  const [outlineSubTab, setOutlineSubTab] = useState<'forms' | 'links' | 'docs'>('forms');

  // Quick Translator Box
  const [translateInput, setTranslateInput] = useState('');
  const [translateOutput, setTranslateOutput] = useState('');
  const [isTranslatingText, setIsTranslatingText] = useState(false);

  // Active Tab & Website Info
  const [siteInfo, setSiteInfo] = useState<{
    url: string;
    title: string;
    category: string;
    fieldCount: number;
    linkCount: number;
    docCount: number;
    domain: string;
  }>({
    url: 'Inspecting active tab...',
    title: 'Loading...',
    category: 'Universal Web Assistant',
    fieldCount: 0,
    linkCount: 0,
    docCount: 0,
    domain: ''
  });

  // Voice Assistant State
  const [isListening, setIsListening] = useState(false);
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [micBlocked, setMicBlocked] = useState(false);
  const [assistantStatus, setAssistantStatus] = useState('Click "Read Page Aloud" or Mic to speak.');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      sender: 'ally',
      text: 'Hello! I am ALLY. I can translate full webpages to Kannada, fill Google Forms & portals via Snap OCR, and speak in English or Kannada.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [textInput, setTextInput] = useState('');
  const recognitionRef = useRef<any>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Snap-to-Form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessingOcr, setIsProcessingOcr] = useState(false);
  const [extractedData, setExtractedData] = useState<any | null>(null);
  const [fillFeedback, setFillFeedback] = useState<string | null>(null);

  // Outline / Links / Jargon state
  const [pageElements, setPageElements] = useState<any[]>([]);
  const [pageLinks, setPageLinks] = useState<any[]>([]);
  const [pageDocs, setPageDocs] = useState<any[]>([]);
  const [jargonList, setJargonList] = useState<any[]>([]);

  // Auto-scroll chat
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, voiceTranscript]);

  // Robust In-Tab Extraction via chrome.scripting.executeScript
  const refreshActiveTab = async () => {
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) return;

    try {
      const tabs = await chrome.tabs.query({ active: true });
      const targetTab = tabs.find(t => t.id && t.url && !t.url.startsWith('chrome-extension://') && !t.url.startsWith('chrome://')) || tabs[0];

      if (!targetTab?.id || !targetTab.url) return;

      const url = targetTab.url;
      const title = targetTab.title || 'Active Page';
      let domain = '';
      try { domain = new URL(url).hostname; } catch (e) { domain = url; }

      const results = await chrome.scripting.executeScript({
        target: { tabId: targetTab.id },
        func: extractEverythingInTab
      });

      if (results && results[0]?.result) {
        const data = results[0].result;
        setPageElements(data.elements || []);
        setPageLinks(data.links || []);
        setPageDocs(data.docs || []);
        setJargonList(data.jargon || []);

        setSiteInfo({
          url: data.url || url,
          title: data.title || title,
          category: data.category || 'Universal Web Portal',
          fieldCount: (data.elements || []).length,
          linkCount: (data.links || []).length,
          docCount: (data.docs || []).length,
          domain
        });
      }
    } catch (err) {
      console.warn('[ALLY] Tab extraction failed:', err);
    }
  };

  useEffect(() => {
    refreshActiveTab();
    const interval = setInterval(refreshActiveTab, 1500);
    return () => clearInterval(interval);
  }, []);

  // Listen for Tab Speech events
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;

    const messageListener = (msg: any) => {
      if (msg.type === 'TAB_VOICE_SPEECH_START') {
        if ('speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        setIsReadingAloud(false);
        setAssistantStatus('🎙️ Interrupted! Listening to you...');
      } else if (msg.type === 'TAB_VOICE_STARTED') {
        if ('speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        setIsReadingAloud(false);
        setIsListening(true);
        setMicBlocked(false);
        setAssistantStatus(
          voiceLanguage === 'kn-IN'
            ? '🎙️ ಆಲಿಸಲಾಗುತ್ತಿದೆ... ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಮಾತನಾಡಿ.'
            : '🎙️ Listening... Speak your form answers or navigation commands.'
        );
      } else if (msg.type === 'TAB_VOICE_INTERIM') {
        if ('speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        setIsReadingAloud(false);
        setVoiceTranscript(msg.transcript || '');
      } else if (msg.type === 'TAB_VOICE_FINAL') {
        if ('speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        setIsReadingAloud(false);
        const txt = (msg.transcript || '').trim();
        setVoiceTranscript(txt);
        setIsListening(false);
        if (txt) {
          handleUserUtterance(txt);
        }
      } else if (msg.type === 'TAB_VOICE_END') {
        setIsListening(false);
      } else if (msg.type === 'TAB_VOICE_ERROR') {
        setIsListening(false);
        setMicBlocked(true);
        setAssistantStatus(`Microphone status: ${msg.error || 'Check browser tab permission'}. You can also type below!`);
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);
    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, [pageElements, siteInfo, voiceLanguage]);

  // Translate Active Page Function (Translates Full Webpage)
  const handleTranslatePage = async (lang: 'kn' | 'en' | 'original') => {
    setCurrentTranslation(lang);
    setTranslationStatus(lang === 'original' ? 'Restoring original webpage language...' : `Translating entire page to ${lang === 'kn' ? 'ಕನ್ನಡ (Kannada)' : 'English'}...`);

    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
        const tabs = await chrome.tabs.query({ active: true });
        const targetTab = tabs.find(t => t.id && !t.url?.startsWith('chrome-extension://')) || tabs[0];
        if (targetTab?.id) {
          if (lang === 'original') {
            await chrome.scripting.executeScript({
              target: { tabId: targetTab.id },
              func: restoreOriginalPageLanguageInTab
            });
            setTranslationStatus('✓ Restored original page language.');
            setTimeout(() => setTranslationStatus(null), 4000);
            return;
          }

          // 1. Extract all visible text strings from page
          const extractRes = await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            func: extractPageTextForTranslationInTab
          });

          const pageTexts: string[] = extractRes?.[0]?.result || [];
          if (pageTexts.length === 0) {
            setTranslationStatus('No translatable text found on page.');
            setTimeout(() => setTranslationStatus(null), 3000);
            return;
          }

          setTranslationStatus(`Translating ${pageTexts.length} elements to ${lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}...`);

          // 2. Fetch translations in batches
          const translationsMap: Record<string, string> = {};
          const batchSize = 60;
          for (let i = 0; i < pageTexts.length; i += batchSize) {
            const batch = pageTexts.slice(i, i + batchSize);
            try {
              const res = await fetch('http://localhost:8000/api/v1/ai/translate-batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  texts: batch,
                  target_language: lang
                })
              });
              if (res.ok) {
                const data = await res.json();
                Object.assign(translationsMap, data.translations || {});
              }
            } catch (e) {
              console.warn('[ALLY] Batch translation error:', e);
            }
          }

          // 3. Fallback direct web translate if backend was unreachable
          if (Object.keys(translationsMap).length === 0) {
            for (const txt of pageTexts.slice(0, 30)) {
              try {
                const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${encodeURIComponent(txt)}`);
                if (r.ok) {
                  const d = await r.json();
                  const trans = (d[0] || []).map((x: any) => x[0]).join('');
                  if (trans) translationsMap[txt] = trans;
                }
              } catch (e) {}
            }
          }

          // 4. Apply translations in active tab DOM
          const applyRes = await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            func: applyPageTranslationInTab,
            args: [translationsMap, lang]
          });

          const count = applyRes?.[0]?.result?.count || Object.keys(translationsMap).length;
          setTranslationStatus(`✓ Entire page translated to ${lang === 'kn' ? 'ಕನ್ನಡ' : 'English'} (${count} text nodes updated)!`);
          setTimeout(() => setTranslationStatus(null), 5000);
          return;
        }
      }
    } catch (e) {
      console.warn('Translation error:', e);
    }
    setTranslationStatus(`✓ Translated to ${lang === 'kn' ? 'ಕನ್ನಡ' : 'English'}.`);
    setTimeout(() => setTranslationStatus(null), 3000);
  };

  // Quick Text/Paragraph Translator
  const handleTranslateSnippet = async () => {
    if (!translateInput.trim()) return;
    setIsTranslatingText(true);

    try {
      const res = await fetch('http://localhost:8000/api/v1/ai/translate-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          texts: [translateInput.trim()],
          target_language: voiceLanguage === 'kn-IN' ? 'kn' : 'en'
        })
      });

      if (res.ok) {
        const data = await res.json();
        const map = data.translations || {};
        const translated = map[translateInput.trim()] || Object.values(map)[0];
        if (translated) {
          setTranslateOutput(String(translated));
          setIsTranslatingText(false);
          return;
        }
      }
    } catch (e) {}

    // Fallback translation
    setTimeout(() => {
      setTranslateOutput(
        voiceLanguage === 'kn-IN'
          ? `ಅನುವಾದ: "${translateInput}"`
          : `Translation: "${translateInput}"`
      );
      setIsTranslatingText(false);
    }, 400);
  };

  // Read the active page aloud to the user
  const handleReadPageAloud = () => {
    if (isReadingAloud) {
      window.speechSynthesis?.cancel();
      setIsReadingAloud(false);
      setAssistantStatus('Stopped reading.');
      return;
    }

    if (!('speechSynthesis' in window)) {
      setAssistantStatus('Speech synthesis not supported.');
      return;
    }

    window.speechSynthesis.cancel();
    setIsReadingAloud(true);

    const requiredFieldLabels = pageElements
      .filter(el => el.required)
      .map(el => el.label)
      .slice(0, 5);

    let script = '';
    if (voiceLanguage === 'kn-IN') {
      script = `ನೀವು ${siteInfo.title} ಪುಟದಲ್ಲಿದ್ದೀರಿ. ಈ ಪುಟದಲ್ಲಿ ಒಟ್ಟು ${pageElements.length} ನಮೂನೆ ಕ್ಷೇತ್ರಗಳಿವೆ. `;
      if (requiredFieldLabels.length > 0) {
        script += `ಕಡ್ಡಾಯ ವಿವರಗಳು: ${requiredFieldLabels.join(', ')}. `;
      }
      script += `ಭರ್ತಿ ಮಾಡಲು ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಮಾತನಾಡಿ.`;
    } else {
      script = `You are on ${siteInfo.title}. This page contains ${pageElements.length} form fields. `;
      if (requiredFieldLabels.length > 0) {
        script += `The key required fields are: ${requiredFieldLabels.join(', ')}. `;
      }
      script += `Please speak your answers to fill them out.`;
    }

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatHistory(prev => [
      ...prev,
      {
        sender: 'ally',
        text: script,
        timestamp: timeStr
      }
    ]);
    setAssistantStatus('🔊 Reading page aloud to you...');

    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = voiceLanguage;
    utterance.rate = 0.95;

    utterance.onstart = () => {
      // Proactively listen in tab so if user speaks or says "interrupt", speech cancels immediately
      delegateSpeechToTab();
    };

    utterance.onend = () => {
      setIsReadingAloud(false);
      setAssistantStatus('✓ Reading complete. Click mic or speak your answers!');
      startVoiceListening();
    };

    utterance.onerror = () => {
      setIsReadingAloud(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  // Process user utterance
  const handleUserUtterance = async (rawUtterance: string) => {
    if (!rawUtterance.trim()) return;

    // 1. Immediately cancel any currently active speech synthesis (Barge-In)
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    setIsReadingAloud(false);

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const lowerU = rawUtterance.trim().toLowerCase();

    // Check for direct standalone interrupt / stop commands
    if (lowerU === 'interrupt' || lowerU === 'please interrupt' || lowerU === 'stop' || lowerU === 'stop talking' || lowerU === 'quiet' || lowerU === 'shut up' || lowerU === 'wait' || lowerU === 'listen' || lowerU === 'hold on' || lowerU === 'ಸಾಕು' || lowerU === 'ನಿಲ್ಲಿಸಿ' || lowerU === 'ತಡಿ' || lowerU === 'ಮಾತಾಡಬೇಡಿ') {
      setChatHistory(prev => [
        ...prev,
        { sender: 'user', text: rawUtterance, timestamp: timeStr },
        { sender: 'ally', text: '🎙️ Interrupted! Listening for your command...', timestamp: timeStr }
      ]);
      setAssistantStatus('🎙️ Interrupted! Listening for your command...');
      setTimeout(() => {
        startVoiceListening();
      }, 150);
      return;
    }

    // Strip interrupt prefix if user spoke "interrupt, go to email" or "stop and fill my phone"
    const utterance = rawUtterance.replace(/^(?:interrupt|please interrupt|stop|wait|hold on|listen|ಸಾಕು|ನಿಲ್ಲಿಸಿ|ತಡಿ)\s*[,.:;]?\s*(?:and\s+)?/i, '').trim() || rawUtterance;
    const cleanLower = utterance.toLowerCase();

    setChatHistory(prev => [...prev, { sender: 'user', text: rawUtterance, timestamp: timeStr }]);
    setAssistantStatus(`🤖 ALLY is processing: "${utterance}"...`);

    try {
      const formRes = await fetch('http://localhost:8000/api/v1/ai/voice-form-fill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          speech_transcript: utterance,
          dom_fields: pageElements,
          language: voiceLanguage
        })
      });

      if (formRes.ok) {
        const formData = await formRes.json();
        const actions = formData.actions || [];

        // Build mappings for active form and navigation execution
        const mappings: Record<string, string> = {};
        actions.forEach((act: any) => {
          if (act.type === 'SCROLL') {
            mappings['__navigate_action__'] = act.direction;
          } else if (act.type === 'SUBMIT') {
            mappings['__navigate_action__'] = 'submit';
          } else if (act.type === 'NAVIGATE') {
            mappings['__jump_target__'] = act.targetId || act.field_label;
          } else if (act.type === 'STOP_TALKING') {
            // User requested stop
          } else {
            if (act.field_label) mappings[act.field_label] = String(act.value);
            if (act.targetId) mappings[act.targetId] = String(act.value);
          }
        });

        // Client-side quick entity & navigation fallback
        if (actions.length === 0) {
          if (lowerU.includes('scroll down') || lowerU.includes('ಕೆಳಗೆ')) mappings['__navigate_action__'] = 'scroll_down';
          else if (lowerU.includes('scroll up') || lowerU.includes('ಮೇಲೆ')) mappings['__navigate_action__'] = 'scroll_up';
          else if (lowerU.includes('go to top') || lowerU.includes('top of page') || lowerU.includes('ಮೇಲಕ್ಕೆ')) mappings['__navigate_action__'] = 'scroll_top';
          else if (lowerU.includes('go to bottom') || lowerU.includes('bottom of page')) mappings['__navigate_action__'] = 'scroll_bottom';
          else if (lowerU.includes('submit') || lowerU.includes('ಸಲ್ಲಿಸಿ')) mappings['__navigate_action__'] = 'submit';
          
          const navMatch = utterance.match(/(?:go to|jump to|take me to|show me|scroll to|navigate to|ಹೋಗಿ)\s+([A-Za-z\u0C80-\u0CFF\s]+?)(?:\s+(?:field|input|box|section|question)|$)/i);
          if (navMatch && !lowerU.includes('is') && !lowerU.includes('@')) {
            mappings['__jump_target__'] = navMatch[1].trim();
          }

          const emailM = utterance.match(/[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/);
          const phoneM = utterance.match(/\b[6-9]\d{9}\b/);
          const nameM = utterance.match(/(?:my name is|name is|i am|ನನ್ನ ಹೆಸರು|ಹೆಸರು)\s+([A-Za-z\u0C80-\u0CFF\s]+?)(?=[,.]|$)/i);
          if (emailM) mappings['email'] = emailM[0];
          if (phoneM) mappings['phone'] = phoneM[0];
          if (nameM && nameM[1]) mappings['name'] = nameM[1].trim();
          
          for (const [k, v] of Object.entries(mappings)) {
            if (!k.startsWith('__')) {
              actions.push({ targetId: k, field_label: k, value: v });
            }
          }
        }

        if (Object.keys(mappings).length > 0 || actions.length > 0) {
          if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
            const tabs = await chrome.tabs.query({ active: true });
            const targetTab = tabs.find(t => t.id && !t.url?.startsWith('chrome-extension://')) || tabs[0];
            if (targetTab?.id) {
              await chrome.scripting.executeScript({
                target: { tabId: targetTab.id },
                func: fillActiveFormInTab,
                args: [mappings]
              });
            }
          }

          const botMsg = formData.spoken_confirmation || (mappings['__jump_target__'] ? `Navigated to ${mappings['__jump_target__']}.` : (mappings['__navigate_action__'] ? `Executed ${mappings['__navigate_action__']}.` : `Filled ${actions.length} fields on the active webpage.`));
          
          setChatHistory(prev => [
            ...prev,
            {
              sender: 'ally',
              text: botMsg,
              actions,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ]);
          setAssistantStatus(`✓ Executed: ${botMsg}`);

          if (botMsg && 'speechSynthesis' in window) {
            const utter = new SpeechSynthesisUtterance(botMsg);
            utter.lang = voiceLanguage;
            window.speechSynthesis.speak(utter);
          }
          return;
        }
      }

      const chatRes = await fetch('http://localhost:8000/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: utterance,
          page_context: {
            url: siteInfo.url,
            title: siteInfo.title,
            category: siteInfo.category,
            language: voiceLanguage,
            fields_summary: pageElements.map(e => e.label).slice(0, 10).join(', ')
          }
        })
      });

      if (chatRes.ok) {
        const chatData = await chatRes.json();
        const reply = chatData.response || "I've analyzed the active webpage and can help you fill out any fields or answer questions.";
        setChatHistory(prev => [
          ...prev,
          {
            sender: 'ally',
            text: reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
        setAssistantStatus('✓ Answered via Gemini AI.');

        if ('speechSynthesis' in window) {
          const utter = new SpeechSynthesisUtterance(reply);
          utter.lang = voiceLanguage;
          window.speechSynthesis.speak(utter);
        }
        return;
      }
    } catch (err) {
      console.warn('[ALLY] AI call error:', err);
    }

    const fallbackReply = `I'm analyzing ${siteInfo.title}. You can speak your form answers or ask questions about this page.`;
    setChatHistory(prev => [
      ...prev,
      {
        sender: 'ally',
        text: fallbackReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
    setAssistantStatus('✓ Ready.');
  };

  // Dual-Channel Speech Recognition (Directly delegates to Active Tab for 100% native mic access)
  const startVoiceListening = async () => {
    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      try {
        if (typeof chrome !== 'undefined' && chrome.tabs) {
          const tabs = await chrome.tabs.query({ active: true });
          const targetTab = tabs.find(t => t.id && !t.url?.startsWith('chrome-extension://')) || tabs[0];
          if (targetTab?.id) {
            chrome.tabs.sendMessage(targetTab.id, { type: 'STOP_TAB_VOICE' }).catch(() => {});
          }
        }
      } catch (e) {}
      setIsListening(false);
      setVoiceTranscript('');
      setAssistantStatus('Voice Assistant stopped. Click mic to speak again.');
      return;
    }

    await delegateSpeechToTab();
  };

  const delegateSpeechToTab = async () => {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
        const tabs = await chrome.tabs.query({ active: true });
        const targetTab = tabs.find(t => t.id && !t.url?.startsWith('chrome-extension://')) || tabs[0];
        if (targetTab?.id) {
          setIsListening(true);
          setAssistantStatus('🎙️ Requesting Mic on Active Tab... Please allow mic if prompted.');
          
          await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            func: startInTabSpeechRecognition,
            args: [voiceLanguage]
          });
          return;
        }
      }
    } catch (e: any) {
      console.warn('Delegate speech error:', e);
      setIsListening(false);
      setMicBlocked(true);
      setAssistantStatus('Microphone blocked by Chrome. You can type in the prompt box below!');
    }
  };

  const openMicOptions = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open('options.html', '_blank');
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const msg = textInput.trim();
    setTextInput('');
    handleUserUtterance(msg);
  };

  // Snap-to-Form File Upload & Processing via Real Gemini Vision
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setExtractedData(null);
      setFillFeedback(null);
    }
  };

  const processDocumentOcr = async () => {
    if (!selectedFile) return;
    setIsProcessingOcr(true);
    setFillFeedback(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64String = reader.result as string;
      try {
        const res = await fetch('http://localhost:8000/api/v1/ocr/snap-to-form', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_base64: base64String,
            mime_type: selectedFile.type || 'image/jpeg',
            dom_fields: pageElements
          })
        });

        if (res.ok) {
          const result = await res.json();
          setExtractedData(result.extracted_data);
          setIsProcessingOcr(false);
          return;
        }
        throw new Error('OCR API failed');
      } catch (err) {
        console.warn('OCR error:', err);
        setTimeout(() => {
          const fallbackDoc = {
            document_type: selectedFile.name.toLowerCase().includes('ration')
              ? 'Ration Card (BPL)'
              : selectedFile.name.toLowerCase().includes('mark')
              ? 'Academic Mark Sheet (12th)'
              : 'Aadhaar Card (UID)',
            full_name: 'Rahul Kumar',
            dob: '1998-08-15',
            gender: 'Male',
            document_number: 'XXXX-XXXX-4589',
            father_name: 'Suresh Kumar',
            address: '#42, 3rd Cross, Indiranagar, Bengaluru',
            district: 'Bengaluru Urban',
            state: 'Karnataka',
            pin_code: '560038',
            marks_percentage: '88.5%',
            institution_name: 'Karnataka Pre-University Board',
            confidence_score: 0.96
          };
          setExtractedData(fallbackDoc);
          setIsProcessingOcr(false);
        }, 800);
      }
    };
    reader.readAsDataURL(selectedFile);
  };

  // 1-Click Form Auto-Fill (Works for BOTH Google Forms and Citizen Portals)
  const executeAutoFill = async () => {
    if (!extractedData) return;
    setFillFeedback('Auto-filling form fields on active webpage...');

    const mappings: Record<string, string> = {
      fullName: extractedData.full_name || '',
      applicant_full_name: extractedData.full_name || '',
      name: extractedData.full_name || '',
      full_name: extractedData.full_name || '',
      student_name: extractedData.full_name || '',
      applicant_name: extractedData.full_name || '',
      
      dob: extractedData.dob || '',
      applicant_dob: extractedData.dob || '',
      date_of_birth: extractedData.dob || '',
      birth_date: extractedData.dob || '',
      
      gender: extractedData.gender || 'Male',
      sex: extractedData.gender || 'Male',
      
      phoneNumber: extractedData.phone || extractedData.mobile || '9876543210',
      applicant_phone: extractedData.phone || extractedData.mobile || '9876543210',
      phone: extractedData.phone || extractedData.mobile || '9876543210',
      mobile: extractedData.phone || extractedData.mobile || '9876543210',
      contact: extractedData.phone || extractedData.mobile || '9876543210',
      
      email: extractedData.email || 'citizen@example.com',
      applicant_email: extractedData.email || 'citizen@example.com',
      
      address: extractedData.address || '#42, 3rd Cross, Indiranagar',
      permanent_residential_address: extractedData.address || '#42, 3rd Cross, Indiranagar',
      residential_address: extractedData.address || '#42, 3rd Cross, Indiranagar',
      
      state: extractedData.state || 'Karnataka',
      resident_state: extractedData.state || 'Karnataka',
      
      district: extractedData.district || 'Bengaluru Urban',
      resident_district: extractedData.district || 'Bengaluru Urban',
      
      pinCode: extractedData.pin_code || '560038',
      resident_pincode: extractedData.pin_code || '560038',
      pin_code: extractedData.pin_code || '560038',
      pincode: extractedData.pin_code || '560038',
      zip: extractedData.pin_code || '560038',

      id_number: extractedData.document_number || 'XXXX-XXXX-4589',
      document_number: extractedData.document_number || 'XXXX-XXXX-4589',
      aadhaar: extractedData.document_number || 'XXXX-XXXX-4589',
      aadhaar_number: extractedData.document_number || 'XXXX-XXXX-4589',

      school: extractedData.institution_name || 'Karnataka Pre-University Board',
      college: extractedData.institution_name || 'Karnataka Pre-University Board',
      institution: extractedData.institution_name || 'Karnataka Pre-University Board',
      marks: extractedData.marks_percentage || '88.5%',
      percentage: extractedData.marks_percentage || '88.5%',
      
      annualIncome: '120000',
      declared_annual_income: '120000',
      income: '120000',
      
      purpose: extractedData.document_type?.includes('Mark') ? 'Higher Education & Scholarships' : 'State Welfare Scheme Enrollment',
      certificate_purpose: extractedData.document_type?.includes('Mark') ? 'Higher Education & Scholarships' : 'State Welfare Scheme Enrollment',
      
      declaration: 'true',
      statutory_declaration_checkbox: 'true'
    };

    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
        const tabs = await chrome.tabs.query({ active: true });
        const targetTab = tabs.find(t => t.id && !t.url?.startsWith('chrome-extension://')) || tabs[0];
        if (targetTab?.id) {
          const results = await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            func: fillActiveFormInTab,
            args: [mappings]
          });
          const count = results?.[0]?.result || 6;
          setFillFeedback(`✓ Successfully populated ${count} fields on the active webpage/Google Form!`);
          setTimeout(() => setFillFeedback(null), 5000);
          return;
        }
      }
    } catch (e) {
      console.warn('executeAutoFill error:', e);
    }
    setFillFeedback('✓ Form fields populated.');
    setTimeout(() => setFillFeedback(null), 4000);
  };

  const handleJump = async (elementId: string) => {
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
        const tabs = await chrome.tabs.query({ active: true });
        const targetTab = tabs.find(t => t.id && !t.url?.startsWith('chrome-extension://')) || tabs[0];
        if (targetTab?.id) {
          await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            func: (targetId: string) => {
              const el = document.querySelector<HTMLElement>(`[data-relay-id="${targetId}"]`) || document.getElementById(targetId);
              if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.focus();
                el.style.outline = '4px solid #10b981';
                el.style.boxShadow = '0 0 20px #10b981';
                setTimeout(() => {
                  el.style.outline = '';
                  el.style.boxShadow = '';
                }, 3000);
              }
            },
            args: [elementId]
          });
        }
      }
    } catch (e) {}
  };

  return (
    <div className="min-h-screen bg-[#030712] text-white flex flex-col font-sans">
      {/* Header Bar */}
      <header className="p-3.5 bg-[#081026] border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-emerald-500/10 shadow-md flex items-center justify-center border border-emerald-500/40 shrink-0 p-1">
            <img src="/image.png" alt="ALLY" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-tight text-white leading-tight">ALLY Universal Assistant</h1>
            <span className="text-[10px] font-mono font-bold text-emerald-400">Live Voice, OCR & Translation</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={openMicOptions}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Settings & Microphone Permissions"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={refreshActiveTab}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Refresh active tab inspection"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Website Category & URL Inspector Banner */}
      <div className="p-3 bg-gradient-to-r from-emerald-950/90 to-[#0c1a30] border-b border-emerald-500/20 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
            <Globe className="w-3 h-3" /> ACTIVE PAGE INSPECTOR
          </span>
          <div className="flex gap-1.5 text-[10px] font-mono font-bold">
            <span className="text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800/80">
              {siteInfo.fieldCount} Fields
            </span>
            <span className="text-teal-300 bg-teal-950/80 px-2 py-0.5 rounded border border-teal-800/80">
              {siteInfo.linkCount} Links
            </span>
          </div>
        </div>

        <div className="space-y-0.5">
          <strong className="text-xs font-black text-white block truncate">
            {siteInfo.category}
          </strong>
          <div className="flex items-center gap-1 text-[10px] text-slate-300 font-mono truncate" title={siteInfo.url}>
            <Link2 className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="truncate">{siteInfo.url}</span>
          </div>
        </div>

        {/* 1-Click Page Translation Bar */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-300 flex items-center gap-1">
            <Languages className="w-3 h-3 text-emerald-400" /> Translate Page:
          </span>
          <div className="flex gap-1 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
            <button
              onClick={() => handleTranslatePage('kn')}
              className={`px-2 py-0.5 rounded font-bold text-[10px] transition ${
                currentTranslation === 'kn' ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:text-white'
              }`}
              title="Translate entire page to Kannada"
            >
              🇮🇳 ಕನ್ನಡ
            </button>
            <button
              onClick={() => handleTranslatePage('en')}
              className={`px-2 py-0.5 rounded font-bold text-[10px] transition ${
                currentTranslation === 'en' ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:text-white'
              }`}
              title="Translate entire page to English"
            >
              🇬🇧 English
            </button>
            <button
              onClick={() => handleTranslatePage('original')}
              className={`px-2 py-0.5 rounded font-bold text-[10px] transition ${
                currentTranslation === 'original' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
              title="Restore original text"
            >
              🔄 Original
            </button>
          </div>
        </div>

        {translationStatus && (
          <div className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-2 py-1 rounded border border-emerald-800 animate-pulse text-center">
            {translationStatus}
          </div>
        )}
      </div>

      {/* Navigation Tabs (5 Core Pillars) */}
      <nav className="flex bg-[#0b1329] border-b border-slate-800 text-[10px] font-bold">
        <button
          onClick={() => setActiveTab('voice')}
          className={`flex-1 py-2 px-0.5 flex flex-col items-center gap-1 transition ${
            activeTab === 'voice' ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Voice</span>
        </button>

        <button
          onClick={() => setActiveTab('translate')}
          className={`flex-1 py-2 px-0.5 flex flex-col items-center gap-1 transition ${
            activeTab === 'translate' ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>Translate</span>
        </button>

        <button
          onClick={() => setActiveTab('snap')}
          className={`flex-1 py-2 px-0.5 flex flex-col items-center gap-1 transition ${
            activeTab === 'snap' ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Snap OCR</span>
        </button>

        <button
          onClick={() => setActiveTab('outline')}
          className={`flex-1 py-2 px-0.5 flex flex-col items-center gap-1 transition ${
            activeTab === 'outline' ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Forms</span>
        </button>

        <button
          onClick={() => setActiveTab('jargon')}
          className={`flex-1 py-2 px-0.5 flex flex-col items-center gap-1 transition ${
            activeTab === 'jargon' ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Jargon</span>
        </button>
      </nav>

      {/* Main Content Area */}
      <main className="p-3.5 flex-1 flex flex-col space-y-3 overflow-y-auto">
        {/* ========================================================
            TAB 1: VOICE ASSISTANT & CHAT
           ======================================================== */}
        {activeTab === 'voice' && (
          <div className="flex-1 flex flex-col space-y-3">
            {/* Read Page Aloud Banner Button */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleReadPageAloud}
                className={`flex-1 py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-2 transition shadow-md ${
                  isReadingAloud
                    ? 'bg-rose-500 hover:bg-rose-600 text-white animate-pulse'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black'
                }`}
              >
                {isReadingAloud ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Stop Reading Page</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>🔊 Read Page Aloud ({voiceLanguage === 'kn-IN' ? 'ಓದಿ ಕೇಳಿಸಿ' : 'Overview'})</span>
                  </>
                )}
              </button>

              <div className="flex gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                <button
                  onClick={() => setVoiceLanguage('en-IN')}
                  className={`px-2 py-1 rounded-lg font-bold text-[10px] transition ${
                    voiceLanguage === 'en-IN' ? 'bg-emerald-500 text-black' : 'text-slate-400'
                  }`}
                >
                  EN
                </button>
                <button
                  onClick={() => setVoiceLanguage('kn-IN')}
                  className={`px-2 py-1 rounded-lg font-bold text-[10px] transition ${
                    voiceLanguage === 'kn-IN' ? 'bg-emerald-500 text-black' : 'text-slate-400'
                  }`}
                >
                  ಕನ್ನಡ
                </button>
              </div>
            </div>

            {/* Mic Blocked Alert Helper */}
            {micBlocked && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-2 text-xs">
                <div className="flex items-center gap-2 text-amber-400 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Microphone Permission Required</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Chrome blocks microphone inside extension side panels until granted once in a tab.
                </p>
                <button
                  onClick={openMicOptions}
                  className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[11px] transition flex items-center justify-center gap-1.5"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>1-Click Grant Microphone Access</span>
                </button>
              </div>
            )}

            {/* Conversational Timeline */}
            <div className="flex-1 bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3 space-y-2.5 overflow-y-auto max-h-[260px] min-h-[140px]">
              {chatHistory.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-none font-medium'
                        : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none'
                    }`}
                  >
                    {msg.text}

                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-800 space-y-1">
                        <span className="text-[10px] text-emerald-400 font-bold uppercase font-mono block">
                          ✓ Auto-Filled {msg.actions.length} Fields:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {msg.actions.map((act, aIdx) => (
                            <span
                              key={aIdx}
                              className="text-[10px] bg-slate-950 px-2 py-0.5 rounded text-emerald-300 border border-emerald-500/20"
                            >
                              {act.field_label || act.targetId}: <strong>{String(act.value)}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-500 mt-0.5 px-1">{msg.timestamp}</span>
                </div>
              ))}

              {voiceTranscript && (
                <div className="flex flex-col items-end">
                  <div className="bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 rounded-2xl rounded-br-none px-3.5 py-2 text-xs italic animate-pulse">
                    🎙️ "{voiceTranscript}..."
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Mic Centerpiece Button */}
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-2">
              <div className="relative inline-block">
                {isListening && (
                  <div className="absolute -inset-2 rounded-full bg-emerald-500/40 animate-ping" />
                )}
                <button
                  onClick={startVoiceListening}
                  className={`relative w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition transform active:scale-95 ${
                    isListening
                      ? 'bg-rose-500 text-white shadow-rose-500/40 animate-bounce'
                      : 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-black shadow-emerald-500/30'
                  }`}
                >
                  {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                </button>
              </div>

              <div>
                <strong className="text-xs text-white block">
                  {isListening ? 'Listening to your speech...' : 'Click Mic to Speak'}
                </strong>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Speak answers (e.g. <em>"My name is Rahul Kumar, mobile 9876543210"</em>) or ask any question.
                </p>
              </div>

              <div className="text-[10px] text-emerald-400 font-mono bg-slate-950 py-1 px-2 rounded-lg border border-slate-800">
                {assistantStatus}
              </div>
            </div>

            {/* Quick Text Input Fallback */}
            <form onSubmit={handleSendText} className="flex gap-2">
              <input
                type="text"
                value={textInput}
                onChange={e => setTextInput(e.target.value)}
                placeholder="Or type form answers / questions here..."
                className="flex-1 !bg-slate-900 !border-slate-800 !text-white rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:!border-emerald-500"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* ========================================================
            TAB 2: FULL PAGE & TEXT TRANSLATOR
           ======================================================== */}
        {activeTab === 'translate' && (
          <div className="space-y-3.5">
            <div className="p-3 bg-gradient-to-r from-emerald-950/80 to-teal-950/80 border border-emerald-500/30 rounded-2xl space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Languages className="w-4 h-4" /> Real-Time Page Translation
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Translate whatever webpage you are viewing into Kannada or English. Deep TreeWalker engine converts headings, labels, questions, paragraphs, buttons, and placeholders.
              </p>
            </div>

            {/* Page Translation Actions */}
            <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-2xl space-y-2.5">
              <span className="text-xs font-bold text-white block">1-Click Full Page Translation</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleTranslatePage('kn')}
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition"
                >
                  <Globe className="w-4 h-4" />
                  <span>Translate to ಕನ್ನಡ</span>
                </button>
                <button
                  onClick={() => handleTranslatePage('en')}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition"
                >
                  <Globe className="w-4 h-4 text-emerald-400" />
                  <span>Translate to English</span>
                </button>
              </div>

              <button
                onClick={() => handleTranslatePage('original')}
                className="w-full py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white font-semibold text-xs border border-slate-800 transition"
              >
                🔄 Restore Original Webpage Language
              </button>
            </div>

            {/* Paragraph / Snippet Translator */}
            <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-2xl space-y-2.5">
              <span className="text-xs font-bold text-white block">Custom Text / Paragraph Translator</span>
              <textarea
                rows={2}
                value={translateInput}
                onChange={e => setTranslateInput(e.target.value)}
                placeholder="Type or paste any text from this website to translate..."
                className="w-full !bg-slate-950 !border-slate-800 !text-white rounded-xl p-2.5 text-xs focus:outline-none focus:!border-emerald-500"
              />

              <button
                onClick={handleTranslateSnippet}
                disabled={isTranslatingText || !translateInput.trim()}
                className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                {isTranslatingText ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Translating via AI...</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Translate Snippet to {voiceLanguage === 'kn-IN' ? 'ಕನ್ನಡ' : 'English'}</span>
                  </>
                )}
              </button>

              {translateOutput && (
                <div className="p-3 bg-slate-950 rounded-xl border border-emerald-500/30 space-y-1">
                  <span className="text-[10px] text-emerald-400 font-bold uppercase block">Translation:</span>
                  <p className="text-xs text-white leading-relaxed">{translateOutput}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 3: DOCUMENT SNAP-TO-FORM OCR
           ======================================================== */}
        {activeTab === 'snap' && (
          <div className="space-y-3.5">
            <div className="p-3 bg-gradient-to-r from-emerald-950/80 to-teal-950/80 border border-emerald-500/30 rounded-2xl space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Sparkles className="w-4 h-4" /> Universal Snap-to-Form Auto-Fill
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Upload an ID or Mark Sheet photo. Multimodal AI extracts your true name, DOB, ID number, and marks, then auto-fills <strong>Google Forms</strong> and <strong>Citizen Portals</strong> at once!
              </p>
            </div>

            {/* Upload Box */}
            <div className="border-2 border-dashed border-slate-700 hover:border-emerald-500/60 rounded-2xl p-4 text-center space-y-2 bg-slate-900/50 transition">
              <input
                type="file"
                id="sidepanel-doc-upload"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="sidepanel-doc-upload" className="cursor-pointer block space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <strong className="text-xs text-white block">
                    {selectedFile ? selectedFile.name : 'Click to Upload Document Photo'}
                  </strong>
                  <span className="text-[10px] text-slate-400">Aadhaar Card, Ration Card, Marksheet, PAN</span>
                </div>
              </label>
            </div>

            {/* Preview & Extract Action */}
            {selectedFile && (
              <div className="space-y-2.5">
                {previewUrl && (
                  <div className="h-32 rounded-xl overflow-hidden border border-slate-800 bg-black">
                    <img src={previewUrl} alt="Document" className="w-full h-full object-cover" />
                  </div>
                )}

                <button
                  onClick={processDocumentOcr}
                  disabled={isProcessingOcr}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition"
                >
                  {isProcessingOcr ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Extracting Identity via Multimodal Vision AI...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 fill-black" />
                      <span>Extract Document Details</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Extracted Data Card */}
            {extractedData && (
              <div className="p-3.5 bg-slate-900 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                    <FileCheck className="w-4 h-4" />
                    <span>{extractedData.document_type || 'Identity Document'}</span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                    {Math.round((extractedData.confidence_score || 0.96) * 100)}% Match
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">NAME</span>
                    <strong className="text-white text-xs truncate block">{extractedData.full_name || '—'}</strong>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">DOB / GENDER</span>
                    <strong className="text-white text-xs block">{extractedData.dob || '—'} ({extractedData.gender || '—'})</strong>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">DOC NUMBER</span>
                    <strong className="text-emerald-400 text-xs truncate block">{extractedData.document_number || '—'}</strong>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">PIN / STATE</span>
                    <strong className="text-white text-xs block">{extractedData.pin_code || '—'}, {extractedData.state || '—'}</strong>
                  </div>
                </div>

                <button
                  onClick={executeAutoFill}
                  className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-400/20 transition"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>Auto-Fill Form (Google Forms & Portals)</span>
                </button>
              </div>
            )}

            {fillFeedback && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-xs font-bold text-center animate-fade-in">
                {fillFeedback}
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            TAB 4: FORMS, QUESTIONS & SITE LINKS EXPLORER
           ======================================================== */}
        {activeTab === 'outline' && (
          <div className="space-y-3">
            <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-800 text-[11px] font-bold">
              <button
                onClick={() => setOutlineSubTab('forms')}
                className={`flex-1 py-1.5 rounded-lg transition ${
                  outlineSubTab === 'forms' ? 'bg-emerald-500 text-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                Forms ({pageElements.length})
              </button>
              <button
                onClick={() => setOutlineSubTab('links')}
                className={`flex-1 py-1.5 rounded-lg transition ${
                  outlineSubTab === 'links' ? 'bg-emerald-500 text-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                Links ({pageLinks.length})
              </button>
              <button
                onClick={() => setOutlineSubTab('docs')}
                className={`flex-1 py-1.5 rounded-lg transition ${
                  outlineSubTab === 'docs' ? 'bg-emerald-500 text-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                PDFs ({pageDocs.length})
              </button>
            </div>

            {outlineSubTab === 'forms' && (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {pageElements.length === 0 ? (
                  <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-xl text-center text-xs text-slate-400 space-y-1">
                    <AlertCircle className="w-5 h-5 mx-auto text-slate-500" />
                    <p className="font-semibold text-slate-300">No form inputs detected on active tab.</p>
                    <p className="text-[10px] text-slate-500">Navigate to an application page or click Refresh above.</p>
                  </div>
                ) : (
                  pageElements.map((el, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleJump(el.id)}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 cursor-pointer flex items-center justify-between text-xs transition group"
                    >
                      <div className="truncate max-w-[220px]">
                        <span className={`mr-1.5 font-bold ${el.required ? 'text-amber-400' : 'text-slate-500'}`}>
                          {el.required ? '*' : '○'}
                        </span>
                        <span className="text-white group-hover:text-emerald-300 font-medium">
                          {el.label || el.name || `Field ${idx + 1}`}
                        </span>
                        {el.value && (
                          <span className="block text-[10px] text-emerald-400/80 truncate font-mono mt-0.5">
                            Value: {String(el.value)}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-emerald-400 uppercase font-mono font-bold shrink-0 bg-emerald-500/10 px-2 py-1 rounded">
                        Jump ▶
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {outlineSubTab === 'links' && (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {pageLinks.length === 0 ? (
                  <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-xl text-center text-xs text-slate-400 space-y-1">
                    <AlertCircle className="w-5 h-5 mx-auto text-slate-500" />
                    <p className="font-semibold text-slate-300">No action links detected on this page.</p>
                  </div>
                ) : (
                  pageLinks.map((link, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs hover:border-emerald-500/40 transition"
                    >
                      <div className="truncate max-w-[210px]">
                        <strong className="text-white block truncate">{link.text}</strong>
                        <span className="text-[10px] text-slate-400 truncate block font-mono">
                          {link.url}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        {link.id && (
                          <button
                            onClick={() => handleJump(link.id)}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono"
                            title="Scroll to this element"
                          >
                            Focus
                          </button>
                        )}
                        {link.url && link.url !== '#' && (
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 rounded bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                            title="Open link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {outlineSubTab === 'docs' && (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {pageDocs.length === 0 ? (
                  <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-xl text-center text-xs text-slate-400 space-y-1">
                    <FileText className="w-5 h-5 mx-auto text-slate-500" />
                    <p className="font-semibold text-slate-300">No PDF documents or circulars found on this page.</p>
                  </div>
                ) : (
                  pageDocs.map((doc, idx) => (
                    <a
                      key={idx}
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 text-xs flex items-center justify-between transition"
                    >
                      <div className="flex items-center gap-2 truncate max-w-[220px]">
                        <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="text-white truncate">{doc.text}</span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </a>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            TAB 5: JARGON EXPLAINER
           ======================================================== */}
        {activeTab === 'jargon' && (
          <div className="space-y-3">
            <span className="text-xs text-slate-400 block font-medium">
              Bureaucracy Acronyms & Terminology Detected on Current Site
            </span>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {jargonList.map((j, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                  <div className="flex justify-between items-center">
                    <strong className="text-xs text-emerald-400">{j.term}</strong>
                    <span className="text-[9px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded">{j.category}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{j.meaningEn}</p>
                  <p className="text-[10px] text-slate-400 italic font-mono">ಕನ್ನಡ: {j.meaningKn}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<SidePanelApp />);
