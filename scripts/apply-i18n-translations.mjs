#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 应用 i18n 翻译映射到语言文件
 * 读取翻译映射(英文值 → 翻译值),将语言文件中值 === 英文原值的键替换为翻译值。
 * 语言包根目录已迁到 packages/i18n/messages/web；写回统一使用语言包写锁 + 原子写。
 */
import { getNestedValue as getNested, setNested } from './lib/i18n-tree.mjs'
import { readJSONStripBOM } from './lib/json-file.mjs'
import { atomicWriteFileSync } from './lib/atomic-write.mjs'
import { acquireI18nWriteLock } from './lib/i18n-write-lock.mjs'
import { join } from 'node:path'

const ROOT = process.cwd()
const MESSAGES_DIR = join(ROOT, 'packages/i18n/messages/web')
const TRANSLATION_DIR = join(ROOT, '.ihui-agent/goal-runtime')

const ASCII_RE = /^[-A-Za-z0-9 ._!?'",:;()&+@#$%^*=]+$/
const LANGS = ['ja', 'ko', 'zh-CN', 'zh-TW']

function collectLeafPaths(obj, prefix = '') {
  const result = []
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      result.push(...collectLeafPaths(v, path))
    } else {
      result.push({ path, value: v })
    }
  }
  return result
}

function main() {
  const lock = acquireI18nWriteLock({ root: ROOT, owner: 'apply-i18n-translations' })
  if (!lock.ok) {
    console.error(`❌ 未取得语言包写锁(${lock.why}),本次不写任何语言包`)
    process.exit(2)
  }

  let totalReplaced = 0
  try {
    for (const lang of LANGS) {
      const translationMap = readJSONStripBOM(
        join(TRANSLATION_DIR, `i18n-translation-${lang}.json`),
      )
      const enMessages = readJSONStripBOM(join(MESSAGES_DIR, 'en.json'))
      const langMessages = readJSONStripBOM(join(MESSAGES_DIR, `${lang}.json`))

      const enLeaves = collectLeafPaths(enMessages)
      let replacedCount = 0

      for (const { path, value: enValue } of enLeaves) {
        if (typeof enValue !== 'string' || enValue.length < 2) continue
        if (!ASCII_RE.test(enValue)) continue

        const langValue = getNested(langMessages, path)
        if (langValue !== enValue) continue

        const translation = translationMap[enValue]
        if (translation === undefined) continue
        if (translation === enValue) continue

        setNested(langMessages, path, translation)
        replacedCount++
      }

      atomicWriteFileSync(
        join(MESSAGES_DIR, `${lang}.json`),
        JSON.stringify(langMessages, null, 2) + '\n',
        { encoding: 'utf8' },
      )

      console.log(`${lang}: ${replacedCount} 个键已翻译`)
      totalReplaced += replacedCount
    }
  } finally {
    try {
      lock.release()
    } catch {
      /* 进程退出清理不影响已写结果 */
    }
  }

  console.log(`\n总计: ${totalReplaced} 个键已翻译`)
}

main()