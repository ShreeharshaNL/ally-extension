/**
 * ALLY Universal DOM Analyzer & Portal Reader
 * Brand: ALLY — The Web, Within Everyone's Reach.
 *
 * Comprehensive Features:
 * 1. Standard HTML5 forms & e-Governance portals.
 * 2. Google Forms (Material Design dynamic components, [role="listitem"], .M7eMe, custom radios/checkboxes).
 * 3. Page Structure Outline & PDF Document detection.
 * 4. Multi-term Bureaucracy Jargon & Acronym Explainer with English and Kannada definitions.
 * 5. Page Usability & Accessibility Scoring (0-100 grade).
 * 6. Cross-Language Search & Pulse Highlighter.
 * 7. Anti-bypass security barrier detection (CAPTCHA, OTP).
 */

import { AnalyzedElement, PageAnalysisResult, PageHeading, SecurityAlert, ElementType, SelectOption } from '@relay/shared-types';

let elementCounter = 0;

export interface PageDocumentLink {
  text: string;
  url: string;
  isPdf: boolean;
}

export interface PageLinkItem {
  text: string;
  url: string;
  isExternal: boolean;
  isButton: boolean;
  id: string;
}

export interface JargonDefinition {
  term: string;
  meaningEn: string;
  meaningKn: string;
  category: string;
}

export interface UsabilityScore {
  overall: number;
  readability: number;
  navigation: number;
  formQuality: number;
  accessibility: number;
  summary: string;
}

