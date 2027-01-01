import type { GlobeLocation } from '../../lib/globeStories';

let bound = false;

function replayAttribute(element: HTMLElement, attr: string) {
  element.removeAttribute(attr);
  void element.offsetWidth;
  element.setAttribute(attr, 'true');
}

function showDispatch(root: HTMLElement, slug: string | null, animate = false) {
  const dispatches = [...root.querySelectorAll<HTMLElement>('[data-dispatch]')].filter(item => item.dataset.outOfPeriod !== 'true');
  const article = dispatches.find(item => item.dataset.dispatch === slug)
    ?? dispatches.find(item => item.closest<HTMLElement>('[data-location-panel]')?.dataset.locationPanel === root.dataset.initial)
    ?? dispatches[0];
  if (!article) return;
  const panel = article.closest<HTMLElement>('[data-location-panel]')!;
  const index = panel.dataset.locationPanel!;
  const panelChanged = root.dataset.selected !== index;
  const previousSlug = root.querySelector<HTMLElement>('[data-location-panel]:not([hidden]) [data-dispatch]:not([hidden])')?.dataset.dispatch;
  const articleChanged = previousSlug !== article.dataset.dispatch;
  root.dataset.selected = index;
  for (const item of root.querySelectorAll<HTMLElement>('[data-location-panel]')) {
    item.hidden = item !== panel;
    if (item !== panel) item.removeAttribute('data-panel-entering');
  }
  for (const item of dispatches) {
    item.hidden = item !== article;
    if (item !== article) item.removeAttribute('data-dispatch-entering');
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-select-location],[data-map-location],[data-story]')) {
    const selected = button.dataset.story ? button.dataset.story === article.dataset.dispatch
      : (button.dataset.selectLocation ?? button.dataset.mapLocation) === index;
    button.setAttribute('aria-pressed', String(selected));
    // A busy place has dozens of dispatches in one scrolling row; keep the current one visible.
    const row = selected && button.closest<HTMLElement>('.story-switch');
    if (row) row.scrollLeft = button.offsetLeft - row.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
  }
  if (animate) {
    if (panelChanged) replayAttribute(panel, 'data-panel-entering');
    if (articleChanged || panelChanged) replayAttribute(article, 'data-dispatch-entering');
  }
  root.dispatchEvent(new CustomEvent('globe-location-changed', { detail: { animate } }));
  return article.dataset.dispatch;
}

