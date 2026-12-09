let bound = false;
let activeRoot: HTMLElement | null = null;
let cleanup: (() => void) | undefined;
let revision = 0;

export function initCinematicGlobe() {
  if (bound) return;
  bound = true;
  const stop = () => {
    revision++;
    cleanup?.();
    cleanup = undefined;
    activeRoot = null;
  };
  const start = async () => {
    const root = document.querySelector<HTMLElement>('#cinematic-globe');
    if (!root || root === activeRoot) return;
    stop();
    activeRoot = root;
    const token = revision;
    try {
      const { mountCinematicGlobe } = await import('./CinematicGlobe');
      if (token !== revision || !root.isConnected) return;
      const data = JSON.parse(root.querySelector('[data-globe-data]')?.textContent || '[]');
      cleanup = mountCinematicGlobe(root, data);
    } catch {
      if (token !== revision) return;
      root.dataset.state = 'fallback';
      root.querySelector('#scene-status')!.textContent = 'The interactive view is unavailable. All dispatches remain readable below.';
    }
  };
  document.addEventListener('astro:page-load', start);
  document.addEventListener('astro:before-swap', stop);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', event => { if (event.persisted) void start(); });
  void start();
}
