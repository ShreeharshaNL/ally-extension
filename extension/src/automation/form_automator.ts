/**
 * ALLY Universal Form Automator
 * Brand: ALLY — The Web, Within Everyone's Reach.
 *
 * Universal client-side automation driver providing:
 * 1. Native & React/Vue/Angular controlled component state setters using prototype property descriptors.
 * 2. Deep Google Forms support (.whsOnd, .KHxj8b, Material [role="radio"], [role="checkbox"]).
 * 3. High-visibility accessibility focus ring animation for low-vision users.
 * 4. Dropdown & radio matching by value or multi-lingual text labels (English & Kannada).
 * 5. Robust multi-field mapping auto-fill with React _valueTracker resetting.
 */

import { TaskStep } from '@relay/shared-types';

export class FormAutomator {
  private static currentHighlightedEl: HTMLElement | null = null;

  /**
   * Universal helper to set text/date/tel/email input values on native, React, Angular, and Google Form fields.
   */
  public static setInputValue(inputEl: HTMLInputElement | HTMLTextAreaElement, value: string): boolean {
    try {
      inputEl.focus();

      const isTextArea = inputEl.tagName.toLowerCase() === 'textarea';
      const proto = isTextArea ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

      // Reset React's internal value tracker so synthetic events fire
      const tracker = (inputEl as any)._valueTracker;
      if (tracker) {
        tracker.setValue('');
      }

      if (nativeSetter) {
        nativeSetter.call(inputEl, value);
      } else {
        inputEl.value = value;
      }

      // Dispatch comprehensive event sequence
      inputEl.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      inputEl.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
      inputEl.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }));
      inputEl.dispatchEvent(new FocusEvent('blur', { bubbles: true, composed: true }));

      // Google Forms Material wrapper animation
      const gWrapper = inputEl.closest('.rFrNMe, .Xb9hP, .zHQOtd, .m2');
      if (gWrapper) {
        gWrapper.classList.add('is-focused', 'has-value');
        gWrapper.dispatchEvent(new Event('input', { bubbles: true }));
      }

      this.highlightElement(inputEl);
      return true;
    } catch (e) {
      console.warn('[ALLY Automator] Failed to set input value:', e);
      return false;
    }
  }

  /**
   * Sets value on a <select> dropdown
   */
  public static setSelectValue(selectEl: HTMLSelectElement, value: string): boolean {
    try {
      const valLower = value.toLowerCase().trim();
      let matchedIdx = -1;

      for (let i = 0; i < selectEl.options.length; i++) {
        const opt = selectEl.options[i];
        const optVal = opt.value.toLowerCase().trim();
        const optText = opt.text.toLowerCase().trim();

        if (optVal === valLower || optText === valLower || optVal.includes(valLower) || optText.includes(valLower) || valLower.includes(optText)) {
          matchedIdx = i;
          break;
        }
      }

      if (matchedIdx !== -1) {
        selectEl.selectedIndex = matchedIdx;
        const nativeSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
        if (nativeSetter) {
          nativeSetter.call(selectEl, selectEl.options[matchedIdx].value);
        }
        selectEl.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        selectEl.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        this.highlightElement(selectEl);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  /**
   * Selects a radio button or checkbox
   */
  public static setRadioOrCheck(el: HTMLElement, checked: boolean = true): boolean {
    try {
      if (el instanceof HTMLInputElement) {
        el.checked = checked;
        const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
        if (nativeSetter) {
          nativeSetter.call(el, checked);
        }
        el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      } else {
        el.click();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }
      this.highlightElement(el);
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Directly executes field fill actions by element ID or selector
   */
  public static async executeAction(action: { type: string; targetId: string; value: string | boolean }): Promise<boolean> {
    const target = action.targetId;
    const value = action.value;
    const strVal = String(value ?? '').trim();

    // Search by data-relay-id, id, name, or attribute
    let element = document.querySelector<HTMLElement>(`[data-relay-id="${target}"]`) ||
                  document.getElementById(target) ||
                  document.querySelector<HTMLElement>(`[name="${target}"]`);

    if (!element) {
      // Fuzzy search by label text if target is a question label
      const allLabels = Array.from(document.querySelectorAll<HTMLElement>('.M7eMe, label, [role="heading"]'));
      for (const lbl of allLabels) {
        if ((lbl.textContent || '').toLowerCase().includes(target.toLowerCase())) {
          const container = lbl.closest('[role="listitem"], .geS5n, .freebirdFormviewerViewNumberedItemContainer, .form-group') || lbl.parentElement;
          if (container) {
            element = container.querySelector<HTMLElement>('input, textarea, select, [role="radio"], [role="checkbox"]') || (container as HTMLElement);
            break;
          }
        }
      }
    }

    if (!element) {
      console.warn(`[ALLY Automator] Element not found for target: ${target}`);
      return false;
    }

    // 1. Google Forms Radio Button Group Container
    const googleRadios = element.querySelectorAll<HTMLElement>('[role="radio"]');
    if (googleRadios.length > 0 || element.getAttribute('role') === 'radio') {
      const radios = googleRadios.length > 0 ? Array.from(googleRadios) : [element];
      const valLower = strVal.toLowerCase();

      for (const r of radios) {
        const rVal = (r.getAttribute('data-value') || r.getAttribute('aria-label') || r.textContent || '').toLowerCase();
        if (
          rVal.includes(valLower) ||
          valLower.includes(rVal) ||
          (valLower.includes('male') && !valLower.includes('female') && rVal.includes('male')) ||
          (valLower.includes('female') && rVal.includes('female')) ||
          (valLower.includes('other') && rVal.includes('other')) ||
          (valLower.includes('ಮಹಿಳೆ') && (rVal.includes('female') || rVal.includes('ಮಹಿಳೆ'))) ||
          (valLower.includes('ಪುರುಷ') && (rVal.includes('male') || rVal.includes('ಪುರುಷ')))
        ) {
          return this.setRadioOrCheck(r, true);
        }
      }
    }

    // 2. Radio Input
    if (element instanceof HTMLInputElement && element.type === 'radio') {
      return this.setRadioOrCheck(element, true);
    }

    // 3. Checkbox
    if (element instanceof HTMLInputElement && element.type === 'checkbox') {
      const shouldCheck = Boolean(value) || strVal === 'true' || strVal === 'yes' || strVal === '1';
      return this.setRadioOrCheck(element, shouldCheck);
    }

    if (element.getAttribute('role') === 'checkbox') {
      const isChecked = element.getAttribute('aria-checked') === 'true';
      const shouldCheck = Boolean(value) || strVal === 'true' || strVal === 'yes';
      if (isChecked !== shouldCheck) {
        return this.setRadioOrCheck(element, shouldCheck);
      }
      this.highlightElement(element);
      return true;
    }

    // 4. Select Dropdown
    if (element instanceof HTMLSelectElement) {
      return this.setSelectValue(element, strVal);
    }

    // 5. Text Input & Textarea
    let inputEl: HTMLInputElement | HTMLTextAreaElement | null = null;
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      inputEl = element;
    } else {
      inputEl = element.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea, .whsOnd, .KHxj8b');
    }

    if (inputEl) {
      return this.setInputValue(inputEl, strVal);
    }

    return false;
  }

  /**
   * Scans live page and populates all matching fields from a key-value dictionary (e.g. from OCR or User Profile)
   */
  public static async fillFormFromMappings(mappings: Record<string, string>): Promise<number> {
    let filledCount = 0;
    const cleanMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(mappings)) {
      if (v && typeof v === 'string' && v.trim().length > 0) {
        cleanMap[k.toLowerCase().trim()] = v.trim();
        cleanMap[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = v.trim();
      }
    }

    // 1. Google Forms Question Containers
    const googleContainers = Array.from(document.querySelectorAll<HTMLElement>('[role="listitem"], .geS5n, .Qr7Oae'));
    if (googleContainers.length > 0) {
      googleContainers.forEach(container => {
        const titleEl = container.querySelector('.M7eMe, [role="heading"], label');
        if (!titleEl) return;
        const qTitle = (titleEl.textContent || '').toLowerCase();
        const inputEl = container.querySelector<HTMLInputElement | HTMLTextAreaElement>('input.whsOnd, textarea.KHxj8b, input:not([type="hidden"]), textarea');

        for (const [k, v] of Object.entries(mappings)) {
          if (!v) continue;
          const keyLower = k.toLowerCase().trim();
          const strVal = String(v).trim();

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

            const radios = Array.from(container.querySelectorAll<HTMLElement>('[role="radio"], input[type="radio"]'));
            if (radios.length > 0) {
              for (const r of radios) {
                const rText = (r.textContent || r.getAttribute('aria-label') || r.closest('label')?.textContent || '').toLowerCase();
                const valLower = strVal.toLowerCase();
                if (rText.includes(valLower) || valLower.includes(rText) ||
                    (valLower.includes('male') && !valLower.includes('female') && rText.includes('male') && !rText.includes('female')) ||
                    (valLower.includes('female') && rText.includes('female')) ||
                    (valLower.includes('other') && rText.includes('other'))) {
                  if (this.setRadioOrCheck(r, true)) filledCount++;
                  break;
                }
              }
            } else if (inputEl) {
              if (this.setInputValue(inputEl, strVal)) filledCount++;
            }
            break;
          }
        }
      });
    }

    // 2. Gather all interactive inputs on page
    const inputs = Array.from(document.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]), select, textarea, [role="radio"], [role="checkbox"], .whsOnd, .KHxj8b'
    ));

    // Field search helper
    const getFieldDescriptor = (el: HTMLElement): string => {
      const name = el.getAttribute('name') || '';
      const id = el.id || '';
      const placeholder = el.getAttribute('placeholder') || '';
      const ariaLabel = el.getAttribute('aria-label') || '';
      
      let labelText = '';
      if (id) {
        const lbl = document.querySelector(`label[for="${id}"]`);
        if (lbl) labelText += ' ' + (lbl.textContent || '');
      }
      const parentLabel = el.closest('label');
      if (parentLabel) labelText += ' ' + (parentLabel.textContent || '');

      const container = el.closest('[role="listitem"], .geS5n, .form-group, tr, div');
      if (container) {
        const title = container.querySelector('.M7eMe, label, h2, h3, h4, th, .font-bold');
        if (title) labelText += ' ' + (title.textContent || '');
      }

      return `${name} ${id} ${placeholder} ${ariaLabel} ${labelText}`.toLowerCase();
    };

    for (const el of inputs) {
      const desc = getFieldDescriptor(el);

      // Check Name
      if (cleanMap['name'] || cleanMap['full_name'] || cleanMap['applicant_name']) {
        const nameVal = cleanMap['name'] || cleanMap['full_name'] || cleanMap['applicant_name'];
        if ((desc.includes('name') || desc.includes('applicant') || desc.includes('ಹೆಸರು')) &&
            !desc.includes('father') && !desc.includes('mother') && !desc.includes('guardian') && !desc.includes('school') && !desc.includes('college')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, nameVal)) filledCount++;
            continue;
          }
        }
      }

      // Check DOB
      if (cleanMap['dob'] || cleanMap['date_of_birth']) {
        const dobVal = cleanMap['dob'] || cleanMap['date_of_birth'];
        if (desc.includes('dob') || desc.includes('birth') || desc.includes('ದಿನಾಂಕ') || (el instanceof HTMLInputElement && el.type === 'date')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, dobVal)) filledCount++;
            continue;
          }
        }
      }

      // Check Phone / Mobile
      if (cleanMap['phone'] || cleanMap['phone_number'] || cleanMap['mobile']) {
        const phoneVal = cleanMap['phone'] || cleanMap['phone_number'] || cleanMap['mobile'] || '9876543210';
        if (desc.includes('phone') || desc.includes('mobile') || desc.includes('contact') || desc.includes('ಮೊಬೈಲ್') || (el instanceof HTMLInputElement && el.type === 'tel')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, phoneVal)) filledCount++;
            continue;
          }
        }
      }

      // Check Email
      if (cleanMap['email'] || cleanMap['email_address']) {
        const emailVal = cleanMap['email'] || cleanMap['email_address'];
        if (desc.includes('email') || desc.includes('mail') || desc.includes('ಇಮೇಲ್') || (el instanceof HTMLInputElement && el.type === 'email')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, emailVal)) filledCount++;
            continue;
          }
        }
      }

      // Check Gender (Radio / Select)
      if (cleanMap['gender'] || cleanMap['sex']) {
        const genderVal = (cleanMap['gender'] || cleanMap['sex']).toLowerCase();
        if (desc.includes('gender') || desc.includes('sex') || desc.includes('ಲಿಂಗ')) {
          if (el instanceof HTMLSelectElement) {
            if (this.setSelectValue(el, genderVal)) filledCount++;
            continue;
          } else if (el instanceof HTMLInputElement && el.type === 'radio') {
            const rVal = (el.value || el.id || desc).toLowerCase();
            if ((genderVal.includes('female') && rVal.includes('female')) ||
                (genderVal.includes('male') && !genderVal.includes('female') && rVal.includes('male') && !rVal.includes('female'))) {
              if (this.setRadioOrCheck(el, true)) filledCount++;
              continue;
            }
          }
        }
      }

      // Check Address
      if (cleanMap['address']) {
        const addrVal = cleanMap['address'];
        if (desc.includes('address') || desc.includes('residential') || desc.includes('ವಿಳಾಸ')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, addrVal)) filledCount++;
            continue;
          }
        }
      }

      // Check District
      if (cleanMap['district']) {
        const distVal = cleanMap['district'];
        if (desc.includes('district') || desc.includes('ಜಿಲ್ಲೆ')) {
          if (el instanceof HTMLSelectElement) {
            if (this.setSelectValue(el, distVal)) filledCount++;
            continue;
          } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, distVal)) filledCount++;
            continue;
          }
        }
      }

      // Check PIN Code
      if (cleanMap['pin_code'] || cleanMap['pincode'] || cleanMap['zip']) {
        const pinVal = cleanMap['pin_code'] || cleanMap['pincode'] || cleanMap['zip'];
        if (desc.includes('pin') || desc.includes('postal') || desc.includes('zip') || desc.includes('ಪಿನ್')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, pinVal)) filledCount++;
            continue;
          }
        }
      }

      // Check ID Number / Aadhaar
      if (cleanMap['id_number'] || cleanMap['aadhaar'] || cleanMap['document_number']) {
        const idVal = cleanMap['id_number'] || cleanMap['aadhaar'] || cleanMap['document_number'];
        if (desc.includes('aadhaar') || desc.includes('uid') || desc.includes('id number') || desc.includes('doc number') || desc.includes('ಆಧಾರ್')) {
          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (this.setInputValue(el, idVal)) filledCount++;
            continue;
          }
        }
      }

      // Check Declaration Checkbox
      if (desc.includes('declaration') || desc.includes('agree') || desc.includes('terms') || desc.includes('ಷರತ್ತು')) {
        if (el instanceof HTMLInputElement && el.type === 'checkbox') {
          if (this.setRadioOrCheck(el, true)) filledCount++;
          continue;
        }
      }
    }

    return filledCount;
  }

  /**
   * Safe entrypoint to execute a single task step on a target DOM element
   */
  public static async executeStep(step: TaskStep): Promise<{ success: boolean; message: string }> {
    if (!step.elementId) {
      return { success: false, message: 'No target element ID specified.' };
    }

    const success = await this.executeAction({
      type: step.action,
      targetId: step.elementId,
      value: step.value as any
    });

    return {
      success,
      message: success ? `Populated field "${step.elementLabel}".` : `Could not populate field "${step.elementLabel}".`
    };
  }

  /**
   * Draws a glowing high-visibility focus ring around the currently focused field
   */
  public static highlightElement(el: HTMLElement) {
    this.clearHighlight();

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });

    el.dataset.relayOrigBoxShadow = el.style.boxShadow;
    el.dataset.relayOrigTransition = el.style.transition;
    el.dataset.relayOrigOutline = el.style.outline;

    el.style.transition = 'box-shadow 0.3s ease, outline 0.3s ease';
    el.style.boxShadow = '0 0 0 4px #10b981, 0 0 20px rgba(16,185,129,0.5)';
    el.style.outline = '2px solid #10b981';

    this.currentHighlightedEl = el;

    setTimeout(() => {
      if (this.currentHighlightedEl === el) {
        this.clearHighlight();
      }
    }, 3000);
  }

  public static clearHighlight() {
    const el = this.currentHighlightedEl;
    if (!el) return;

    el.style.boxShadow = el.dataset.relayOrigBoxShadow ?? '';
    el.style.transition = el.dataset.relayOrigTransition ?? '';
    el.style.outline = el.dataset.relayOrigOutline ?? '';

    delete el.dataset.relayOrigBoxShadow;
    delete el.dataset.relayOrigTransition;
    delete el.dataset.relayOrigOutline;

    this.currentHighlightedEl = null;
  }
}