export const COMMON_GOV_JARGON: JargonDefinition[] = [
  {
    term: 'PAN (Permanent Account Number)',
    meaningEn: '10-character alphanumeric identity card issued by the Income Tax Department required for financial transactions.',
    meaningKn: 'ಆದಾಯ ತೆರಿಗೆ ಇಲಾಖೆಯು ನೀಡುವ 10 ಅಕ್ಷರಗಳ ಶಾಶ್ವತ ಖಾತೆ ಸಂಖ್ಯೆ ಕಾರ್ಡ್.',
    category: 'Tax & Identity'
  },
  {
    term: 'GSTIN (GST Identification Number)',
    meaningEn: '15-digit state-wise registration number for GST businesses and traders.',
    meaningKn: 'ವ್ಯಾಪಾರಿಗಳು ಮತ್ತು ವ್ಯಾಪಾರ ಸಂಸ್ಥೆಗಳಿಗೆ ನೀಡಲಾಗುವ 15 ಅಂಕಿಗಳ ಜಿಎಸ್‌ಟಿ ನೋಂದಣಿ ಸಂಖ್ಯೆ.',
    category: 'Tax & Commerce'
  },
  {
    term: 'Aadhaar / UID (Unique Identification)',
    meaningEn: '12-digit biometric identity number issued by UIDAI confirming Indian residency.',
    meaningKn: 'ಯುಐಡಿಎಐ ನೀಡುವ 12 ಅಂಕಿಗಳ ಬಯೋಮೆಟ್ರಿಕ್ ಆಧಾರ್ ಗುರುತಿನ ಸಂಖ್ಯೆ.',
    category: 'Citizen Identity'
  },
  {
    term: 'ITR (Income Tax Return)',
    meaningEn: 'Annual statutory statement filed to report income, tax deductions, and tax refunds to the government.',
    meaningKn: 'ಆದಾಯ ಮತ್ತು ತೆರಿಗೆ ವಿವರಗಳನ್ನು ಸರ್ಕಾರಕ್ಕೆ ಸಲ್ಲಿಸುವ ವಾರ್ಷಿಕ ಐಟಿಆರ್ ನಮೂನೆ.',
    category: 'Tax & Revenue'
  },
  {
    term: 'TDS (Tax Deducted at Source)',
    meaningEn: 'Tax deducted upfront by employers, banks, or clients before paying your salary or interest.',
    meaningKn: 'ಸಂಬಳ ಅಥವಾ ಆದಾಯ ಪಾವತಿಸುವ ಮೊದಲೇ ಕಡಿತಗೊಳಿಸಲಾಗುವ ಮುಂಗಡ ತೆರಿಗೆ.',
    category: 'Tax & Revenue'
  },
  {
    term: '26AS / Form 16',
    meaningEn: 'Consolidated tax credit statement reflecting all tax deductions and high-value transactions against your PAN.',
    meaningKn: 'ನಿಮ್ಮ ಪ್ಯಾನ್ ಸಂಖ್ಯೆಯ ಮೇಲೆ ಕಡಿತಗೊಳಿಸಲಾದ ಎಲ್ಲಾ ತೆರಿಗೆ ವಿವರಗಳ ವಾರ್ಷಿಕ ಸ್ಟೇಟ್‌ಮೆಂಟ್.',
    category: 'Tax & Revenue'
  },
  {
    term: 'Domicile / Residence Certificate',
    meaningEn: 'Official revenue document certifying that you have lived in the state for the mandatory period.',
    meaningKn: 'ನೀವು ನಿರ್ದಿಷ್ಟ ವರ್ಷಗಳಿಂದ ಈ ರಾಜ್ಯದಲ್ಲಿ ನೆಲೆಸಿದ್ದೀರಿ ಎಂದು ದೃಢಪಡಿಸುವ ವಾಸಸ್ಥಳ ಪ್ರಮಾಣಪತ್ರ.',
    category: 'Citizen Identity'
  },
  {
    term: 'Tahasildar / Revenue Inspector',
    meaningEn: 'The chief sub-district administrative revenue officer issuing caste, income, and land certificates.',
    meaningKn: 'ಜಾತಿ, ಆದಾಯ ಮತ್ತು ಭೂದಾಖಲೆಗಳ ಪ್ರಮಾಣಪತ್ರಗಳನ್ನು ವಿತರಿಸುವ ಮುಖ್ಯ ತಾಲ್ಲೂಕು ಕಂದಾಯ ಅಧಿಕಾರಿ.',
    category: 'Administration'
  },
  {
    term: 'EWS (Economically Weaker Section)',
    meaningEn: '10% quota entitlement for citizens whose gross annual family income is below ₹8 Lakhs.',
    meaningKn: 'ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯವು ₹8 ಲಕ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ ಇರುವ ಸಾಮಾನ್ಯ ವರ್ಗದವರಿಗೆ ನೀಡಲಾಗುವ ಮೀಸಲಾತಿ.',
    category: 'Welfare'
  },
  {
    term: 'PMJAY (Ayushman Bharat)',
    meaningEn: 'National health insurance providing up to ₹5 Lakhs free medical cover per family per year.',
    meaningKn: 'ಕುಟುಂಬಕ್ಕೆ ವಾರ್ಷಿಕ ₹5 ಲಕ್ಷದವರೆಗೆ ಉಚಿತ ಆಸ್ಪತ್ರೆ ಚಿಕಿತ್ಸೆ ನೀಡುವ ಆಯುಷ್ಮಾನ್ ಭಾರತ್ ಆರೋಗ್ಯ ಯೋಜನೆ.',
    category: 'Healthcare'
  },
  {
    term: 'MGNREGA / NREGA',
    meaningEn: 'Guarantees 100 days of wage employment per year to every rural household for unskilled manual work.',
    meaningKn: 'ಗ್ರಾಮೀಣ ಕುಟುಂಬಗಳಿಗೆ ವರ್ಷಕ್ಕೆ 100 ದಿನಗಳ ಖಾತರಿ ಕೂಲಿ ಕೆಲಸ ಒದಗಿಸುವ ಉದ್ಯೋಗ ಖಾತರಿ ಯೋಜನೆ.',
    category: 'Employment'
  },
  {
    term: 'PMJDY (Jan Dhan Yojana)',
    meaningEn: 'National financial inclusion program offering zero-balance savings bank accounts with RuPay debit card.',
    meaningKn: 'ಶೂನ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ಉಳಿತಾಯ ಖಾತೆ ಮತ್ತು ರುಪೇ ಕಾರ್ಡ್ ನೀಡುವ ಪ್ರಧಾನ ಮಂತ್ರಿ ಜನ್ ಧನ್ ಯೋಜನೆ.',
    category: 'Banking'
  },
  {
    term: 'DigiLocker',
    meaningEn: 'Government cloud platform providing authentic digital copies of driving licence, marks cards, and vehicle RC.',
    meaningKn: 'ಚಾಲನಾ ಪರವಾನಗಿ, ಅಂಕಪಟ್ಟಿ ಮತ್ತು ಆಧಾರ್ ಡಿಜಿಟಲ್ ಪ್ರತಿಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿಡಲು ಸರ್ಕಾರದ ಡಿಜಿಟಲ್ ಲಾಕರ್.',
    category: 'Digital Services'
  },
  {
    term: 'Affidavit / Self-Declaration',
    meaningEn: 'A formal sworn declaration stating that all information provided in your application is true and correct.',
    meaningKn: 'ಅರ್ಜಿಯಲ್ಲಿ ನೀಡಲಾದ ಎಲ್ಲಾ ಮಾಹಿತಿಯೂ ಸತ್ಯವಾಗಿದೆ ಎಂದು ದೃಢಪಡಿಸುವ ಕಾನೂನುಬದ್ಧ ಸ್ವಯಂ ಘೋಷಣೆ.',
    category: 'Legal'
  }
];

