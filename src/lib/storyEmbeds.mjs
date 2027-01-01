// Publisher embeds (post cards, repositories, profiles) rely on the publisher's stylesheet.
// Without it they fall apart into loose links and icons, so each becomes one compact card here.

const clean = text => (text ?? '').replace(/\s+/g, ' ').trim();
const textOf = (root, selector) => clean(root.querySelector(selector)?.textContent);
const ICON_LIMIT = 40;

function card(document, { media, label, title, href, text, content }) {
  const box = document.createElement('aside');
  box.className = 'embed-card';
  const line = (name, value) => {
    if (!value) return;
    const p = document.createElement('p');
    p.className = `embed-card-${name}`;
    if (name === 'title' && href) {
      const link = document.createElement('a');
      link.setAttribute('href', href);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.textContent = value;
      p.append(link);
    } else {
      p.textContent = value;
    }
    box.append(p);
  };
  if (media) box.append(media);
  line('label', label);
  line('title', title);
  line('text', text);
  if (content) box.append(...content.childNodes);
  return box;
}

const CONVERTERS = {
  '.ltag__link--embedded': embed => {
    const title = embed.querySelector('.crayons-story__title a');
    return {
      media: embed.querySelector('iframe, .crayons-article__cover img'),
      label: [textOf(embed, '.crayons-story__meta a.crayons-story__secondary'), textOf(embed, '.crayons-story__meta time')]
        .filter(Boolean).join(' · '),
      title: clean(title?.textContent),
      href: title?.getAttribute('href'),
    };
  },
  '.ltag-github-readme-tag': embed => {
    const links = [...embed.querySelectorAll('.readme-overview h2 a')];
    return {
      label: 'GitHub repository',
      title: links.map(link => clean(link.textContent)).join(' / '),
      href: links.at(-1)?.getAttribute('href'),
      text: textOf(embed, '.readme-overview h3'),
    };
  },
  '.ltag__user': embed => ({
    label: 'DEV profile',
    title: textOf(embed, 'h2'),
    href: embed.querySelector('h2 a')?.getAttribute('href'),
    text: textOf(embed, '.ltag__user__summary'),
  }),
  '.ltag__comment': embed => ({
    label: `Comment by ${textOf(embed, 'a.crayons-link') || 'a DEV reader'}`,
    title: textOf(embed, 'strong'),
    href: embed.querySelector('a')?.getAttribute('href'),
    content: embed.querySelector('.text-styles'),
  }),
  '.c-embed': embed => {
    // The same class also frames ordinary paragraphs; those are restyled, not replaced.
    const link = embed.querySelector('.c-embed__body h2 a, .c-embed__body > a');
    return link && {
      media: embed.querySelector('.c-embed__cover img'),
      label: textOf(embed, '.c-embed__body > div') || 'Link',
      title: clean(link.textContent),
      href: link.getAttribute('href'),
      text: textOf(embed, '.c-embed__body > p'),
    };
  },
};

function resolveLinks(body, baseUrl) {
  let changed = false;
  for (const link of body.querySelectorAll('a[href^="/"]')) {
    link.setAttribute('href', new URL(link.getAttribute('href'), baseUrl).href);
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
    changed = true;
  }
  return changed;
}

/** Rewrite publisher embeds in place. Returns whether anything changed. */
export function simplifyEmbeds(body, baseUrl) {
  const document = body.ownerDocument;
  let changed = baseUrl ? resolveLinks(body, baseUrl) : false;

  for (const [selector, convert] of Object.entries(CONVERTERS)) {
    for (const embed of body.querySelectorAll(selector)) {
      const parts = convert(embed);
      if (!parts?.title) continue;
      embed.replaceWith(card(document, parts));
      changed = true;
    }
  }
  // A recorded AI coding session can hold 700,000 characters of terminal log.
  for (const session of body.querySelectorAll('.ltag-agent-session')) {
    session.replaceWith(card(document, {
      label: 'AI coding session', title: 'View the full session log in the original story', href: baseUrl,
    }));
    changed = true;
  }
  for (const slides of body.querySelectorAll('.ltag-slides')) {
    const gallery = document.createElement('div');
    gallery.className = 'embed-gallery';
    gallery.append(...slides.querySelectorAll('img'));
    slides.replaceWith(gallery);
    changed = true;
  }
  for (const box of body.querySelectorAll('.crayons-card')) {
    box.className = 'embed-card';
    changed = true;
  }
  for (const button of body.querySelectorAll('a.crayons-btn')) {
    button.className = 'embed-button';
    changed = true;
  }
  for (const panel of body.querySelectorAll('.highlight__panel')) {
    panel.remove();
    changed = true;
  }
  // Empty heading anchors: keep the target, drop the stray underlined space.
  for (const anchor of body.querySelectorAll('a[name]')) {
    if (clean(anchor.textContent) || anchor.firstElementChild) continue;
    const heading = anchor.parentElement;
    if (/^h[1-6]$/.test(heading?.localName ?? '') && !heading.id) heading.id = anchor.getAttribute('name');
    anchor.remove();
    changed = true;
  }
  // Emoji and status badges belong in the line of text, not on a row of their own.
  for (const image of body.querySelectorAll('img')) {
    const width = Number(image.getAttribute('width') || Infinity);
    if (width > ICON_LIMIT && !/shields\.io|\/badge(s)?[/.]|badge\.svg/i.test(image.getAttribute('src') ?? '')) continue;
    image.setAttribute('class', 'embed-icon');
    changed = true;
  }
  return changed;
}