function bindLocationRail(root: HTMLElement, signal: AbortSignal) {
  const rail = root.querySelector<HTMLElement>('.location-scroll');
  const previous = root.querySelector<HTMLButtonElement>('[data-location-step="-1"]');
  const next = root.querySelector<HTMLButtonElement>('[data-location-step="1"]');
  if (!rail || !previous || !next) return () => {};
  const behavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' as const : 'smooth' as const;
  const update = () => {
    if (signal.aborted) return;
    const end = Math.max(0, rail.scrollWidth - rail.clientWidth);
    previous.disabled = rail.scrollLeft <= 1;
    next.disabled = rail.scrollLeft >= end - 1;
  };
  const reveal = (animate = false) => {
    const selected = rail.querySelector<HTMLElement>('[aria-pressed="true"]:not([hidden])');
    if (selected) {
      const view = rail.getBoundingClientRect();
      const item = selected.getBoundingClientRect();
      const delta = item.left < view.left + 6 ? item.left - view.left - 6
        : item.right > view.right - 6 ? item.right - view.right + 6 : 0;
      if (delta) rail.scrollBy({ left: delta, behavior: animate ? behavior() : 'instant' });
    }
    update();
  };
  for (const button of [previous, next]) button.addEventListener('click', () => {
    rail.scrollBy({ left: Number(button.dataset.locationStep) * Math.max(120, rail.clientWidth * .75), behavior: behavior() });
  }, { signal });
  rail.addEventListener('scroll', update, { signal, passive: true });
  rail.addEventListener('keydown', event => {
    if (event.target !== rail || !['Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    rail.scrollTo({ left: event.key === 'Home' ? 0 : rail.scrollWidth, behavior: behavior() });
  }, { signal });
  root.addEventListener('globe-location-changed', event => reveal((event as CustomEvent<{ animate: boolean }>).detail.animate), { signal });
  root.addEventListener('globe-period-change', () => reveal(), { signal });
  const observer = new ResizeObserver(() => reveal());
  observer.observe(rail);
  update();
  return () => observer.disconnect();
}

export function initCinematicGlobe() {
  if (bound) return;
  bound = true;
  let activeRoot: HTMLElement | null = null;
  let cleanup: (() => void) | undefined;
  let cleanupRail: (() => void) | undefined;
  let listeners: AbortController | undefined;
  const stop = () => {
    listeners?.abort();
    cleanup?.();
    cleanupRail?.();
    cleanup = undefined;
    cleanupRail = undefined;
    activeRoot = null;
  };
  const start = async () => {
    const root = document.querySelector<HTMLElement>('#cinematic-globe');
    if (!root || root === activeRoot) return;
    stop();
    activeRoot = root;
    listeners = new AbortController();
    const { signal } = listeners;
    cleanupRail = bindLocationRail(root, signal);
    const data: GlobeLocation[] = JSON.parse(root.querySelector('[data-globe-data]')!.textContent!);
    const setPeriod = (period: string, updateUrl = false) => {
      const latest = period === '48h';
      root.dataset.period = latest ? '48h' : '14d';
      const cutoff = Date.now() - (latest ? 2 : 14) * 86_400_000;
      const active: number[] = [];
      let stories = 0;
      const selectedSlug = root.querySelector<HTMLElement>('[data-dispatch]:not([hidden])')?.dataset.dispatch;
      data.forEach((group, index) => {
        const available = new Set(group.stories.filter(story => Date.parse(story.publishedAt) >= cutoff).map(story => story.slug));
        stories += available.size;
        if (available.size) active.push(index);
        const panel = root.querySelector<HTMLElement>(`[data-location-panel="${index}"]`)!;
        panel.hidden = true;
        panel.querySelectorAll<HTMLElement>('[data-dispatch]').forEach(item => {
          item.dataset.outOfPeriod = String(!available.has(item.dataset.dispatch!));
          item.hidden = true;
        });
        panel.querySelectorAll<HTMLElement>('[data-story]').forEach(item => { item.hidden = !available.has(item.dataset.story!); });
        root.querySelector<HTMLElement>(`[data-select-location="${index}"]`)!.hidden = !available.size;
      });
      root.dataset.activeLocations = JSON.stringify(active);
      const empty = root.querySelector<HTMLElement>('[data-period-empty]');
      if (empty) empty.hidden = active.length > 0;
      root.querySelectorAll<HTMLElement>('[data-globe-period]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.globePeriod === root.dataset.period)));
      const count = root.querySelector<HTMLElement>('.location-count');
      const cities = active.filter(index => data[index].location.precision !== 'country').length;
      if (count) count.textContent = `${cities} city pins · ${stories} dispatches`;
      const countries = root.querySelector<HTMLElement>('[data-country-count]');
      if (countries) countries.textContent = `· ${active.length - cities} countries`;
      const countryReports = root.querySelector<HTMLElement>('.country-reports');
      if (countryReports) countryReports.hidden = active.length === cities;
      const wanted = updateUrl ? selectedSlug : (new URL(location.href).searchParams.get('dispatch') ?? selectedSlug);
      const selected = showDispatch(root, wanted ?? null, false);
      if (!selected) root.dataset.selected = '-1';
      root.dispatchEvent(new Event('globe-period-change'));
      if (updateUrl) {
        const url = new URL(location.href);
        url.searchParams.set('period', root.dataset.period!);
        if (selected) url.searchParams.set('dispatch', selected);
        else url.searchParams.delete('dispatch');
        history.replaceState(history.state, '', url);
      }
    };
    setPeriod(new URL(location.href).searchParams.get('period') ?? '14d');
    root.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLElement>('[data-globe-period]');
      if (button) setPeriod(button.dataset.globePeriod!, true);
    }, { signal });
    root.dataset.state = 'loading';
    const displaySlug = (slug: string) => {
      delete root.dataset.opening;
      showDispatch(root, slug, true);
      const url = new URL(location.href);
      url.searchParams.set('dispatch', slug);
      history.replaceState(history.state, '', url);
    };
    const selectSlug = (slug: string) => {
      const index = data.findIndex(group => group.stories.some(story => story.slug === slug));
      if (index < 0) return;
      if (root.dataset.state === 'ready') root.dispatchEvent(new CustomEvent('globe-focus-request', { detail: { index, slug } }));
      else displaySlug(slug);
    };
    root.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLElement>('[data-select-location],[data-map-location],[data-story]');
      if (!button) return;
      const index = Number(button.dataset.selectLocation ?? button.dataset.mapLocation);
      const slug = button.dataset.story ?? root.querySelector<HTMLElement>(`[data-location-panel="${index}"] [data-dispatch]`)?.dataset.dispatch;
      if (slug) selectSlug(slug);
    }, { signal });
    root.addEventListener('globe-pin-select', event => {
      const index = (event as CustomEvent<{ index: number }>).detail?.index;
      const slug = root.querySelector<HTMLElement>(`[data-location-panel="${index}"] [data-dispatch]`)?.dataset.dispatch;
      if (slug) selectSlug(slug);
    }, { signal });
    try {
      const { mountCinematicGlobe } = await import('./CinematicGlobe');
      if (signal.aborted || !root.isConnected) return;
      cleanup = mountCinematicGlobe(root, data, displaySlug);
    } catch (error) {
      console.error('Failed to mount CinematicGlobe:', error);
      if (!signal.aborted) root.dataset.state = 'fallback';
    }
  };
  document.addEventListener('astro:page-load', start);
  document.addEventListener('astro:before-swap', event => {
    stop();
    const incoming = event.newDocument.querySelector<HTMLElement>('#cinematic-globe');
    if (incoming) showDispatch(incoming, event.to.searchParams.get('dispatch'), false);
  });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => { if (event.persisted) void start(); });
  void start();
}
