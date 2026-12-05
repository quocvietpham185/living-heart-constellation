#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const contentDir = resolve(root, 'src', 'content');

function readJson(name) {
  const fullPath = resolve(contentDir, name);
  const raw = readFileSync(fullPath, 'utf8');
  return JSON.parse(raw);
}

const errors = [];
const warnings = [];

try {
  const themes = readJson('themes.json');
  const memories = readJson('memories.json');
  const letters = readJson('letters.json');
  const easterEggs = readJson('easterEggs.json');
  const tetWishes = readJson('tetWishes.json');

  if (!themes?.profile?.coupleTitle?.trim()) {
    errors.push('themes.json: profile.coupleTitle must not be empty');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(themes?.profile?.anniversaryStartDate ?? '')) {
    warnings.push('themes.json: profile.anniversaryStartDate should be YYYY-MM-DD');
  }

  for (const tid of ['default', 'christmas', 'tet', 'birthday', 'anniversary']) {
    if (!themes?.themes?.[tid]) {
      errors.push(`themes.json: missing theme "${tid}"`);
    }
  }

  if (!Array.isArray(memories) || memories.length === 0) {
    errors.push('memories.json: must be a non-empty array');
  } else {
    const ids = new Set();
    for (const m of memories) {
      if (!m.id) errors.push('memories.json: entry missing id');
      if (ids.has(m.id)) errors.push(`memories.json: duplicate id "${m.id}"`);
      ids.add(m.id);
    }
    if (!memories.some((m) => m.hangOnChristmasTree)) {
      warnings.push('memories.json: no item has hangOnChristmasTree=true');
    }
  }

  if (!Array.isArray(letters) || letters.length === 0) {
    errors.push('letters.json: must be a non-empty array');
  } else {
    for (const l of letters) {
      if (
        l?.unlockCondition?.kind === 'date' &&
        !/^\d{4}-\d{2}-\d{2}$/.test(l.unlockCondition.unlockDate ?? '')
      ) {
        errors.push(`letters.json: "${l.id}" has invalid unlockDate`);
      }
    }
  }

  if (!Array.isArray(easterEggs) || easterEggs.length === 0) {
    errors.push('easterEggs.json: must be a non-empty array');
  }

  if (!Array.isArray(tetWishes) || tetWishes.length === 0) {
    errors.push('tetWishes.json: must be a non-empty array');
  }
} catch (err) {
  errors.push(`JSON parse failure: ${err.message}`);
}

for (const w of warnings) {
  console.warn(`[WARN] ${w}`);
}
for (const e of errors) {
  console.error(`[ERROR] ${e}`);
}

if (errors.length > 0) {
  process.exit(1);
}

console.log('Content JSON validation passed.');
