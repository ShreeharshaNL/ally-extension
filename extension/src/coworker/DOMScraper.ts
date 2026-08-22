export interface FormFieldSchema {
  id: string;
  label: string;
  type: string;
  required: boolean;
}

export class DOMScraper {
  /**
   * Dynamically scrapes the active DOM to find interactive input fields.
   * Returns a clean structured schema.
   */
  public static scrapeActiveForm(): FormFieldSchema[] {
    const fields: FormFieldSchema[] = [];
    const selector = 'input, select, textarea, [role="checkbox"], [role="radio"]';
    const elements = document.querySelectorAll<HTMLElement>(selector);

    elements.forEach((el) => {
      // Exclude hidden, buttons, or display elements
      if (!this.isVisible(el)) return;
      const tag = el.tagName.toLowerCase();
      const typeAttr = el.getAttribute('type') || '';
      if (tag === 'input' && ['button', 'submit', 'hidden', 'image'].includes(typeAttr)) {
        return;
      }

      // Compute label or accessible name
      const label = this.computeLabel(el);
      const id = el.getAttribute('data-relay-id') || el.id || '';
      if (!id) return; // Must have an ID for matching

      const isRequired = el.hasAttribute('required') || el.getAttribute('aria-required') === 'true';

      fields.push({
        id,
        label: label || id,
        type: el.tagName.toLowerCase() === 'select' ? 'select' : (typeAttr || 'text'),
        required: isRequired
      });
    });

    return fields;
  }

  private static isVisible(el: HTMLElement): boolean {
    const style = window.getComputedStyle(el);
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0' &&
      el.offsetWidth > 0 &&
      el.offsetHeight > 0
    );
  }

  private static computeLabel(el: HTMLElement): string {
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel) return ariaLabel.trim();

    const ariaLabelledBy = el.getAttribute('aria-labelledby');
    if (ariaLabelledBy) {
      const target = document.getElementById(ariaLabelledBy);
      if (target && target.textContent) return target.textContent.trim();
    }

    if (el.id) {
      const associatedLabel = document.querySelector(`label[for="${el.id}"]`);
      if (associatedLabel && associatedLabel.textContent) {
        return associatedLabel.textContent.trim();
      }
    }

    const parentLabel = el.closest('label');
    if (parentLabel && parentLabel.textContent) {
      return parentLabel.textContent.replace(el.textContent || '', '').trim();
    }

    const placeholder = el.getAttribute('placeholder');
    if (placeholder) return placeholder.trim();

    const name = el.getAttribute('name');
    if (name) return name.trim();

    return '';
  }
}
