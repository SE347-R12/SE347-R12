const PLAYERS = [
  {
    name: 'YouTube',
    hosts: ['youtube.com', 'youtube-nocookie.com'],
    path: /^\/embed\/([\w-]{11})\/?$/,
    url: id => `https://www.youtube-nocookie.com/embed/${id}`,
  },
  {
    name: 'Vimeo',
    hosts: ['player.vimeo.com'],
    path: /^\/video\/(\d+)\/?$/,
    url: id => `https://player.vimeo.com/video/${id}?dnt=1`,
  },
];

/** The player and video id of a YouTube or Vimeo embed; null for every other frame. */
export function parseVideoEmbed(src) {
  let url;
  try {
    url = new URL(src, 'https://invalid.example');
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '');
  const player = PLAYERS.find(item => item.hosts.includes(host));
  const id = player && url.pathname.match(player.path)?.[1];
  return id ? { name: player.name, url: player.url(id) } : null;
}

/** Rebuild a frame from its video id only, so no publisher attribute reaches the page. */
export function renderVideoEmbed(src, width, height) {
  const video = parseVideoEmbed(src);
  if (!video) return '';
  const size = Number(height) > Number(width) ? 'width="315" height="560"' : 'width="560" height="315"';
  // YouTube refuses to play (error 153) when the request has no referrer.
  return `<iframe src="${video.url}" title="${video.name} video" ${size} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen="" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
}

const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*["']?([^"'\\s>]+)`, 'i'))?.[1] ?? '';

/** Keep YouTube and Vimeo players in raw HTML and drop every other frame. */
export function keepVideoEmbeds(html) {
  return html.replace(/<iframe\b[^>]*>(?:[\s\S]*?<\/iframe\s*>)?/gi, match => {
    const tag = match.slice(0, match.indexOf('>') + 1);
    return renderVideoEmbed(attribute(tag, 'src'), attribute(tag, 'width'), attribute(tag, 'height'));
  });
}

/** Last check before publishing: no unknown frame, and every video file can be played. */
export function prepareVideos(body) {
  let changed = false;
  for (const frame of body.querySelectorAll('iframe')) {
    if (parseVideoEmbed(frame.getAttribute('src') ?? '')) continue;
    frame.remove();
    changed = true;
  }
  for (const video of body.querySelectorAll('video:not([controls])')) {
    video.setAttribute('controls', '');
    changed = true;
  }
  return changed;
}
