#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// 把历史构建 static 目录里 staging 缺失的文件补进 staging（防 CF 旧 HTML 缓存引用旧 chunk 404）。
// 2026-12-21 提速：原 robocopy 每轮真拷 2.5 万个历史静态文件约 12s；同卷硬链接只建目录项，
// 不复制文件数据，源目录后续被删也不影响已建链接。跨卷/硬链接失败时回退复制，不阻断部署。
// 用法：node scripts/carry-static-hardlinks.mjs <targetDir> <srcDir> [<srcDir> ...]
import fs from 'node:fs';
import path from 'node:path';

const [targetDir, ...srcDirs] = process.argv.slice(2);
if (!targetDir || srcDirs.length === 0) {
  console.log('[static-carry] 用法: node scripts/carry-static-hardlinks.mjs <targetDir> <srcDir>...');
  process.exit(2);
}

let linked = 0;
let copied = 0;
let skipped = 0;
let failed = 0;

function walk(srcRoot, dir, rel) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const src = path.join(dir, ent.name);
    const relPath = rel ? path.join(rel, ent.name) : ent.name;
    const dst = path.join(targetDir, relPath);
    if (ent.isDirectory()) {
      walk(srcRoot, src, relPath);
      continue;
    }
    if (!ent.isFile()) continue;
    if (fs.existsSync(dst)) {
      skipped++;
      continue;
    }
    try {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      try {
        fs.linkSync(src, dst);
        linked++;
      } catch (e) {
        if (e && e.code === 'EEXIST') {
          skipped++;
          continue;
        }
        fs.copyFileSync(src, dst);
        copied++;
      }
    } catch {
      failed++;
    }
  }
}

if (fs.existsSync(targetDir)) {
  for (const srcRoot of srcDirs) {
    let st;
    try {
      st = fs.statSync(srcRoot);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(srcRoot, srcRoot, '');
  }
}

console.log(`[static-carry] linked=${linked} copied=${copied} skipped=${skipped} failed=${failed}`)