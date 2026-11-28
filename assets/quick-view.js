/**
 * FLYER — quick view. <fl-quick-view> wraps the <dialog data-quick-view>
 * printed by snippets/quick-view-dialog.liquid. Any [data-quick-view-open]
 * with a data-handle fetches /products/<handle>?section_id=quick-view and
 * shows its .fl-qv block. The cart drawer intercepts the [data-quick-add]
 * form inside; on fl:cart:change the dialog closes.
 */
class FlQuickView extends HTMLElement {
  connectedCallback() {
    // Listeners set here are removed together on disconnect, so a
    // re-inserted element never stacks a second copy of them.
    if (this.flListeners) this.flListeners.abort();
    this.flListeners = new AbortController();
    this.flSignal = this.flListeners.signal;
    this.dialog = this.querySelector('[data-quick-view]');
    this.content = this.querySelector('[data-quick-view-content]');
    this.loading = this.querySelector('[data-quick-view-loading]');
    this.root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
    this.opener = null;
    if (!this.dialog || typeof this.dialog.showModal !== 'function') return;

    this._onDocClick = (event) => {
      const trigger = event.target.closest('[data-quick-view-open]');
      if (trigger) {
        event.preventDefault();
        this.open(trigger);
        return;
      }
      if (event.target.closest('[data-quick-view-close]')) {
        this.close();
        return;
      }
      // Click on the backdrop: the dialog itself is the target, not a child.
      if (event.target === this.dialog) this.close();
    };
    document.addEventListener('click', this._onDocClick, { signal: this.flSignal });

    this._onCartChange = () => {
      if (this.dialog.open) this.close();
    };
    document.addEventListener('fl:cart:change', this._onCartChange, { signal: this.flSignal });

    // Variant change: clone the <template data-qv-price-for> that
    // sections/quick-view.liquid rendered from snippets/price.liquid for that
    // variant. Rebuilding the price here used to drop the currency code, the
    // struck-through compare price and its screen reader labels. The
    // [data-qv-price] region is aria-live, so the new price is announced.
    this._onVariantChange = (event) => {
      const radio = event.target.closest('[data-qv-option]');
      if (!radio) return;
      const block = radio.closest('[data-qv]');
      if (!block) return;
      const variants = this.readVariants(block);
      const selected = Array.from(block.querySelectorAll('[data-qv-option]:checked')).map((input) => input.value);
      const variant = variants.find((v) => v.options.every((value, i) => value === selected[i])) || null;
      // shopify:product:select from the quick view's product element.
      if (window.flEvents) {
        const names = Array.from(block.querySelectorAll('[data-option-name]')).map((fieldset) => fieldset.dataset.optionName);
        window.flEvents
          .productSelect(
            block,
            { id: block.dataset.productId, title: block.dataset.productTitle, handle: block.dataset.productHandle },
            selected.map((value, i) => ({ name: names[i] || '', value: value }))
          )
          .resolveWith(variant);
      }
      const idInput = block.querySelector('[data-qv-variant-id]');
      const submit = block.querySelector('.fl-qv__submit');
      if (idInput && variant && idInput.value !== String(variant.id)) {
        idInput.value = variant.id;
        // Shop Pay Installments and other listeners follow the form's id field.
        idInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (submit) {
        const available = Boolean(variant && variant.available);
        submit.disabled = !available;
        submit.textContent = available ? this.dataset.addLabel || submit.textContent : this.dataset.soldOutLabel || submit.textContent;
      }
      // Each choice says again whether it can be bought with the others picked.
      block.querySelectorAll('[data-qv-option]').forEach((input) => {
        const index = Number(input.dataset.qvOption);
        const buyable = variants.some(
          (v) => v.available && v.options[index] === input.value && v.options.every((value, j) => j === index || value === selected[j])
        );
        const label = block.querySelector('label[for="' + input.id + '"]');
        if (!label) return;
        label.classList.toggle('is-unavailable', !buyable);
        let note = label.querySelector('.fl-qv__soldout');
        if (!buyable && !note) {
          note = document.createElement('span');
          note.className = 'visually-hidden fl-qv__soldout';
          note.textContent = ', ' + (this.dataset.soldOutLabel || '');
          label.appendChild(note);
        } else if (buyable && note) {
          note.remove();
        }
      });
      if (!variant) return;
      const price = block.querySelector('[data-qv-price]');
      const template = Array.from(block.querySelectorAll('template[data-qv-price-for]')).find(
        (tpl) => tpl.getAttribute('data-qv-price-for') === String(variant.id)
      );
      if (price && template) price.replaceChildren(template.content.cloneNode(true));
    };
    this.addEventListener('change', this._onVariantChange, { signal: this.flSignal });

    // Thumbnails: the chosen image goes into the main frame.
    this._onThumb = (event) => {
      const thumb = event.target.closest('[data-qv-thumb]');
      if (!thumb) return;
      const block = thumb.closest('[data-qv]');
      const main = block && block.querySelector('.fl-qv__main-img');
      if (!main) return;
      main.src = thumb.dataset.src;
      main.srcset = thumb.dataset.srcset;
      main.alt = thumb.dataset.alt || '';
      block.querySelectorAll('[data-qv-thumb]').forEach((other) => {
        other.setAttribute('aria-pressed', other === thumb ? 'true' : 'false');
      });
    };
    this.addEventListener('click', this._onThumb, { signal: this.flSignal });

    // ESC closes natively; restore focus and clear the body on close.
    this._onClose = () => {
      if (window.flHistory) window.flHistory.close('quick-view');
      this.content.querySelectorAll('.fl-qv').forEach((el) => el.remove());
      if (this.opener && document.contains(this.opener)) this.opener.focus();
      this.opener = null;
    };
    this.dialog.addEventListener('close', this._onClose, { signal: this.flSignal });
  }

  disconnectedCallback() {

    if (this.flListeners) this.flListeners.abort();
    document.removeEventListener('click', this._onDocClick);
    document.removeEventListener('fl:cart:change', this._onCartChange);
    this.removeEventListener('change', this._onVariantChange);
    this.removeEventListener('click', this._onThumb);
    if (this.dialog) this.dialog.removeEventListener('close', this._onClose);
  }

  async open(trigger) {
    const handle = trigger.getAttribute('data-handle');
    if (!handle) return;
    this.opener = trigger;
    this.content.querySelectorAll('.fl-qv').forEach((el) => el.remove());
    this.dialog.setAttribute('aria-busy', 'true');
    if (this.loading) this.loading.hidden = false;
    if (!this.dialog.open) {
      this.dialog.showModal();
      // Back closes the quick view and leaves the visitor on the list.
      if (window.flHistory) window.flHistory.open('quick-view', () => this.close());
    }

    try {
      const url = this.root + 'products/' + encodeURIComponent(handle) + '?section_id=quick-view';
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const block = doc.querySelector('.fl-qv');
      if (!block) throw new Error('no-content');
      this.content.appendChild(block);
      const title = block.querySelector('[data-qv-title]');
      // preventScroll: without it the browser scrolls the dialog down to the
      // heading, dragging the close button out of view before the shopper
      // touches anything.
      if (title) title.focus({ preventScroll: true });
    } catch (e) {
      // Fall back to the product page rather than an empty box.
      this.close();
      window.location.href = this.root + 'products/' + encodeURIComponent(handle);
      return;
    } finally {
      this.dialog.removeAttribute('aria-busy');
      if (this.loading) this.loading.hidden = true;
    }
  }

  close() {
    if (this.dialog.open) this.dialog.close();
  }

  readVariants(block) {
    const node = block.querySelector('[data-qv-variants]');
    if (!node) return [];
    try {
      return JSON.parse(node.textContent);
    } catch (error) {
      return [];
    }
  }
}

if (!customElements.get('fl-quick-view')) customElements.define('fl-quick-view', FlQuickView);