export class DOMAnalyzer {
  /**
   * Analyzes active webpage DOM structure
   */
  public static analyzePage(): PageAnalysisResult {
    elementCounter = 0;
    const url = window.location.href;
    const pageTitle = document.title || 'Untitled Webpage';

    const headings = this.extractHeadings();
    const elements = this.extractInteractiveElements();
    const securityAlerts = this.detectSecurityAlerts(elements);
    const forms = this.extractForms(elements);

    const interactiveElements = elements.filter(el => !['heading', 'paragraph', 'link', 'unknown'].includes(el.type));
    const requiredCount = interactiveElements.filter(el => el.required).length;

    const purpose = this.determinePurpose(pageTitle, headings, interactiveElements);
    const summary = `Found ${interactiveElements.length} form fields (${requiredCount} required) on "${pageTitle}".`;
    const simplifiedSummary = `This is an accessible online form where you can submit your details.`;
    const kannadaSummary = `ಈ ಪುಟದಲ್ಲಿ ${interactiveElements.length} ನಮೂನೆ ಕ್ಷೇತ್ರಗಳಿವೆ (${requiredCount} ಕಡ್ಡಾಯ).`;

    return {
      url,
      pageTitle,
      pagePurpose: purpose,
      summary,
      simplifiedSummary,
      kannadaSummary,
      headings,
      elements,
      forms,
      interactiveCount: interactiveElements.length,
      requiredFieldsCount: requiredCount,
      securityAlerts,
      instructions: [
        'Fields marked with an asterisk (*) are mandatory.',
        'Enter valid 10-digit mobile number for status alerts.'
      ],
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Calculates 0-100 Usability and Accessibility Score for the active page
   */
  public static calculateUsabilityScore(): UsabilityScore {
    let readability = 85;
    let navigation = 80;
    let formQuality = 85;
    let accessibility = 85;

    // 1. Check headings
    const headings = document.querySelectorAll('h1, h2, h3');
    if (headings.length === 0) accessibility -= 20;

    // 2. Check form inputs and labels
    const inputs = document.querySelectorAll('input:not([type="hidden"]), select, textarea');
    if (inputs.length > 0) {
      let unlabelled = 0;
      inputs.forEach((inp) => {
        const id = inp.id;
        const hasLabel = (id && document.querySelector(`label[for="${id}"]`)) || inp.closest('label') || inp.getAttribute('aria-label');
        if (!hasLabel) unlabelled++;
      });
      if (unlabelled > 0) {
        formQuality -= Math.min(30, unlabelled * 5);
        accessibility -= Math.min(20, unlabelled * 4);
      }
    }

    // 3. Check navigation elements
    const hasNav = document.querySelector('nav, [role="navigation"]');
    if (!hasNav) navigation -= 20;

    const overall = Math.round((readability + navigation + formQuality + accessibility) / 4);
    let summary = 'Good structure and accessibility.';
    if (overall >= 90) summary = 'Excellent digital accessibility and layout standards.';
    else if (overall < 70) summary = 'Needs improvements in form labelling and semantic landmarks.';

    return {
      overall: Math.max(20, Math.min(100, overall)),
      readability,
      navigation,
      formQuality,
      accessibility,
      summary
    };
  }

  /**
   * Extracts all downloadable PDFs and document links on the page
   */
  public static extractDocuments(): PageDocumentLink[] {
    const links = document.querySelectorAll<HTMLAnchorElement>('a[href]');
    const docs: PageDocumentLink[] = [];

    links.forEach((a) => {
      const href = a.href || '';
      const text = a.textContent?.trim() || 'Document';
      const isPdf = href.toLowerCase().endsWith('.pdf') || href.toLowerCase().includes('/pdf/') || href.toLowerCase().includes('download=');

      if (isPdf && href.startsWith('http')) {
        docs.push({
          text: text.length > 45 ? text.substring(0, 45) + '...' : text,
          url: href,
          isPdf: true
        });
      }
    });

    return docs;
  }

  /**
   * Extracts all navigation links, action buttons, and portal entrypoints on the active page
   */
  public static extractPageLinks(): PageLinkItem[] {
    const rawLinks = Array.from(document.querySelectorAll<HTMLAnchorElement | HTMLButtonElement>(
      'a[href], button:not([type="submit"]), [role="button"], [role="link"], .action-btn'
    ));
    const items: PageLinkItem[] = [];
    const seen = new Set<string>();

    for (const el of rawLinks) {
      const text = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      if (!text || text.length < 2 || text.length > 80) continue;
      const lower = text.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);

      const isAnchor = el instanceof HTMLAnchorElement;
      const url = isAnchor ? el.href : '';
      const isExternal = Boolean(url && !url.includes(window.location.hostname) && url.startsWith('http'));
      const isButton = !isAnchor || el.getAttribute('role') === 'button';

      let elId = el.getAttribute('data-relay-id') || el.id;
      if (!elId) {
        elementCounter++;
        elId = `relay-link-${elementCounter}`;
        el.setAttribute('data-relay-id', elId);
      }

      items.push({
        text,
        url: url || '#',
        isExternal,
        isButton,
        id: elId
      });

      if (items.length >= 35) break;
    }
    return items;
  }

  /**
   * Detects bureaucratic jargon on the page and provides instant plain language explanations
   */
  public static detectPageJargon(): JargonDefinition[] {
    const pageText = (document.body.innerText || '').toLowerCase();
    return COMMON_GOV_JARGON.filter((j) => {
      const terms = j.term.toLowerCase().split(/[\/\(\)]+/);
      return terms.some(t => t.trim().length > 2 && pageText.includes(t.trim()));
    });
  }

  /**
   * Cross-Language Element Search & Pulse Highlighter
   */
  public static searchAndHighlight(query: string): { found: boolean; message: string } {
    if (!query || query.trim().length === 0) return { found: false, message: 'Empty search query.' };
    const qLower = query.trim().toLowerCase();

    // 1. Check form inputs and labels first
    const inputs = Array.from(document.querySelectorAll<HTMLElement>('input, select, textarea, label, [role="radio"], [role="checkbox"], .M7eMe'));
    for (const el of inputs) {
      const text = (el.textContent || (el as any).value || el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').toLowerCase();
      if (text.includes(qLower)) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
        this.pulseHighlight(el);
        return { found: true, message: `Found field matching "${query}".` };
      }
    }

    // 2. Check headings and body text
    const headings = Array.from(document.querySelectorAll<HTMLElement>('h1, h2, h3, h4, p, span, a'));
    for (const el of headings) {
      const text = (el.textContent || '').toLowerCase();
      if (text.includes(qLower)) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        this.pulseHighlight(el);
        return { found: true, message: `Found matching section for "${query}".` };
      }
    }

    return { found: false, message: `No match found on this page for "${query}".` };
  }

