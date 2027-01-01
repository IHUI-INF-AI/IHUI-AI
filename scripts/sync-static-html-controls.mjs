#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 把服务端/静态 HTML 页的控件基座唯一真相源同步进独立 .html 文件。
 * 真相源 = packages/shared/src/design/static-html-controls.ts
 * 用法:node scripts/sync-static-html-controls.mjs [--check]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { repoRoot } from './lib/repo-root.mjs'
import {
  STATIC_HTML_TARGETS,
  STATIC_CONTROLS_END_MARKER,
  STATIC_CONTROLS_START_MARKER,
  readStaticControlsBlock,
  readStaticControlsSource,
  renderStaticControlsBlock,
} from './lib/static-html-controls-source.mjs'
import {
  containsRawStaticControl,
  isScannedStaticHtml,
  STATIC_HTML_SCAN_PATHS,
} from './check-static-html-controls-single-source.mjs'

const checkOnly = process.argv.includes('--check')

/** 自动发现扫描面内新增的含原生控件静态 HTML/离线页,避免固定清单漏掉新页。 */
export function discoverStaticHtmlTargets(root) {
  let paths = []
  try {
    const out = execFileSync(
      'git',
      [
        '-c',
        'core.quotepath=false',
        'ls-files',
        '--cached',
        '--others',
        '--exclude-standard',
        '--',
        ...STATIC_HTML_SCAN_PATHS,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'], cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    )
    paths = out.split(/\r?\n/).filter(Boolean)
  } catch {
    return []
  }
  const found = []
  for (const rel of new Set(paths)) {
    if (!isScannedStaticHtml(rel)) continue
    let text
    try {
      text = readFileSync(resolve(root, rel), 'utf8')
    } catch {
      continue
    }
    if (containsRawStaticControl(text) || text.includes(STATIC_CONTROLS_START_MARKER)) {
      found.push(rel)
    }
  }
  return found
}

export function syncStaticControlsHtml(html, block) {
  const normalized = html.replace(/\r\n/g, '\n')
  const existing = readStaticControlsBlock(normalized)
  if (existing?.duplicate) {
    throw new Error('检测到多份 ihui-static-controls 块,请先人工合并')
  }
  if (
    (normalized.includes(STATIC_CONTROLS_START_MARKER) &&
      !normalized.includes(STATIC_CONTROLS_END_MARKER)) ||
    (normalized.includes(STATIC_CONTROLS_END_MARKER) &&
      !normalized.includes(STATIC_CONTROLS_START_MARKER))
  ) {
    throw new Error('ihui-static-controls 标记不成对')
  }
  if (existing) {
    return normalized.slice(0, existing.start) + block + normalized.slice(existing.end)
  }
  const head = /<head\b[^>]*>/i.exec(normalized)
  if (head) {
    const at = head.index + head[0].length
    return `${normalized.slice(0, at)}\n${block}${normalized.slice(at)}`
  }
  return `${block}\n${normalized}`
}

function main() {
  const root = repoRoot()
  const source = readStaticControlsSource(root)
  const block = renderStaticControlsBlock(source)
  const targets = [...new Set([...STATIC_HTML_TARGETS, ...discoverStaticHtmlTargets(root)])].sort()
  let changed = 0
  for (const rel of targets) {
    const abs = resolve(root, rel)
    const before = readFileSync(abs, 'utf8')
    const after = syncStaticControlsHtml(before, block)
    if (after === before) continue
    changed += 1
    if (checkOnly) {
      console.error(`✗ 需同步控件基座:${rel}`)
      continue
    }
    writeFileSync(abs, after, 'utf8')
    console.log(`✓ 已同步控件基座:${rel}`)
  }
  if (checkOnly && changed > 0) {
    console.error(`需要同步 ${changed} 个文件,运行 node scripts/sync-static-html-controls.mjs`)
    process.exit(1)
  }
  console.log(`静态 HTML 控件基座同步完成:更新 ${changed} 个 / 共 ${targets.length} 个`)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()
