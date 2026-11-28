/**
 * Filters and sorting toolbar (snippets/facets-toolbar.liquid), shared by the
 * collection page and the search results page.
 *
 * This behaviour used to live in the collection section's {% javascript %}
 * block, and Shopify only loads a section's JavaScript on the pages that
 * render that section: on /search, which renders the search section, the
 * element was never defined and a facet or a sort did nothing (1.8.17).
 * It is an asset now, loaded by the snippet itself, so it ships wherever the
 * toolbar is rendered and nowhere else.
 */
class FlCollectionFilters extends HTMLElement {
  connectedCallback() {
    // Listeners set here are removed together on disconnect, so a
    // re-inserted element never stacks a second copy of them.
    if (this.flListeners) this.flListeners.abort();
    this.flListeners = new AbortController();
    this.flSignal = this.flListeners.signal;
    this.form = this.querySelector('[data-filter-form]');
    this.drawer = this.querySelector('[data-facets-drawer]');
    this.facets = Array.from(this.querySelectorAll('[data-facet]'));
    this.mq = window.matchMedia('(min-width: 750px)');

    this.onMqChange = this.syncLayout.bind(this);
    this.onDocClick = this.handleDocClick.bind(this);
    this.onKeydown = this.handleKeydown.bind(this);
    this.onSubmit = this.handleSubmit.bind(this);

    // Nothing is sent when a box is ticked, a sort is chosen or focus leaves a
    // price field (WCAG 3.2.2): the visitor applies the choice with the Apply
    // button of the filter or of the sort, a real submit button.
    if (this.form) this.form.addEventListener('submit', this.onSubmit, { signal: this.flSignal });

    this.facets.forEach((facet) => {
      facet.addEventListener('toggle', () => {
        if (!facet.open) return;
        this.facets.forEach((other) => {
          if (other !== facet) other.open = false;
        });
      }, { signal: this.flSignal });
    });

    document.addEventListener('click', this.onDocClick, { signal: this.flSignal });
    this.addEventListener('keydown', this.onKeydown, { signal: this.flSignal });
    if (this.mq.addEventListener) this.mq.addEventListener('change', this.onMqChange, { signal: this.flSignal });

    // Phones: the facets open as a full-screen sheet. Its bottom button applies
    // every choice at once and says how many results that gives, recounted by
    // the section itself after each change, before anything is applied.
    this.showButton = this.querySelector('[data-facets-show]');
    this.onSheetChange = this.handleSheetChange.bind(this);
    this.onDrawerToggle = this.handleDrawerToggle.bind(this);
    this.onPageShow = this.clearLoading.bind(this);
    if (this.form) this.form.addEventListener('change', this.onSheetChange, { signal: this.flSignal });
    if (this.drawer) this.drawer.addEventListener('toggle', this.onDrawerToggle, { signal: this.flSignal });
    const close = this.querySelector('[data-facets-close]');
    if (close) close.addEventListener('click', () => this.closeSheet(), { signal: this.flSignal });
    // Back from the next page (bfcache): the grid is shown at full strength.
    window.addEventListener('pageshow', this.onPageShow, { signal: this.flSignal });

    // The Filters button stays in reach while the grid scrolls: once the
    // toolbar has left the screen, a floating copy opens the same sheet.
    this.floatButton = this.querySelector('[data-facets-float]');
    if (this.floatButton && this.drawer && 'IntersectionObserver' in window) {
      this.floatButton.addEventListener('click', () => {
        this.drawer.setAttribute('open', '');
      }, { signal: this.flSignal });
      this.observer = new IntersectionObserver((entries) => {
        this.toolbarVisible = entries[0].isIntersecting;
        this.syncFloat();
      });
      this.observer.observe(this.form);
    }

    this.syncLayout();
  }

  disconnectedCallback() {

    if (this.flListeners) this.flListeners.abort();
    document.removeEventListener('click', this.onDocClick);
    if (this.form) this.form.removeEventListener('submit', this.onSubmit);
    if (this.form) this.form.removeEventListener('change', this.onSheetChange);
    if (this.drawer) this.drawer.removeEventListener('toggle', this.onDrawerToggle);
    window.removeEventListener('pageshow', this.onPageShow);
    if (this.mq && this.mq.removeEventListener) this.mq.removeEventListener('change', this.onMqChange);
    if (this.observer) this.observer.disconnect();
    if (this.countController) this.countController.abort();
    document.documentElement.classList.remove('fl-facets-sheet-open');
  }