  /**
   * Pulses an accessibility highlight ring around any element on the page
   */
  public static pulseHighlight(el: HTMLElement) {
    let highlighter = document.getElementById('ally-search-pulse-ring');
    if (!highlighter) {
      highlighter = document.createElement('div');
      highlighter.id = 'ally-search-pulse-ring';
      highlighter.style.position = 'absolute';
      highlighter.style.pointerEvents = 'none';
      highlighter.style.zIndex = '2147483646';
      highlighter.style.borderRadius = '12px';
      highlighter.style.border = '4px solid #10b981';
      highlighter.style.boxShadow = '0 0 25px #10b981';
      highlighter.style.transition = 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
      document.body.appendChild(highlighter);
    }

    const rect = el.getBoundingClientRect();
    highlighter.style.top = `${rect.top + window.scrollY - 6}px`;
    highlighter.style.left = `${rect.left + window.scrollX - 6}px`;
    highlighter.style.width = `${rect.width + 12}px`;
    highlighter.style.height = `${rect.height + 12}px`;
    highlighter.style.display = 'block';

    setTimeout(() => {
      if (highlighter) highlighter.style.display = 'none';
    }, 4000);
  }

  private static extractHeadings(): PageHeading[] {
    const headings: PageHeading[] = [];
    const elements = document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]');

