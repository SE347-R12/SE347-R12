import type { GlobeLocation } from '../../lib/globeStories';

let bound = false;

function replayAttribute(element: HTMLElement, attr: string) {
  element.removeAttribute(attr);
  void element.offsetWidth;
  element.setAttribute(attr, 'true');
}

function showDispatch(root: HTMLElement, slug: string | null, animate = false) {
  const dispatches = [...root.querySelectorAll<HTMLElement>('[data-dispatch]')];
  const article = dispatches.find(item => item.dataset.dispatch === slug)
    ?? root.querySelector<HTMLElement>(`[data-location-panel="${Number(root.dataset.initial)}"] [data-dispatch]`);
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
    item.querySelector('img')!.style.viewTransitionName = item === article ? `cover-${item.dataset.dispatch}` : '';
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-select-location],[data-map-location],[data-story]')) {
    const selected = button.dataset.story ? button.dataset.story === article.dataset.dispatch
      : (button.dataset.selectLocation ?? button.dataset.mapLocation) === index;
    button.setAttribute('aria-pressed', String(selected));
  }
  if (animate) {
    if (panelChanged) replayAttribute(panel, 'data-panel-entering');
    if (articleChanged || panelChanged) replayAttribute(article, 'data-dispatch-entering');
  }
  return article.dataset.dispatch;
}

export function initCinematicGlobe() {
  if (bound) return;
  bound = true;
  let activeRoot: HTMLElement | null = null;
  let cleanup: (() => void) | undefined;
  let listeners: AbortController | undefined;
  const stop = () => {
    listeners?.abort();
    cleanup?.();
    cleanup = undefined;
    activeRoot = null;
  };
  const start = async () => {
    const root = document.querySelector<HTMLElement>('#cinematic-globe');
    if (!root || root === activeRoot) return;
    stop();
    activeRoot = root;
    listeners = new AbortController();
    const { signal } = listeners;
    showDispatch(root, new URL(location.href).searchParams.get('dispatch'), false);
    root.dataset.state = 'loading';
    const displaySlug = (slug: string) => {
      delete root.dataset.opening;
      showDispatch(root, slug, true);
      const url = new URL(location.href);
      url.searchParams.set('dispatch', slug);
      history.replaceState(history.state, '', url);
    };
    const selectSlug = (slug: string) => {
      displaySlug(slug);
      root.dispatchEvent(new Event('dispatch-selected'));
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
      const data: GlobeLocation[] = JSON.parse(root.querySelector('[data-globe-data]')!.textContent!);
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
