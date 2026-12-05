#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const themesPath = resolve(root, 'src', 'content', 'themes.json');

function sha256Secret(raw) {
  const normalized = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
  if (!normalized) return null;
  const hex = createHash('sha256').update(normalized, 'utf8').digest('hex');
  return `sha256:${hex}`;
}

async function main() {
  const rl = createInterface({ input, output });
  try {
    console.log('\n✨ Living Heart Constellation — Interactive Setup Wizard\n');
    const data = JSON.parse(readFileSync(themesPath, 'utf8'));

    const langAns = (
      await rl.question(`Default language [en/vi] (${data.profile.defaultLanguage ?? 'en'}): `)
    )
      .trim()
      .toLowerCase();
    if (langAns === 'en' || langAns === 'vi') {
      data.profile.defaultLanguage = langAns;
    }

    const titleAns = (
      await rl.question(`Gift universe title (${data.profile.coupleTitle}): `)
    ).trim();
    if (titleAns) data.profile.coupleTitle = titleAns;

    const nickAns = (
      await rl.question(`Recipient nickname (${data.profile.partnerNickname}): `)
    ).trim();
    if (nickAns) data.profile.partnerNickname = nickAns;

    const dateAns = (
      await rl.question(`Start / Anniversary date YYYY-MM-DD (${data.profile.anniversaryStartDate}): `)
    ).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateAns)) {
      data.profile.anniversaryStartDate = dateAns;
    }

    const themeAns = (
      await rl.question(
        `Default 3D mode [auto/default/christmas/tet/birthday/anniversary] (${data.profile.defaultTheme ?? 'auto'}): `
      )
    )
      .trim()
      .toLowerCase();
    if (['auto', 'default', 'christmas', 'tet', 'birthday', 'anniversary'].includes(themeAns)) {
      data.profile.defaultTheme = themeAns;
    }

    const passAns = (
      await rl.question('Optional entry passcode (leave empty for open entry): ')
    ).trim();
    if (passAns) {
      const hashChoice = (
        await rl.question('Hash passcode as SHA-256 so source repo hides plaintext? [Y/n]: ')
      )
        .trim()
        .toLowerCase();
      data.profile.passcode = hashChoice === 'n' ? passAns : sha256Secret(passAns);
    } else {
      data.profile.passcode = null;
    }

    const hideStudio = (
      await rl.question('Keep /studio creator link visible on gift? [Y/n]: ')
    )
      .trim()
      .toLowerCase();
    data.profile.showStudioLink = hideStudio !== 'n';

    writeFileSync(themesPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    console.log('\n✅ Saved configuration to src/content/themes.json');
    console.log('Next: run `npm run dev` to preview or `npm run build` to deploy!\n');
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
