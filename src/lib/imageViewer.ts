// Badges, emoji and icons stay as they are; only real pictures open in the viewer.
const MIN_WIDTH = 160;
const MIN_HEIGHT = 100;
const IMAGE_FILE = /\.(avif|gif|jpe?g|png|webp)$/i;

/** A linked picture often points at the publisher's full-size file. Other links stay reachable in the viewer. */
export function resolveLinkedImage(href: string | undefined) {
  if (!href) return {};
  try {
    return IMAGE_FILE.test(new URL(href).pathname) ? { full: href } : { link: href };
  } catch {
    return {};
  }
}

const isPicture = (image: HTMLImageElement) =>
  image.naturalWidth > 0 && image.dataset.fallbackApplied !== '1'
  && image.clientWidth >= MIN_WIDTH && image.clientHeight >= MIN_HEIGHT;

// Lazy pictures further down have not loaded yet, but the reader can still browse to them.
const isBrowsable = (image: HTMLImageElement) => image.complete
  ? isPicture(image)
  : Number(image.getAttribute('width') ?? MIN_WIDTH) >= MIN_WIDTH;

const captionOf = (image: HTMLImageElement) =>
  (image.closest('figure')?.querySelector('figcaption')?.textContent
    ?? image.closest('table[data-widget="obj"]')?.querySelector('tr:nth-child(2)')?.textContent
    ?? '').replace(/\s+/g, ' ').trim();

/** Open story pictures full screen: click or Enter to open, arrows to browse, click again to zoom. */
export function mountImageViewer() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-image-viewer]');
  if (!dialog || dialog.dataset.mounted) return;
  dialog.dataset.mounted = 'true';
  const find = <T extends HTMLElement>(name: string) => dialog.querySelector<T>(`[data-viewer-${name}]`)!;
  const stage = find('stage');
  const view = find<HTMLImageElement>('image');
  const count = find('count');
  const caption = find('caption');
  const link = find<HTMLAnchorElement>('link');
  const zoomButton = find<HTMLButtonElement>('zoom');
  const steps = [...dialog.querySelectorAll<HTMLButtonElement>('[data-viewer-step]')];
  const candidates = [...document.querySelectorAll<HTMLImageElement>('[data-cover-image], #article-prose-body img')];
  let pictures: HTMLImageElement[] = [];
  let current = 0;
  let dragged = false;

  function zoom(on: boolean, x = innerWidth / 2, y = innerHeight / 2) {
    const before = view.getBoundingClientRect();
    const ratioX = (x - before.left) / before.width;
    const ratioY = (y - before.top) / before.height;
    stage.toggleAttribute('data-zoomed', on);
    view.style.width = on ? `${Math.max(view.naturalWidth, before.width * 2)}px` : '';
    zoomButton.textContent = on ? 'Zoom out' : 'Zoom in';
    zoomButton.setAttribute('aria-pressed', String(on));
    if (!on) return;
    // Keep the point the reader clicked under the pointer.
    stage.scrollLeft = ratioX * view.offsetWidth - x;
    stage.scrollTop = ratioY * view.offsetHeight - y;
  }

  function show(index: number) {
    current = (index + pictures.length) % pictures.length;
    const image = pictures[current];
    const { full, link: page } = resolveLinkedImage(image.closest('a')?.href);
    zoom(false);
    view.onerror = () => { view.onerror = null; view.src = image.currentSrc || image.src; };
    view.src = full ?? (image.currentSrc || image.src);
    view.alt = image.alt;
    caption.textContent = captionOf(image);
    count.textContent = pictures.length > 1 ? `${current + 1} / ${pictures.length}` : '';
    link.hidden = !page;
    if (page) link.href = page;
    for (const step of steps) step.hidden = pictures.length < 2;
  }

  function open(image: HTMLImageElement) {
    pictures = candidates.filter(isBrowsable);
    const index = pictures.indexOf(image);
    if (index < 0) return false;
    dialog!.showModal();
    show(index);
    return true;
  }

  for (const image of candidates) {
    const prepare = () => {
      if (!isPicture(image)) return;
      image.dataset.zoomable = '';
      if (image.closest('a')) return;
      image.tabIndex = 0;
      image.setAttribute('role', 'button');
      image.setAttribute('aria-label', `Enlarge image${image.alt ? `: ${image.alt}` : ''}`);
    };
    if (image.complete) prepare();
    else image.addEventListener('load', prepare, { once: true });
    image.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (open(image)) event.preventDefault();
    });
    image.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && open(image)) event.preventDefault();
    });
  }

  view.draggable = false;
  view.addEventListener('click', event => {
    if (!dragged) zoom(!stage.hasAttribute('data-zoomed'), event.clientX, event.clientY);
  });
  // Touch screens already scroll and pinch; a mouse needs dragging.
  stage.addEventListener('pointerdown', () => { dragged = false; });
  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.buttons !== 1 || !stage.hasAttribute('data-zoomed')) return;
    if (Math.abs(event.movementX) + Math.abs(event.movementY) > 1) dragged = true;
    stage.scrollBy(-event.movementX, -event.movementY);
  });
  stage.addEventListener('click', event => { if (event.target === stage && !dragged) dialog.close(); });
  zoomButton.addEventListener('click', () => zoom(!stage.hasAttribute('data-zoomed')));
  find('close').addEventListener('click', () => dialog.close());
  for (const step of steps) step.addEventListener('click', () => show(current + Number(step.dataset.viewerStep)));
  dialog.addEventListener('keydown', event => {
    if (pictures.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(current + (event.key === 'ArrowRight' ? 1 : -1));
  });
}
