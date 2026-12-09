const SHOW_DELAY_MS = 150;
const FINISH_HOLD_MS = 180;
const SAFETY_TIMEOUT_MS = 10000;

let activeCleanup: (() => void) | null = null;

export function installNavigationProgress(): () => void {
  if (activeCleanup) {
    return activeCleanup;
  }

  let showTimer: number | undefined;
  let finishTimer: number | undefined;
  let safetyTimer: number | undefined;
  let activeToken = 0;

  const getBar = (): HTMLElement | null => document.getElementById('navigation-progress');

  const clearTimers = () => {
    window.clearTimeout(showTimer);
    window.clearTimeout(finishTimer);
    window.clearTimeout(safetyTimer);
    showTimer = undefined;
    finishTimer = undefined;
    safetyTimer = undefined;
  };

  const setBarState = (state: 'idle' | 'loading' | 'finishing') => {
    const bar = getBar();
    if (bar) {
      bar.dataset.state = state;
    }
  };

  const handleBeforePreparation = () => {
    clearTimers();
    const token = ++activeToken;

    showTimer = window.setTimeout(() => {
      if (token !== activeToken) return;
      setBarState('loading');
    }, SHOW_DELAY_MS);

    safetyTimer = window.setTimeout(() => {
      if (token !== activeToken) return;
      clearTimers();
      setBarState('idle');
    }, SAFETY_TIMEOUT_MS);
  };

  const handleNavigationSettled = () => {
    activeToken++;
    clearTimers();
    const bar = getBar();
    if (!bar) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (bar.dataset.state === 'loading' && !prefersReduced) {
      bar.dataset.state = 'finishing';
      finishTimer = window.setTimeout(() => {
        setBarState('idle');
      }, FINISH_HOLD_MS);
    } else {
      bar.dataset.state = 'idle';
    }
  };

  document.addEventListener('astro:before-preparation', handleBeforePreparation);
  document.addEventListener('astro:after-swap', handleNavigationSettled);
  document.addEventListener('astro:page-load', handleNavigationSettled);

  const cleanup = () => {
    clearTimers();
    setBarState('idle');
    document.removeEventListener('astro:before-preparation', handleBeforePreparation);
    document.removeEventListener('astro:after-swap', handleNavigationSettled);
    document.removeEventListener('astro:page-load', handleNavigationSettled);
    if (activeCleanup === cleanup) {
      activeCleanup = null;
    }
  };

  activeCleanup = cleanup;
  return cleanup;
}
