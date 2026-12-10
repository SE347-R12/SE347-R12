export const NEWS_FALLBACK_IMAGE = '/editorial-covers/fallback-news.svg';

export function applyNewsImageFallback(image: HTMLImageElement): void {
  if (!image || !(image instanceof HTMLImageElement)) return;

  if (image.dataset.fallbackApplied === '1') {
    image.dataset.fallbackFailed = '1';
    image.removeAttribute('src');
    image.removeAttribute('srcset');
    const frame = image.closest('.news-image-frame');
    if (frame instanceof HTMLElement) {
      frame.dataset.fallbackFailed = '1';
    }
    return;
  }

  image.dataset.fallbackApplied = '1';
  image.removeAttribute('srcset');
  image.src = NEWS_FALLBACK_IMAGE;
}

export function installNewsImageFallback(root: ParentNode = document): () => void {
  const handleError = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLImageElement)) return;
    if (!target.hasAttribute('data-news-image')) return;
    applyNewsImageFallback(target);
  };

  root.addEventListener('error', handleError, true);

  const images = root.querySelectorAll<HTMLImageElement>('img[data-news-image]');
  images.forEach((img) => {
    if (img.complete && img.naturalWidth === 0) {
      applyNewsImageFallback(img);
    }
  });

  return () => {
    root.removeEventListener('error', handleError, true);
  };
}
