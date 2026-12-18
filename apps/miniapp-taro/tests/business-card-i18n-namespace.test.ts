// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序名片命名空间防回潮守护：
 * 2026-12-17 合并时旧快照把业务代码从 businessCardEditor 回退到 businessCard，
 * 同时词典仍留在 businessCard / businesscard 两套大小写冲突命名空间，导致 13 个名片入口
 * 文案只能回落中文兜底、其余语言全部失效。本测试钉死：
 * 1) 五语词典统一使用 businessCardEditor，不再出现大小写撞车命名空间；
 * 2) 源码里引用的全部 businessCardEditor.* 键在五语词典均有非空译文。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..', '..', '..')
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

function listTsFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === 'node_modules' || name === '__tests__' || name === 'tests') continue
      out.push(...listTsFiles(full))
    } else if (/\.(tsx?|jsx?)$/.test(name) && !/\.test\./.test(name)) {
      out.push(full)
    }
  }
  return out
}

describe('miniapp business card i18n namespace', () => {
  const messages = Object.fromEntries(
    LOCALES.map((locale) => [
      locale,
      JSON.parse(readFileSync(join(repoRoot, `packages/i18n/messages/miniapp-taro/${locale}.json`), 'utf8')),
    ]),
  ) as Record<(typeof LOCALES)[number], Record<string, unknown>>

  it('五语词典统一 businessCardEditor 且不存在大小写撞名命名空间', () => {
    for (const locale of LOCALES) {
      const dict = messages[locale]
      expect(dict.businessCardEditor, `${locale} missing businessCardEditor`).toBeTruthy()
      expect(dict.businessCard, `${locale} stale businessCard namespace back`).toBeUndefined()
      const lower = new Set<string>()
      for (const key of Object.keys(dict)) {
        expect(lower.has(key.toLowerCase()), `${locale} case-colliding key: ${key}`).toBe(false)
        lower.add(key.toLowerCase())
      }
    }
  })

  it('源码引用的 businessCardEditor 键五语均有非空译文', () => {
    const files = listTsFiles(join(repoRoot, 'apps/miniapp-taro/src'))
    const refs = new Set<string>()
    for (const file of files) {
      const src = readFileSync(file, 'utf8')
      for (const match of src.matchAll(/businessCardEditor\.(\w+)/g)) refs.add(match[1])
    }
    expect(refs.size).toBeGreaterThan(0)
    for (const locale of LOCALES) {
      const ns = messages[locale].businessCardEditor as Record<string, unknown>
      const missing = [...refs].filter((key) => typeof ns?.[key] !== 'string' || !String(ns[key]).trim())
      expect(missing, `${locale} missing businessCardEditor keys`).toEqual([])
    }
  })
})
