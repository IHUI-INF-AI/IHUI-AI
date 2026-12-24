// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Fix agent-screen.test.tsx Animated mock and clean i18n dead keys
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { atomicWriteFileSync } from './lib/atomic-write.mjs';
import { acquireI18nWriteLock } from './lib/i18n-write-lock.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---- Task 1: Fix agent-screen.test.tsx Animated mock ----
const testFile = path.join(__dirname, '../apps/mobile-rn/tests/agent-screen.test.tsx');
let testContent = fs.readFileSync(testFile, 'utf8');

const animatedBlock = `    Platform: { OS: 'web' as const },
    Animated: {
      View: mk('div'),
      Text: mk('span'),
      createAnimatedComponent: (c) => c,
      timing: () => ({ start: () => {} }),
      spring: () => ({ start: () => {} }),
      Value: class { constructor(_v) {} setValue(_v) {} interpolate() { return { __getValue: () => 0 }; } }
    },
  }`;

testContent = testContent.replace(
  /Platform: \{ OS: 'web' as const \},\n  \}/,
  animatedBlock
);

fs.writeFileSync(testFile, testContent, 'utf8');
console.log('[OK] agent-screen.test.tsx: added Animated mock');

// ---- Task 2: Clean i18n dead keys ----
const LANG_FILES = ['zh-CN.json', 'zh-TW.json', 'en.json', 'ja.json', 'ko.json'];
const MOBILE_RN_DIR = path.join(__dirname, '../packages/i18n/messages/mobile-rn');
const MINIAPP_DIR = path.join(__dirname, '../packages/i18n/messages/miniapp-taro');
const i18nRoot = path.join(__dirname, '..');
const lock = acquireI18nWriteLock({ root: i18nRoot, owner: 'fix-test-and-i18n' });
if (!lock.ok) {
  console.error(`未取得语言包写锁(${lock.why}),本次不读写任何语言包`);
  process.exit(2);
}
process.once('exit', () => {
  try {
    lock.release();
  } catch {
    /* 进程退出清理不影响已写结果 */
  }
});

for (const lang of LANG_FILES) {
  const filePath = path.join(MOBILE_RN_DIR, lang);
  const content = fs.readFileSync(filePath, 'utf8');
  const obj = JSON.parse(content);
  let changed = false;

  // Remove entire devEnter section (7 dead keys)
  if ('devEnter' in obj) {
    delete obj.devEnter;
    changed = true;
  }

  // Remove carte.loadFailed
  if (obj.carte && 'loadFailed' in obj.carte) {
    delete obj.carte.loadFailed;
    changed = true;
  }

  // Remove recruitment.loadFailed
  if (obj.recruitment && 'loadFailed' in obj.recruitment) {
    delete obj.recruitment.loadFailed;
    changed = true;
  }

  if (changed) {
    atomicWriteFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', { encoding: 'utf8' });
    console.log(`[OK] ${lang}: removed devEnter + carte.loadFailed + recruitment.loadFailed`);
  } else {
    console.log(`[SKIP] ${lang}: no changes needed`);
  }
}

// Clean miniapp-taro zh-CN.json - remove news.views
const miniappFile = path.join(MINIAPP_DIR, 'zh-CN.json');
const miniappContent = fs.readFileSync(miniappFile, 'utf8');
const miniappObj = JSON.parse(miniappContent);
if (miniappObj.news && 'views' in miniappObj.news) {
  delete miniappObj.news.views;
  atomicWriteFileSync(miniappFile, JSON.stringify(miniappObj, null, 2) + '\n', { encoding: 'utf8' });
  console.log('[OK] miniapp-taro/zh-CN.json: removed news.views');
} else {
  console.log('[SKIP] miniapp-taro/zh-CN.json: no news.views to remove');
}

console.log('\nDone.');
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
