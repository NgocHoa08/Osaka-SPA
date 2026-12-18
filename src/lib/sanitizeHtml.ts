import type { Block } from '../data/articles';

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'hr',
  'div',
  'span',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'sub',
  'sup',
  'mark',
  'small',
  'font',
  'blockquote',
  'pre',
  'code',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'colgroup',
  'col',
  'iframe',
]);

const DROP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'object',
  'embed',
  'noscript',
  'template',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'meta',
  'link',
  'base',
]);

const ALLOWED_STYLE_PROPS = new Set([
  'color',
  'background',
  'background-color',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
  'line-height',
  'letter-spacing',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-radius',
  'border-collapse',
  'width',
  'max-width',
  'height',
  'display',
  'float',
]);

const ALLOWED_CLASSES = new Set([
  'rte-callout',
  'rte-note',
  'rte-lead',
  'rte-caption',
  'rte-figure',
  'rte-video',
  'rte-table',
]);

function isSafeUrl(raw: string, allowDataImage = false): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (val.startsWith('/') || val.startsWith('#') || val.startsWith('./') || val.startsWith('../')) {
    return !val.startsWith('//');
  }
  const lower = val.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('mailto:') || lower.startsWith('tel:')) {
    return true;
  }
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(val)) {
    return true;
  }
  return false;
}

function isAllowedIframeSrc(raw: string): boolean {
  const val = raw.trim().toLowerCase();
  return (
    val.startsWith('https://www.youtube.com/embed/') ||
    val.startsWith('https://www.youtube-nocookie.com/embed/') ||
    val.startsWith('https://player.vimeo.com/video/')
  );
}

function sanitizeStyle(rawStyle: string): string {
  const parts = rawStyle.split(';');
  const safe: string[] = [];
  for (const part of parts) {
    const colon = part.indexOf(':');
    if (colon <= 0) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop) || !val) continue;
    if (/expression\s*\(|javascript:|vbscript:|url\s*\(/i.test(val)) continue;
    safe.push(`${prop}: ${val}`);
  }
  return safe.join('; ');
}

function fallbackRegexSanitize(html: string): string {
  return html
    .replace(/<\s*(script|style|object|embed|form|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|object|embed|form|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(\b(?:href|src)\s*=\s*["']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, '$1#blocked:');
}

/**
 * Safely sanitizes rich HTML produced by the WYSIWYG editor before rendering with dangerouslySetInnerHTML.
 */
export function sanitizeArticleHtml(
  rawHtml: string | null | undefined,
  resolveUrl?: (url: string) => string,
): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return fallbackRegexSanitize(rawHtml).trim();
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (parent: Node) => {
    const children = Array.from(parent.childNodes);
    for (const node of children) {
      if (node.nodeType === 8) {
        // Comment node
        parent.removeChild(node);
        continue;
      }
      if (node.nodeType !== 1) continue;

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (DROP_CONTENT_TAGS.has(tag)) {
        parent.removeChild(el);
        continue;
      }

      if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap unknown tag while preserving safe child text/elements
        walk(el);
        while (el.firstChild) {
          parent.insertBefore(el.firstChild, el);
        }
        parent.removeChild(el);
        continue;
      }

      if (tag === 'iframe') {
        const src = el.getAttribute('src') ?? '';
        if (!isAllowedIframeSrc(src)) {
          parent.removeChild(el);
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          el.removeAttribute(attr.name);
        }
        el.setAttribute('src', src.trim());
        el.setAttribute('frameborder', '0');
        el.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
        el.setAttribute('allowfullscreen', '');
        el.setAttribute('loading', 'lazy');
        continue;
      }

      // Filter attributes
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value;

        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
          continue;
        }

        if (name === 'style') {
          const cleanStyle = sanitizeStyle(val);
          if (cleanStyle) el.setAttribute('style', cleanStyle);
          else el.removeAttribute('style');
          continue;
        }

        if (name === 'class') {
          const kept = val
            .split(/\s+/)
            .filter((cls) => ALLOWED_CLASSES.has(cls));
          if (kept.length) el.setAttribute('class', kept.join(' '));
          else el.removeAttribute('class');
          continue;
        }

        if (name === 'title' || name === 'align') continue;

        if (tag === 'a') {
          if (name === 'href') {
            if (!isSafeUrl(val)) el.removeAttribute('href');
            continue;
          }
          if (name === 'target') {
            if (val === '_blank' || val === '_self') continue;
            el.removeAttribute('target');
            continue;
          }
          if (name === 'rel') continue;
        }

        if (tag === 'img') {
          if (name === 'src') {
            if (!isSafeUrl(val, true)) {
              el.removeAttribute('src');
            } else if (resolveUrl) {
              el.setAttribute('src', resolveUrl(val.trim()));
            }
            continue;
          }
          if (name === 'alt' || name === 'width' || name === 'height' || name === 'loading') continue;
        }

        if (tag === 'font') {
          if (name === 'color' || name === 'face' || name === 'size') continue;
        }

        if (tag === 'td' || tag === 'th') {
          if (name === 'colspan' || name === 'rowspan') continue;
        }

        if (tag === 'table') {
          if (name === 'border' || name === 'cellpadding' || name === 'cellspacing') continue;
        }

        el.removeAttribute(attr.name);
      }

      if (tag === 'a' && el.getAttribute('target') === '_blank') {
        el.setAttribute('rel', 'noopener noreferrer');
      }
      if (tag === 'img' && !el.getAttribute('src')) {
        parent.removeChild(el);
        continue;
      }

      walk(el);
    }
  };

  walk(root);
  return root.innerHTML.trim();
}