    elements.forEach((el) => {
      const text = (el.textContent || '').trim();
      if (text) {
        const level = el.tagName.startsWith('H') ? parseInt(el.tagName.substring(1), 10) || 2 : 2;
        headings.push({
          level,
          text,
          id: el.id || undefined
        });
      }
    });
    return headings;
  }

  private static extractInteractiveElements(): AnalyzedElement[] {
    const analyzed: AnalyzedElement[] = [];
    const processedRadioGroups = new Set<string>();

    // 1. Google Forms Item Containers (e.g. docs.google.com/forms)
    const isGoogleForm = window.location.hostname.includes('docs.google.com') && window.location.pathname.includes('/forms');
    if (isGoogleForm) {
      const gItems = document.querySelectorAll('[role="listitem"], .freebirdFormviewerViewNumberedItemContainer, .geS5n');
      if (gItems.length > 0) {
        gItems.forEach((container) => {
          const itemEl = container as HTMLElement;
          if (!this.isVisible(itemEl)) return;

          // Question Title
          const titleEl = itemEl.querySelector('.M7eMe, [role="heading"], .freebirdFormviewerViewItemsItemItemTitle');
          const questionLabel = titleEl?.textContent?.trim() || 'Form Question';
          const isReq = itemEl.textContent?.includes('*') || itemEl.querySelector('.vnumgf') !== null;

          // Check if text input
          const textInput = itemEl.querySelector<HTMLInputElement | HTMLTextAreaElement>('input[type="text"], input[type="email"], input[type="date"], textarea, .whsOnd');
          if (textInput) {
            elementCounter++;
            const relayId = `relay-el-${elementCounter}`;
            textInput.setAttribute('data-relay-id', relayId);
            const rect = textInput.getBoundingClientRect();
            analyzed.push({
              id: relayId,
              originalId: textInput.id || undefined,
              name: textInput.getAttribute('name') || undefined,
              type: textInput.tagName.toLowerCase() === 'textarea' ? 'textarea' : 'text',
              tagName: textInput.tagName.toLowerCase(),
              label: questionLabel,
              value: textInput.value || undefined,
              required: isReq,
              disabled: false,
              readOnly: false,
              nearbyText: questionLabel,
              boundingRect: {
                top: rect.top + window.scrollY,
                left: rect.left + window.scrollX,
                width: rect.width,
                height: rect.height
              }
            });
            return;
          }

          // Check if Google Forms Radio Group
          const radioGroup = itemEl.querySelectorAll('[role="radio"]');
          if (radioGroup.length > 0) {
            elementCounter++;
            const relayId = `relay-el-${elementCounter}`;
            itemEl.setAttribute('data-relay-id', relayId);

            const options: SelectOption[] = Array.from(radioGroup).map((r, rIdx) => {
              elementCounter++;
              const rId = `relay-el-${elementCounter}`;
              r.setAttribute('data-relay-id', rId);
              const rLabel = r.getAttribute('aria-label') || r.getAttribute('data-value') || r.parentElement?.textContent?.trim() || `Option ${rIdx + 1}`;
              return {
                value: r.getAttribute('data-value') || rLabel,
                text: rLabel,
                selected: r.getAttribute('aria-checked') === 'true'
              };
            });

            const rect = itemEl.getBoundingClientRect();
            analyzed.push({
              id: relayId,
              originalId: itemEl.id || undefined,
              name: questionLabel,
              type: 'radio',
              tagName: 'div',
              label: questionLabel,
              options,
              required: isReq,
              disabled: false,
              readOnly: false,
              boundingRect: {
                top: rect.top + window.scrollY,
                left: rect.left + window.scrollX,
                width: rect.width,
                height: rect.height
              }
            });
            return;
          }
        });

        // Add Submit Button if on Google Form
        const gSubmitBtn = document.querySelector<HTMLElement>('[role="button"][jsname], .uArJbe');
        if (gSubmitBtn && this.isVisible(gSubmitBtn)) {
          elementCounter++;
          const submitRelayId = `relay-el-${elementCounter}`;
          gSubmitBtn.setAttribute('data-relay-id', submitRelayId);
          analyzed.push({
            id: submitRelayId,
            type: 'submit',
            tagName: 'div',
            label: gSubmitBtn.textContent?.trim() || 'Submit',
            required: false,
            disabled: false,
            readOnly: false,
            boundingRect: { top: 0, left: 0, width: 100, height: 40 }
          });
        }

        if (analyzed.length > 0) return analyzed;
      }
    }

    // 2. Standard Web & e-District Portals
    const selector = 'input, select, textarea, button, [role="button"], [role="checkbox"], [role="radio"], [role="combobox"]';
    const rawElements = document.querySelectorAll<HTMLElement>(selector);

    rawElements.forEach((el) => {
      if (!this.isVisible(el)) return;

      const type = this.determineElementType(el);
      const name = el.getAttribute('name') || '';

      // Group radio buttons by name
      if (type === 'radio' && name) {
        if (processedRadioGroups.has(name)) {
          elementCounter++;
          el.setAttribute('data-relay-id', `relay-el-${elementCounter}`);
          return;
        }

        processedRadioGroups.add(name);

        const groupRadios = Array.from(document.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${name}"], [role="radio"][name="${name}"]`));
        const options: SelectOption[] = groupRadios.map((r, rIdx) => {
          elementCounter++;
          const rRelayId = `relay-el-${elementCounter}`;
          r.setAttribute('data-relay-id', rRelayId);

          const rLabel = this.computeAccessibleName(r) || r.value || `Option ${rIdx + 1}`;
          return {
            value: r.value || rLabel,
            text: rLabel,
            selected: r.checked || r.getAttribute('aria-checked') === 'true'
          };
        });

        const fieldset = el.closest('fieldset');
        const legend = fieldset ? fieldset.querySelector('legend')?.textContent?.trim() : '';
        const groupLabel = legend || name.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

        elementCounter++;
        const groupRelayId = `relay-el-${elementCounter}`;
        el.setAttribute('data-relay-id', groupRelayId);

        const rect = el.getBoundingClientRect();
        analyzed.push({
          id: groupRelayId,
          originalId: el.id || undefined,
          name,
          type: 'radio',
          tagName: 'input',
          label: groupLabel,
          value: groupRadios.find(r => r.checked)?.value || undefined,
          currentValue: groupRadios.find(r => r.checked)?.value ?? null,
          isEmpty: !groupRadios.some(r => r.checked),
          required: groupRadios.some(r => r.required),
          disabled: groupRadios.every(r => r.disabled),
          readOnly: false,
          options,
          groupName: name,
          nearbyText: this.getSurroundingText(el),
          boundingRect: {
            top: rect.top + window.scrollY,
            left: rect.left + window.scrollX,
            width: rect.width,
            height: rect.height
          }
        });
        return;
      }

      elementCounter++;
      const relayId = `relay-el-${elementCounter}`;
      el.setAttribute('data-relay-id', relayId);

      const label = this.computeAccessibleName(el);
      const placeholder = el.getAttribute('placeholder') || undefined;
      const isRequired = el.hasAttribute('required') || el.getAttribute('aria-required') === 'true' || label.includes('*');
      const isDisabled = (el as any).disabled || el.getAttribute('aria-disabled') === 'true';
      const isReadOnly = (el as any).readOnly || el.getAttribute('aria-readonly') === 'true';

      let options: SelectOption[] | undefined;
      if (el.tagName.toLowerCase() === 'select') {
        const selectEl = el as HTMLSelectElement;
        options = Array.from(selectEl.options)
          .filter(opt => opt.value !== '' || opt.text.trim() !== '')
          .map(opt => ({
            value: opt.value,
            text: opt.text.trim(),
            selected: opt.selected
          }));
      }

      let value: string | boolean | undefined;
      let currentValue: string | boolean | null = null;
      let isEmpty = true;

      if (type === 'checkbox') {
        value = (el as HTMLInputElement).checked || el.getAttribute('aria-checked') === 'true';
      } else if ('value' in el) {
        const rawVal = (el as HTMLInputElement).value;
        value = rawVal;
        currentValue = rawVal || null;
        isEmpty = rawVal.trim().length === 0;
      }

      const rect = el.getBoundingClientRect();

      analyzed.push({
        id: relayId,
        originalId: el.id || undefined,
        name: el.getAttribute('name') || undefined,
        type,
        tagName: el.tagName.toLowerCase(),
        label: label || placeholder || el.getAttribute('name') || `Field ${elementCounter}`,
        placeholder,
        value,
        currentValue,
        isEmpty,
        required: isRequired,
        disabled: isDisabled,
        readOnly: isReadOnly,
        options,
        groupName: el.getAttribute('name') || undefined,
        nearbyText: this.getSurroundingText(el),
        boundingRect: {
          top: rect.top + window.scrollY,
          left: rect.left + window.scrollX,
          width: rect.width,
          height: rect.height
        }
      });
    });

    return analyzed;
  }

  private static computeAccessibleName(el: HTMLElement): string {
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

    const ariaLabelledBy = el.getAttribute('aria-labelledby');
    if (ariaLabelledBy) {
      const labelEl = document.getElementById(ariaLabelledBy);
      if (labelEl && labelEl.textContent) return labelEl.textContent.trim();
    }

    if (el.id) {
      const labelTag = document.querySelector(`label[for="${el.id}"]`);
      if (labelTag && labelTag.textContent) return labelTag.textContent.trim();
    }

    const parentLabel = el.closest('label');
    if (parentLabel && parentLabel.textContent) {
      return parentLabel.textContent.replace(el.textContent || '', '').trim();
    }

    if (['button', 'submit'].includes(el.getAttribute('type') || '') || el.tagName.toLowerCase() === 'button') {
      const btnText = (el.textContent || '').trim();
      if (btnText) return btnText;
    }

    const prev = el.previousElementSibling;
    if (prev && ['label', 'span', 'p', 'strong'].includes(prev.tagName.toLowerCase())) {
      const prevText = (prev.textContent || '').trim();
      if (prevText && prevText.length < 50) return prevText;
    }

    return el.getAttribute('placeholder') || el.getAttribute('name') || '';
  }

  private static determineElementType(el: HTMLElement): ElementType {
    const tag = el.tagName.toLowerCase();
    if (tag === 'textarea') return 'textarea';
    if (tag === 'select') return 'select';
    if (tag === 'button') {
      return el.getAttribute('type') === 'submit' ? 'submit' : 'button';
    }

    if (tag === 'input') {
      const inputType = (el.getAttribute('type') || 'text').toLowerCase();
      if (['text', 'email', 'tel', 'number', 'date', 'checkbox', 'radio', 'submit', 'button'].includes(inputType)) {
        return inputType as ElementType;
      }
      return 'text';
    }

    const role = el.getAttribute('role');
    if (role === 'button') return 'button';
    if (role === 'checkbox') return 'checkbox';
    if (role === 'radio') return 'radio';

    return 'unknown';
  }

  private static isVisible(el: HTMLElement): boolean {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  private static getSurroundingText(el: HTMLElement): string {
    const parent = el.parentElement;
    if (!parent) return '';
    return (parent.textContent || '').slice(0, 100).trim();
  }

  private static detectSecurityAlerts(elements: AnalyzedElement[]): SecurityAlert[] {
    const alerts: SecurityAlert[] = [];
    const htmlLower = document.body.innerHTML.toLowerCase();

    if (
      document.querySelector('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], .g-recaptcha, .h-captcha') ||
      htmlLower.includes('g-recaptcha') ||
      htmlLower.includes('enter captcha')
    ) {
      alerts.push({
        type: 'captcha',
        detected: true,
        message: 'Security CAPTCHA detected. ALLY will pause for you to complete it manually.'
      });
    }

    for (const el of elements) {
      const label = el.label.toLowerCase();
      if (label.includes('otp') || label.includes('one time password') || label.includes('verification code')) {
        alerts.push({
          type: 'otp',
          detected: true,
          message: 'OTP verification required. Please enter your mobile OTP when received.',
          elementId: el.id
        });
      }
    }

    return alerts;
  }

  private static extractForms(elements: AnalyzedElement[]) {
    const formEls = document.querySelectorAll('form');
    if (formEls.length === 0) {
      return [{
        id: 'default-form',
        fields: elements,
        hasSubmitButton: elements.some(e => e.type === 'submit')
      }];
    }

    return Array.from(formEls).map((form, idx) => {
      const formFields = elements.filter(el => {
        const domEl = document.querySelector(`[data-relay-id="${el.id}"]`);
        return domEl ? form.contains(domEl) : false;
      });
      return {
        id: form.id || `form-${idx + 1}`,
        name: form.getAttribute('name') || undefined,
        action: form.getAttribute('action') || undefined,
        fields: formFields,
        hasSubmitButton: formFields.some(e => e.type === 'submit')
      };
    });
  }

  private static determinePurpose(title: string, headings: PageHeading[], elements: AnalyzedElement[]): string {
    const corpus = `${title} ${headings.map(h => h.text).join(' ')}`.toLowerCase();
    if (corpus.includes('google forms') || window.location.hostname.includes('docs.google.com')) {
      return 'Online Survey / Application Form';
    }
    if (corpus.includes('income') || corpus.includes('caste') || corpus.includes('revenue')) {
      return 'Income / Revenue Certificate Portal';
    }
    if (corpus.includes('residence') || corpus.includes('domicile')) {
      return 'Domicile & Residence Application';
    }
    if (corpus.includes('health') || corpus.includes('ayushman') || corpus.includes('scheme')) {
      return 'Citizen Scheme Registration Portal';
    }
    return 'Digital Citizen Service Application';
  }

  /**
   * Scans all visible, non-hidden input, select, and textarea elements.
   */
  public static getLiveFormSchema(): Array<{
    id: string;
    name?: string;
    type: string;
    label: string;
    currentValue: any;
    isFilled: boolean;
  }> {
    const inputs = document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input:not([type="hidden"]), select, textarea'
    );
    const schema: Array<{
      id: string;
      name?: string;
      type: string;
      label: string;
      currentValue: any;
      isFilled: boolean;
    }> = [];

    inputs.forEach((el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }

      let id = el.getAttribute('data-relay-id') || el.id;
      if (!id) {
        id = `relay-el-${Math.random().toString(36).substr(2, 9)}`;
        el.setAttribute('data-relay-id', id);
      }

      const name = el.getAttribute('name') || undefined;
      const tagName = el.tagName.toLowerCase();
      let type = el.getAttribute('type') || 'text';
      if (tagName === 'textarea') type = 'textarea';
      if (tagName === 'select') type = 'select';

      let label = '';
      if (el.id) {
        const labelTag = document.querySelector(`label[for="${el.id}"]`);
        if (labelTag) label = labelTag.textContent?.trim() || '';
      }
      if (!label) {
        const parentLabel = el.closest('label');
        if (parentLabel) label = parentLabel.textContent?.trim() || '';
      }
      if (!label) {
        label = el.getAttribute('placeholder') || el.getAttribute('aria-label') || name || id;
      }

      let currentValue: any = '';
      let isFilled = false;

      if (type === 'checkbox') {
        currentValue = (el as HTMLInputElement).checked;
        isFilled = currentValue === true;
      } else if (type === 'radio') {
        currentValue = (el as HTMLInputElement).checked ? el.value : '';
        isFilled = (el as HTMLInputElement).checked;
      } else {
        currentValue = el.value || '';
        isFilled = currentValue.trim().length > 0;
      }

      schema.push({
        id,
        name,
        type,
        label,
        currentValue,
        isFilled
      });
    });

    return schema;
  }

  /**
   * Attaches a MutationObserver and input event listeners to capture user typing in real-time,
   * syncing state changes back to the backend.
   */
  public static observeDOMChanges(callback: (schema: any[]) => void): () => void {
    const handleEvent = () => {
      callback(DOMAnalyzer.getLiveFormSchema());
    };

    document.addEventListener('input', handleEvent, true);
    document.addEventListener('change', handleEvent, true);

    const observer = new MutationObserver(() => {
      handleEvent();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'checked', 'selected', 'disabled']
    });

    return () => {
      document.removeEventListener('input', handleEvent, true);
      document.removeEventListener('change', handleEvent, true);
      observer.disconnect();
    };
  }
}
