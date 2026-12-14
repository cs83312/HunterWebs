// Copy the design system tokens verbatim into the site (research R1).
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../../../HunterWeb 設計規範/tokens.css', import.meta.url));
const dest = fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url));
copyFileSync(src, dest);
console.log(`tokens.css synced -> ${dest}`);