export function stripHtmlToText(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Converts legacy structured Block[] into clean semantic HTML for editing in the WYSIWYG editor. */
export function blocksToHtml(blocks: Block[] | undefined): string {
  if (!blocks || !blocks.length) return '';
  return blocks
    .map((b) => {
      if (b.type === 'h1') return `<h1>${escapeHtmlText(b.text)}</h1>`;
      if (b.type === 'h2') return `<h2>${escapeHtmlText(b.text)}</h2>`;
      if (b.type === 'h3') return `<h3>${escapeHtmlText(b.text)}</h3>`;
      if (b.type === 'quote') return `<blockquote><p>${escapeHtmlText(b.text)}</p></blockquote>`;
      if (b.type === 'ul') {
        const items = b.items.map((it) => `<li>${escapeHtmlText(it)}</li>`).join('');
        return `<ul>${items}</ul>`;
      }
      return `<p>${escapeHtmlText(b.text)}</p>`;
    })
    .join('\n');
}

/** Parses common YouTube or Vimeo URLs into a safe embed URL. */
export function parseVideoEmbedUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://www.youtube.com/embed/${id}`;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname.startsWith('/embed/')) {
        const id = url.pathname.split('/')[2];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://www.youtube.com/embed/${id}`;
      }
      if (url.pathname.startsWith('/shorts/')) {
        const id = url.pathname.split('/')[2];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://www.youtube.com/embed/${id}`;
      }
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return `https://www.youtube.com/embed/${v}`;
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = url.pathname.match(/\/(?:video\/)?(\d{5,15})/);
      if (match) return `https://player.vimeo.com/video/${match[1]}`;
    }
  } catch {
    return null;
  }

  return null;
}

/** Counts H1/H2/H3 headings in rich HTML or legacy Block[]. */
export function countArticleHeadings(article: { contentHtml?: string | null; body?: Block[] }) {
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  if (article.contentHtml && article.contentHtml.trim()) {
    h1 = (article.contentHtml.match(/<\s*h1\b/gi) ?? []).length;
    h2 = (article.contentHtml.match(/<\s*h2\b/gi) ?? []).length;
    h3 = (article.contentHtml.match(/<\s*h3\b/gi) ?? []).length;
    return { h1, h2, h3 };
  }
  for (const b of article.body ?? []) {
    if (b.type === 'h1') h1++;
    else if (b.type === 'h2') h2++;
    else if (b.type === 'h3') h3++;
  }
  return { h1, h2, h3 };
}