  isSheet() {
    return Boolean(this.drawer) && !this.drawer.classList.contains('fl-toolbar__drawer--inline');
  }

  syncFloat() {
    if (!this.floatButton) return;
    const show = !this.mq.matches && this.toolbarVisible === false && !(this.drawer && this.drawer.open);
    this.floatButton.hidden = !show;
  }

  handleDrawerToggle() {
    const open = this.isSheet() && this.drawer.open;
    // The page under the sheet does not scroll with it.
    document.documentElement.classList.toggle('fl-facets-sheet-open', open);
    this.syncFloat();
    if (open) {
      const first = this.drawer.querySelector('.fl-facets__first, .fl-facet > summary');
      if (first) first.focus({ preventScroll: true });
    }
  }

  closeSheet() {
    if (!this.drawer) return;
    this.drawer.removeAttribute('open');
    const toggle = this.drawer.querySelector('summary');
    if (toggle) toggle.focus();
  }

  handleSheetChange(event) {
    if (!this.isSheet() || !this.showButton) return;
    if (event.target && event.target.name === 'sort_by') return;
    clearTimeout(this.countTimer);
    this.countTimer = setTimeout(() => this.recount(), 300);
  }

  async recount() {
    const sectionId = this.dataset.sectionId;
    if (!sectionId || !this.form) return;
    if (this.countController) this.countController.abort();
    this.countController = new AbortController();
    const url = this.targetUrl();
    url.searchParams.set('section_id', sectionId);
    this.showButton.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(url.toString(), { signal: this.countController.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const fresh = doc.querySelector('[data-results-count]');
      if (!fresh) return;
      const count = Number(fresh.getAttribute('data-results-count')) || 0;
      // The plural form follows the page's language (French: 0 and 1 are "one").
      const form = new Intl.PluralRules(document.documentElement.lang || 'en').select(count);
      const template = form === 'one' ? this.dataset.showOne : this.dataset.showOther;
      if (template) this.showButton.textContent = template.replace('[count]', count);
    } catch (error) {
      // The button keeps its previous count and still applies the choice.
      if (error && error.name === 'AbortError') return;
    } finally {
      this.showButton.removeAttribute('aria-busy');
    }
  }

  setLoading() {
    // The choice is acknowledged at once: the grid dims while the next page
    // loads, and the toolbar says it is busy.
    const grids = document.querySelectorAll('.fl-product-grid');
    for (const grid of grids) {
      grid.classList.add('is-loading');
      grid.setAttribute('aria-busy', 'true');
    }
    if (this.form) this.form.classList.add('is-loading');
  }

  clearLoading() {
    const grids = document.querySelectorAll('.fl-product-grid.is-loading');
    for (const grid of grids) {
      grid.classList.remove('is-loading');
      grid.removeAttribute('aria-busy');
    }
    if (this.form) this.form.classList.remove('is-loading');
  }

  syncLayout() {
    if (!this.drawer) return;
    if (this.mq.matches) {
      this.drawer.setAttribute('open', '');
      this.drawer.classList.add('fl-toolbar__drawer--inline');
      document.documentElement.classList.remove('fl-facets-sheet-open');
    } else {
      this.drawer.classList.remove('fl-toolbar__drawer--inline');
      this.drawer.removeAttribute('open');
    }
    this.syncFloat();
  }

  handleSubmit(event) {
    this.clampPriceInputs();
    if (!this.form.checkValidity()) {
      event.preventDefault();
      // A field that constraint validation rejects would silently block
      // requestSubmit(), and the browser cannot show its bubble inside a
      // closed <details>. Open the offending facet (and the mobile
      // drawer) first so the native message is actually visible.
      const invalid = this.form.querySelector(':invalid');
      if (invalid) {
        if (this.drawer && this.drawer.contains(invalid)) this.drawer.setAttribute('open', '');
        const facet = invalid.closest('[data-facet]');
        if (facet) facet.open = true;
      }
      this.form.reportValidity();
      return;
    }
    this.setLoading();
    // shopify:collection:update (collection) or shopify:search:update (search
    // results), from the form, before the next page: its promise resolves with
    // the number of results, counted by the section, then the page follows.
    if (!window.flEvents || !this.dataset.sectionId) return;
    event.preventDefault();
    const url = this.targetUrl(event.submitter);
    const isSearch = url.searchParams.has('q');
    const update = isSearch
      ? window.flEvents.searchUpdate(this.form, url.searchParams.get('q'), url.searchParams)
      : window.flEvents.collectionUpdate(
          this.form,
          {
            id: this.dataset.collectionId || null,
            handle: this.dataset.collectionHandle || '',
            productsCount: Number(this.dataset.resultsCount) || 0
          },
          url.searchParams
        );
    (async () => {
      try {
        update.resolveWith(await this.countAt(url));
      } catch (error) {
        update.reject(error);
      } finally {
        window.location.assign(url.pathname + url.search);
      }
    })();
  }

  targetUrl(submitter) {
    const url = new URL(this.form.action, window.location.origin);
    let data;
    try {
      data = new FormData(this.form, submitter || undefined);
    } catch (error) {
      data = new FormData(this.form);
    }
    data.forEach((value, key) => {
      if (value !== '') url.searchParams.append(key, value);
    });
    return url;
  }

  async countAt(url) {
    const fetchUrl = new URL(url);
    fetchUrl.searchParams.set('section_id', this.dataset.sectionId);
    const response = await fetch(fetchUrl.toString());
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const fresh = doc.querySelector('[data-results-count]');
    return fresh ? Number(fresh.getAttribute('data-results-count')) || 0 : 0;
  }

  clampPriceInputs() {
    // Out-of-range or off-step price values (e.g. 99 when max is 32, or
    // 14.999) must not veto an unrelated filter/sort submit: clamp them
    // to the input bounds and round to the step instead. Shopify clamps
    // price filters server-side anyway, so this never changes results.
    const inputs = this.form.querySelectorAll('.fl-facet__price-input');
    inputs.forEach((input) => {
      if (input.value === '') return;
      let value = Number(input.value);
      if (Number.isNaN(value)) return;
      const min = Number(input.min);
      const max = Number(input.max);
      if (input.min !== '' && !Number.isNaN(min)) value = Math.max(value, min);
      if (input.max !== '' && !Number.isNaN(max)) value = Math.min(value, max);
      // Rounded to the field's own step: the number of decimals follows the
      // step the template sets, never a fixed two.
      const step = Number(input.step);
      if (step > 0) {
        const factor = Math.round(1 / step);
        value = factor > 0 ? Math.round(value * factor) / factor : value;
      }
      input.value = String(value);
      // A message left by an earlier attempt no longer applies to this value.
      if (input.hasAttribute('data-fl-validity')) {
        input.setCustomValidity('');
        input.removeAttribute('data-fl-validity');
      }
    });
  }

  handleDocClick(event) {
    if (this.contains(event.target)) return;
    this.closeFacets();
    if (this.drawer && !this.drawer.classList.contains('fl-toolbar__drawer--inline')) {
      this.drawer.removeAttribute('open');
    }
  }

  handleKeydown(event) {
    if (event.key === 'Tab' && this.isSheet() && this.drawer.open) {
      const sheet = this.drawer.querySelector('.fl-toolbar__facets');
      const focusable = sheet
        ? Array.from(sheet.querySelectorAll('summary, button:not([disabled]), input:not([disabled]), select, a[href]')).filter((el) => el.offsetParent !== null)
        : [];
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (event.key !== 'Escape') return;
    const openFacet = this.facets.find((facet) => facet.open);
    if (openFacet) {
      openFacet.open = false;
      const summary = openFacet.querySelector('summary');
      if (summary) summary.focus();
      return;
    }
    if (this.drawer && this.drawer.open && !this.drawer.classList.contains('fl-toolbar__drawer--inline')) {
      this.drawer.removeAttribute('open');
      const toggle = this.drawer.querySelector('summary');
      if (toggle) toggle.focus();
    }
  }

  closeFacets() {
    this.facets.forEach((facet) => {
      facet.open = false;
    });
  }
}

if (!customElements.get('fl-collection-filters')) {
  customElements.define('fl-collection-filters', FlCollectionFilters);
}
