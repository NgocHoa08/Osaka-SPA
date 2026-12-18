import { describe, expect, it } from 'vitest';
import {
  blocksToHtml,
  buildBlocksToc,
  countArticleHeadings,
  extractArticleToc,
  parseVideoEmbedUrl,
  sanitizeArticleHtml,
  stripHtmlToText,
} from '../sanitizeHtml';

describe('sanitizeHtml utilities', () => {
  it('strips dangerous tags, event handlers, and javascript URLs while keeping rich formatting', () => {
    const dirty = `
      <h2>Liệu trình dưỡng sinh</h2>
      <p style="color: #7b0d16; text-align: center;" onclick="alert(1)">Thư giãn <strong>chuyên sâu</strong>.</p>
      <script>window.evil = 1;</script>
      <a href="javascript:alert(2)">Bad Link</a>
      <a href="https://osakaspa.vn" target="_blank">Good Link</a>
      <img src="/api/media/med-123" alt="Spa" onerror="alert(3)" />
      <iframe src="https://evil.example/embed"></iframe>
      <iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>
    `;
    const clean = sanitizeArticleHtml(dirty);
    expect(clean).toContain('<h2>Liệu trình dưỡng sinh</h2>');
    expect(clean).toContain('<strong>chuyên sâu</strong>');
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/onclick|onerror/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).toContain('https://osakaspa.vn');
    expect(clean).toContain('/api/media/med-123');
    expect(clean).not.toContain('evil.example');
    expect(clean).toContain('youtube.com/embed/dQw4w9WgXcQ');
  });

  it('converts legacy Block[] into semantic HTML', () => {
    const html = blocksToHtml([
      { type: 'h1', text: 'Tiêu đề chính' },
      { type: 'h2', text: 'Mục 1' },
      { type: 'p', text: 'Đoạn mở đầu <an toàn>' },
      { type: 'ul', items: ['Ý 1', 'Ý 2'] },
      { type: 'quote', text: 'Trích dẫn' },
    ]);
    expect(html).toContain('<h1>Tiêu đề chính</h1>');
    expect(html).toContain('<h2>Mục 1</h2>');
    expect(html).toContain('<p>Đoạn mở đầu &lt;an toàn&gt;</p>');
    expect(html).toContain('<ul><li>Ý 1</li><li>Ý 2</li></ul>');
    expect(html).toContain('<blockquote><p>Trích dẫn</p></blockquote>');
  });

  it('parses YouTube and Vimeo URLs safely', () => {
    expect(parseVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    );
    expect(parseVideoEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=12')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    );
    expect(parseVideoEmbedUrl('https://vimeo.com/123456789')).toBe(
      'https://player.vimeo.com/video/123456789',
    );
    expect(parseVideoEmbedUrl('https://evil.com/video')).toBeNull();
  });

  it('strips HTML to plain text and counts headings', () => {
    const html = '<h1>A</h1><h2>B</h2><h2>C</h2><p>Xin&nbsp;chào <b>Osaka</b></p>';
    expect(stripHtmlToText(html)).toBe('A B C Xin chào Osaka');
    expect(countArticleHeadings({ contentHtml: html })).toEqual({ h1: 1, h2: 2, h3: 0 });
  });

  it('extracts Table of Contents with unique Vietnamese anchor IDs from rich HTML', () => {
    const html = '<h2>Lợi ích dưỡng sinh</h2><p>A</p><h3>Giảm đau vai gáy</h3><h2>Lợi ích dưỡng sinh</h2>';
    const { html: enriched, items } = extractArticleToc(html);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ id: 'muc-loi-ich-duong-sinh', depth: 0, number: '1', hasManualPrefix: false });
    expect(items[1]).toMatchObject({ id: 'muc-giam-dau-vai-gay', depth: 1, number: '1.1' });
    expect(items[2]).toMatchObject({ id: 'muc-loi-ich-duong-sinh-2', depth: 0, number: '2' });
    expect(enriched).toContain('id="muc-loi-ich-duong-sinh"');
    expect(enriched).toContain('id="muc-giam-dau-vai-gay"');
    expect(enriched).toContain('id="muc-loi-ich-duong-sinh-2"');
  });

  it('builds Table of Contents from legacy structured Block[] and detects manual numbering', () => {
    const { items, idByIndex } = buildBlocksToc([
      { type: 'p', text: 'Mở đầu' },
      { type: 'h2', text: '1. Ngâm chân nước ấm' },
      { type: 'h3', text: 'Nhiệt độ lý tưởng' },
      { type: 'h2', text: '2. Xoa bóp bàn chân' },
    ]);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ depth: 0, hasManualPrefix: true });
    expect(items[1]).toMatchObject({ depth: 1, number: '1.1', hasManualPrefix: false });
    expect(idByIndex[1]).toBe(items[0].id);
    expect(idByIndex[3]).toBe(items[2].id);
  });
});
