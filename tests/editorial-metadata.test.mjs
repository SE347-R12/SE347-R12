import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyEditorialMetadata,
  loadArticleMetadata,
} from '../scripts/editorial-metadata.mjs';

const ARTICLES_PATH = path.resolve('src/data/articles.json');
const METADATA_PATH = path.resolve('src/data/article-metadata.json');

describe('editorial-metadata', () => {
  it('reclassifies the Sweden/Thailand VnExpress story out of vietnam and assigns Stockholm landmark', () => {
    const metadata = loadArticleMetadata(METADATA_PATH);
    const articles = JSON.parse(fs.readFileSync(ARTICLES_PATH, 'utf8'));
    const stockholm = articles.find(
      (a) => a.slug === 'sweden-to-honor-thailand-s-late-queen-mother-with-hour-long-bell-toll-on-a6be84'
    );

    expect(stockholm).toBeDefined();
    const normalized = applyEditorialMetadata(stockholm, metadata);

    expect(normalized.category).not.toBe('vietnam');
    expect(normalized.category).toBe('world');
    expect(normalized.location).toBeDefined();
    expect(normalized.location.label).toContain('Riddarholmen Church');
    expect(normalized.location.countryCode).toBe('SE');
    expect(normalized.location.lat).toBeCloseTo(59.3247, 4);
    expect(normalized.location.lon).toBeCloseTo(18.0646, 4);
    expect(normalized.location.precision).toBe('landmark');
    expect(normalized.location.evidence.text).toContain('Stockholm');
    expect(normalized.location.evidence.text).toContain('Riddarholmen');
  });

  it('keeps known non-Vietnam VnExpress stories (Canada, France) out of vietnam', () => {
    const metadata = loadArticleMetadata(METADATA_PATH);
    const articles = JSON.parse(fs.readFileSync(ARTICLES_PATH, 'utf8'));

    const canada = articles.find(
      (a) => a.slug === 'chatgpt-helped-canada-school-shooter-avoid-detection-as-she-plotted-mass-13835b'
    );
    const france = articles.find(
      (a) => a.slug === 'france-charges-8-men-over-online-child-sexual-abuse-in-philippines-7bd743'
    );

    expect(canada).toBeDefined();
    expect(france).toBeDefined();

    expect(applyEditorialMetadata(canada, metadata).category).toBe('world');
    expect(applyEditorialMetadata(france, metadata).category).toBe('world');
    expect(applyEditorialMetadata(canada, metadata).location).toBeUndefined();
    expect(applyEditorialMetadata(france, metadata).location).toBeUndefined();
  });

  it('preserves verified Vietnam stories via explicit slug overrides', () => {
    const metadata = loadArticleMetadata(METADATA_PATH);
    const articles = JSON.parse(fs.readFileSync(ARTICLES_PATH, 'utf8'));
    const hcmcBus = articles.find(
      (a) => a.slug === 'hcmc-mulls-over-extending-free-public-bus-rides-through-2027-83531f'
    );

    expect(hcmcBus).toBeDefined();
    expect(applyEditorialMetadata(hcmcBus, metadata).category).toBe('vietnam');
  });

  it('never infers a Vietnam location from a publisher name or missing metadata', () => {
    const fakeArticle = {
      id: 'fake-1',
      slug: 'global-summit-no-override',
      title: 'Global climate summit concludes',
      excerpt: 'Delegates met to discuss targets.',
      bodyHtml: '<p>Delegates met.</p>',
      hasFullContent: false,
      category: 'vietnam',
      source: 'Vietnam Daily News',
      sourceLang: 'en',
      author: 'Staff',
      publishedAt: '2026-12-09T00:00:00.000Z',
      image: null,
      originalUrl: 'https://example.com/summit',
      readingTime: 1,
      featured: false,
    };

    const result = applyEditorialMetadata(fakeArticle, {});
    expect(result.location).toBeUndefined();
  });

  it('drops invalid location entries in metadata overrides', () => {
    const metadata = {
      'bad-loc': {
        category: 'world',
        location: {
          label: 'Invalid Place',
          countryCode: 'XX',
          lat: 120,
          lon: 10,
          precision: 'city',
          evidence: { text: '', sourceUrl: 'not-a-url' },
        },
      },
    };
    const article = { slug: 'bad-loc', category: 'vietnam' };
    const result = applyEditorialMetadata(article, metadata);
    expect(result.category).toBe('world');
    expect(result.location).toBeUndefined();
  });
});
