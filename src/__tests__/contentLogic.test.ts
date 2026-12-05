import { describe, expect, it } from 'vitest';
import {
  evaluateLetterUnlock,
  loadContentBundle,
  normalizeSecretToken,
} from '../content/contentLoader';
import type { LetterItem } from '../content/types';

describe('Data-Driven Content Loader & Unlock Rules', () => {
  it('loads valid memories, Christmas Polaroids, letters, and Easter Eggs with unique IDs', () => {
    const bundle = loadContentBundle();

    expect(bundle.memories.length).toBeGreaterThanOrEqual(8);
    expect(bundle.christmasMemories.length).toBeGreaterThanOrEqual(6);
    expect(bundle.letters.length).toBeGreaterThanOrEqual(4);
    expect(bundle.easterEggs.length).toBeGreaterThanOrEqual(5);

    const memoryIds = new Set(bundle.memories.map((m) => m.id));
    expect(memoryIds.size).toBe(bundle.memories.length);

    const eggIds = new Set(bundle.easterEggs.map((e) => e.id));
    expect(eggIds.size).toBe(bundle.easterEggs.length);
  });

  it('enforces date-locked Time Capsule letters strictly', () => {
    const dateLetter: LetterItem = {
      id: 'test-date',
      title: 'Future',
      subtitle: 'Sub',
      dateLabel: '2027-02-14',
      sealColor: '#fff',
      body: ['Hi'],
      signature: 'Me',
      voiceNoteUrl: null,
      unlockCondition: { kind: 'date', unlockDate: '2027-02-14', hint: 'Wait' },
    };

    const before = evaluateLetterUnlock(dateLetter, {
      now: new Date('2026-12-04T00:00:00Z'),
      unlockedKeywords: new Set(),
      foundEasterEggCount: 0,
    });
    expect(before.unlocked).toBe(false);

    const onDay = evaluateLetterUnlock(dateLetter, {
      now: new Date('2027-02-14T00:00:00Z'),
      unlockedKeywords: new Set(),
      foundEasterEggCount: 0,
    });
    expect(onDay.unlocked).toBe(true);
  });

  it('enforces secret keyword unlock and normalizes diacritics/spaces safely', () => {
    expect(normalizeSecretToken('  Yêu Em  ')).toBe('yeuem');
    expect(normalizeSecretToken(null)).toBe('');

    const kwLetter: LetterItem = {
      id: 'test-kw',
      title: 'Secret',
      subtitle: 'Sub',
      dateLabel: 'Secret',
      sealColor: '#fff',
      body: ['Secret text'],
      signature: 'Me',
      voiceNoteUrl: null,
      unlockCondition: { kind: 'keyword', keyword: 'Yêu Em', hint: 'Hint' },
    };

    const locked = evaluateLetterUnlock(kwLetter, {
      unlockedKeywords: new Set(['wrong']),
      foundEasterEggCount: 0,
    });
    expect(locked.unlocked).toBe(false);

    const unlocked = evaluateLetterUnlock(kwLetter, {
      unlockedKeywords: new Set([normalizeSecretToken('  yêu   em ')]),
      foundEasterEggCount: 0,
    });
    expect(unlocked.unlocked).toBe(true);
  });

  it('enforces Easter Egg milestone unlock count', () => {
    const eggLetter: LetterItem = {
      id: 'test-egg',
      title: 'Reward',
      subtitle: 'Sub',
      dateLabel: 'Reward',
      sealColor: '#fff',
      body: ['Prize'],
      signature: 'Me',
      voiceNoteUrl: null,
      unlockCondition: { kind: 'easterEggs', requiredCount: 4, hint: 'Find 4' },
    };

    expect(
      evaluateLetterUnlock(eggLetter, {
        unlockedKeywords: new Set(),
        foundEasterEggCount: 3,
      }).unlocked
    ).toBe(false);

    expect(
      evaluateLetterUnlock(eggLetter, {
        unlockedKeywords: new Set(),
        foundEasterEggCount: 4,
      }).unlocked
    ).toBe(true);
  });
});
