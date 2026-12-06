import { describe, expect, it } from 'vitest';
import {
  computeSha256Token,
  loadDefaultContentBundle,
  matchSecretCandidate,
  validateContentBundle,
} from '../content/contentLoader';
import { decodeGiftFromHash, encodeBundleToShareUrl } from '../content/shareCodec';
import { resolveInitialLocale } from '../shared/i18n/I18nContext';
import { resolveActiveTheme } from '../shared/theme/themeResolver';

describe('OSS Readiness, Studio Share Codec & i18n', () => {
  it('validates both EN and VI built-in content presets with zero errors', () => {
    const enBundle = loadDefaultContentBundle('en');
    const viBundle = loadDefaultContentBundle('vi');

    expect(validateContentBundle(enBundle)).toEqual({
      valid: true,
      warnings: [],
      errors: [],
    });
    expect(validateContentBundle(viBundle)).toEqual({
      valid: true,
      warnings: [],
      errors: [],
    });
    expect(enBundle.config.profile.defaultLanguage).toBe('en');
    expect(viBundle.config.profile.defaultLanguage).toBe('vi');
  });

  it('round-trips Studio gift configuration cleanly through compressed lz-string URL hash and strips embedded base64 photos', () => {
    const bundle = loadDefaultContentBundle('en');
    bundle.config.profile.coupleTitle = 'Alice & Bob Universe';
    bundle.config.profile.defaultStyle = 'origami';
    bundle.config.profile.tetCoupletLeft = ['A', 'B', 'C', 'D', 'E'];
    bundle.memories[0].imageUrl = 'data:image/webp;base64,AAAA';
    bundle.memories[1].imageUrl = 'https://cdn.example.com/photo.webp';

    const encoded = encodeBundleToShareUrl(bundle, {
      lang: 'vi',
      colorMode: 'light',
      baseOriginUrl: 'https://gift.example.com/',
    });

    expect(encoded.hash.startsWith('#gift=')).toBe(true);
    expect(encoded.skippedEmbeddedMediaCount).toBe(1);

    const decoded = decodeGiftFromHash(encoded.hash);
    expect(decoded).not.toBeNull();
    expect(decoded!.lang).toBe('vi');
    expect(decoded!.colorMode).toBe('light');
    expect(decoded!.defaultStyle).toBe('origami');
    expect(decoded!.bundle.config.profile.coupleTitle).toBe('Alice & Bob Universe');
    expect(decoded!.bundle.config.profile.defaultStyle).toBe('origami');
    expect(decoded!.bundle.config.profile.tetCoupletLeft).toEqual(['A', 'B', 'C', 'D', 'E']);
    // Base64 photo was safely stripped while HTTPS external photo URL survived intact
    expect(decoded!.bundle.memories[0].imageUrl).toBeNull();
    expect(decoded!.bundle.memories[1].imageUrl).toBe('https://cdn.example.com/photo.webp');
  });

  it('returns null safely on malformed or tampered #gift= URL hashes', () => {
    expect(decodeGiftFromHash('')).toBeNull();
    expect(decodeGiftFromHash('#other=123')).toBeNull();
    expect(decodeGiftFromHash('#gift=not-valid-compressed-payload')).toBeNull();
  });

  it('supports SHA-256 hashed secrets as well as normalized plaintext passcodes', async () => {
    const digest = await computeSha256Token('  Forever  ');
    expect(digest.startsWith('sha256:')).toBe(true);

    expect(matchSecretCandidate(digest, 'forever', digest)).toBe(true);
    expect(matchSecretCandidate(digest, 'wrong', await computeSha256Token('wrong'))).toBe(false);
    expect(matchSecretCandidate('My Secret', '  my secret ')).toBe(true);
  });

  it('resolves EN/VI locale priority and explicit defaultTheme fallback cleanly', () => {
    expect(resolveInitialLocale({ queryLang: 'vi-VN', storedLang: 'en' })).toBe('vi');
    expect(resolveInitialLocale({ queryLang: 'invalid', storedLang: 'vi' })).toBe('vi');
    expect(resolveInitialLocale({})).toBe('en');

    const fixedTheme = resolveActiveTheme({
      now: new Date('2026-05-05T12:00:00Z'),
      defaultTheme: 'tet',
      timeZone: 'auto',
    });
    expect(fixedTheme).toEqual({ theme: 'tet', source: 'default' });
  });
});
