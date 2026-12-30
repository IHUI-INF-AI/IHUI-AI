#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

// 2026-12-25: 生产实测 3.5 万条硬链接并发 32 会在切流前把整机磁盘/Defender 队列打满,
// 连活跃色 blue 的 SSR 都可能被拖过 8s 上游超时;改为默认 4 路平滑创建,耗时换稳定,
// 仍远小于预热窗口。可用 IHUI_STATIC_CARRY_CONCURRENCY 覆盖(1-16)。
const CARRY_CONCURRENCY = Math.min(16, Math.max(1, Number(process.env.IHUI_STATIC_CARRY_CONCURRENCY || 12) || 12));

let linked = 0;
let copied = 0;
let skipped = 0;
let failed = 0;
let expired = 0;

// 历史静态资源携带只保留近期构建产物：chunks 目录会随每轮构建累积数万个旧哈希文件
// （实测单色 4.2GB/5.1 万个），而 CF 根路径 HTML 缓存只需覆盖近期构建；默认只携带 48 小时内的
// 历史 chunk，超过窗口的不再硬链接，源目录仍保留不动；可用 IHUI_STATIC_CARRY_CHUNK_MAX_AGE_HOURS 覆盖（0=不限制）。
const chunkMaxAgeHours = Number(process.env.IHUI_STATIC_CARRY_CHUNK_MAX_AGE_HOURS ?? 48);
const chunkCutoffMs = Number.isFinite(chunkMaxAgeHours) && chunkMaxAgeHours > 0 ? Date.now() - chunkMaxAgeHours * 3600 * 1000 : 0;

const seenRel = new Set();
const ensuredDirs = new Set();

function collectFileSet(dir, rel, set) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const nextRel = rel ? path.join(rel, ent.name) : ent.name;
    if (ent.isDirectory()) collectFileSet(path.join(dir, ent.name), nextRel, set);
    else if (ent.isFile()) set.add(nextRel);
  }
}
const existingRel = new Set();
collectFileSet(targetDir, '', existingRel);

function ensureDir(dir) {
  if (ensuredDirs.has(dir)) return;
  fs.mkdirSync(dir, { recursive: true });
  ensuredDirs.add(dir);
}

function collect(dir, rel, items) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const src = path.join(dir, ent.name);
    const relPath = rel ? path.join(rel, ent.name) : ent.name;
    if (ent.isDirectory()) {
      collect(src, relPath, items);
      continue;
    }
    if (!ent.isFile()) continue;
    if (existingRel.has(relPath) || seenRel.has(relPath)) {
      skipped++;
      seenRel.add(relPath);
      continue;
    }
    if (chunkCutoffMs > 0 && relPath.startsWith('chunks' + path.sep)) {
      // 过期判断放到并发 worker 内异步 stat，避免单线程同步 stat 4 万多个文件白耗几十秒。
    }
    const dst = path.join(targetDir, relPath);
    ensureDir(path.dirname(dst));
    items.push({ src, rel: relPath, dst, checkChunkAge: chunkCutoffMs > 0 && relPath.startsWith('chunks' + path.sep) });
  }
}

async function processItems(items, concurrency) {
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const it = items[next++];
      if (it.checkChunkAge) {
        try {
          const st = await fs.promises.stat(it.src);
          if (st.mtimeMs < chunkCutoffMs) {
            expired++;
            seenRel.add(it.rel);
            continue;
          }
        } catch {
          expired++;
          seenRel.add(it.rel);
          continue;
        }
      }
      try {
        await fs.promises.link(it.src, it.dst);
        linked++;
        seenRel.add(it.rel);
        continue;
      } catch (e) {
        if (e && e.code === 'EEXIST') {
          skipped++;
          seenRel.add(it.rel);
          continue;
        }
      }
      try {
        await fs.promises.copyFile(it.src, it.dst, fs.constants.COPYFILE_EXCL);
        copied++;
        seenRel.add(it.rel);
      } catch (e2) {
        if (e2 && e2.code === 'EEXIST') {
          skipped++;
          seenRel.add(it.rel);
        } else {
          failed++;
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => worker()));
}

const startedAt = Date.now();
if (fs.existsSync(targetDir)) {
  for (const srcRoot of srcDirs) {
    let st;
    try {
      st = fs.statSync(srcRoot);
    } catch {
      continue;
    }
    if (!st.isDirectory()) continue;
    const items = [];
    collect(srcRoot, '', items);
    await processItems(items, CARRY_CONCURRENCY);
  }
}

console.log(`[static-carry] linked=${linked} copied=${copied} skipped=${skipped} expired=${expired} failed=${failed} ms=${Date.now() - startedAt}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
