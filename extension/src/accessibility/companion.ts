/**
 * Relay Accessibility Companion
 * Screen reader announcer, high contrast mode, large text, and focus indicators.
 */

import { PageAnalysisResult, PageHeading, AnalyzedElement } from '@relay/shared-types';
import { SpeechEngine } from '../speech/speech_engine';

export class AccessibilityCompanion {
  private static liveRegion: HTMLElement | null = null;
  private static highContrastStyleEl: HTMLStyleElement | null = null;
  private static largeTextStyleEl: HTMLStyleElement | null = null;

  /**
   * Initializes hidden ARIA live region for screen readers
   */
  public static initLiveRegion() {
    if (!this.liveRegion) {
      this.liveRegion = document.createElement('div');
      this.liveRegion.id = 'relay-live-announcer';
      this.liveRegion.setAttribute('aria-live', 'polite');
      this.liveRegion.setAttribute('aria-atomic', 'true');
      this.liveRegion.style.position = 'absolute';
      this.liveRegion.style.width = '1px';
      this.liveRegion.style.height = '1px';
      this.liveRegion.style.padding = '0';
      this.liveRegion.style.margin = '-1px';
      this.liveRegion.style.overflow = 'hidden';
      this.liveRegion.style.clip = 'rect(0, 0, 0, 0)';
      this.liveRegion.style.whiteSpace = 'nowrap';
      this.liveRegion.style.border = '0';
      document.body.appendChild(this.liveRegion);
    }
  }

  /**
   * Announces an update to screen readers
   */
  public static announce(message: string) {
    this.initLiveRegion();
    if (this.liveRegion) {
      this.liveRegion.textContent = '';
      setTimeout(() => {
        if (this.liveRegion) this.liveRegion.textContent = message;
      }, 50);
    }
  }

  /**
   * Reads page outline and structure through TTS
   */
  public static async readPage(analysis: PageAnalysisResult, language: 'en-IN' | 'kn-IN' = 'en-IN'): Promise<void> {
    if (language === 'kn-IN' && analysis.kannadaSummary) {
      await SpeechEngine.speak(analysis.kannadaSummary, 'kn-IN');
    } else {
      await SpeechEngine.speak(analysis.summary, 'en-IN');
    }

    if (analysis.instructions.length > 0) {
      const instr = language === 'kn-IN' ? 'ಮುಖ್ಯ ಸೂಚನೆಗಳು:' : 'Important instructions:';
      await SpeechEngine.speak(`${instr} ${analysis.instructions.join('. ')}`, language);
    }
  }

  /**
   * Reads page headings in order
   */
  public static async readHeadings(headings: PageHeading[], language: 'en-IN' | 'kn-IN' = 'en-IN'): Promise<void> {
    if (headings.length === 0) {
      const msg = language === 'kn-IN' ? 'ಯಾವುದೇ ಶೀರ್ಷಿಕೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.' : 'No headings found on this page.';
      await SpeechEngine.speak(msg, language);
      return;
    }

    const header = language === 'kn-IN' 
      ? `ಪುಟದಲ್ಲಿ ${headings.length} ಶೀರ್ಷಿಕೆಗಳಿವೆ:` 
      : `Found ${headings.length} headings on this page:`;
    await SpeechEngine.speak(header, language);

    for (const h of headings) {
      await SpeechEngine.speak(`Level ${h.level}: ${h.text}`, language);
    }
  }

  /**
   * Toggles High Contrast CSS filter / theme
   */
  public static toggleHighContrast(enable: boolean) {
    if (enable) {
      if (!this.highContrastStyleEl) {
        this.highContrastStyleEl = document.createElement('style');
        this.highContrastStyleEl.id = 'relay-high-contrast-mode';
        this.highContrastStyleEl.innerHTML = `
          body {
            filter: contrast(150%) brightness(105%) !important;
          }
          input, select, textarea, button {
            border: 2px solid #000000 !important;
            font-weight: 600 !important;
          }
          [data-relay-id] {
            outline: 2px dashed #f59e0b !important;
          }
        `;
        document.head.appendChild(this.highContrastStyleEl);
      }
    } else {
      if (this.highContrastStyleEl) {
        this.highContrastStyleEl.remove();
        this.highContrastStyleEl = null;
      }
    }
  }

  /**
   * Toggles Large Text Mode
   */
  public static toggleLargeText(enable: boolean) {
    if (enable) {
      if (!this.largeTextStyleEl) {
        this.largeTextStyleEl = document.createElement('style');
        this.largeTextStyleEl.id = 'relay-large-text-mode';
        this.largeTextStyleEl.innerHTML = `
          p, span, label, input, select, textarea, button, a {
            font-size: 1.15em !important;
            line-height: 1.6 !important;
          }
          h1 { font-size: 2.2em !important; }
          h2 { font-size: 1.8em !important; }
          h3 { font-size: 1.5em !important; }
        `;
        document.head.appendChild(this.largeTextStyleEl);
      }
    } else {
      if (this.largeTextStyleEl) {
        this.largeTextStyleEl.remove();
        this.largeTextStyleEl = null;
      }
    }
  }
}
