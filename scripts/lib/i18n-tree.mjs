// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n 语言包树的共用操作 —— 脚本层单源。
 *
 * 立因(2026-12-15,§0.6):
 * - collectLeafValues 在 analyze-unique-i18n-values / check-i18n-keys / export-untranslated-i18n /
 *   translate-i18n-batch 四份逐字同体(扁平化点号键 → 叶子值);
 * - setNested 在 apply-i18n-translations / apply-translation-fallback / export-untranslated-i18n
 *   三份逐字同体(第三份叫 setNestedValue,语义相同)。
 * 语言包结构一变要改六处,正是「第二套实现」的典型;收成这一份。
 */

/**
 * 把嵌套语言包扁平成 `点号路径 → 叶子值` 的 Map(数组按叶子处理,不展开)。
 *
 * @param {Record<string, unknown>} obj
 * @param {string} prefix 递归用的前缀(调用方一般不传)
 * @returns {Map<string, unknown>}
 */
import { readJsonFile } from './json-file.mjs'
import { join } from 'node:path'

export function collectLeafValues(obj, prefix = '') {
  const map = new Map()
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [p, val] of collectLeafValues(v, path)) map.set(p, val)
    } else {
      map.set(path, v)
    }
  }
  return map
}

/** 按点号路径读取嵌套语言包值；任一段缺失或非对象时返回 undefined。 */
export function getNestedValue(obj, dotPath) {
  let cur = obj
  for (const k of dotPath.split('.')) {
    if (!cur || typeof cur !== 'object' || !(k in cur)) return undefined
    cur = cur[k]
  }
  return cur
}

/**
 * 按 `a.b.c` 点号路径写值,中间层不存在或不是对象时补 `{}`。
 *
 * @param {Record<string, unknown>} obj
 * @param {string} dotPath
 * @param {unknown} value
 */
export function setNested(obj, dotPath, value) {
  const keys = dotPath.split('.')
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (!(keys[i] in cur) || typeof cur[keys[i]] !== 'object') {
      cur[keys[i]] = {}
    }
    cur = cur[keys[i]]
  }
  cur[keys[keys.length - 1]] = value
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 递归收集语言包叶子节点为 { key, value } 列表(数组与标量都算叶子)。
 * i18n-apply 与 i18n-diff 共用,禁止再各写一份。
 */
export function collectLeafEntries(obj, prefix = '') {
  const entries = []
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      entries.push(...collectLeafEntries(v, p))
    } else {
      entries.push({ key: p, value: v })
    }
  }
  return entries
}

/**
 * 深合并两份语言包:对象逐键递归,数组/标量以覆盖侧为准;
 * 覆盖值为 undefined 时保留基线键。
 */
export function mergeMessages(base, over) {
  const out = { ...base }
  for (const k of Object.keys(over)) {
    const v = over[k]
    const b = out[k]
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      b &&
      typeof b === 'object' &&
      !Array.isArray(b)
    ) {
      out[k] = mergeMessages(b, v)
    } else if (v !== undefined) {
      out[k] = v
    }
  }
  return out
}

/** 读取某语言的原始 JSON 语言包文件(语言包目录唯一取数出口)。 */
export function loadLocaleJson(msgDir, lang) {
  return readJsonFile(join(msgDir, `${lang}.json`))
}

/** 按点号路径删除叶子值；删除后若父级对象变空则一并回收，避免留下空壳命名空间。 */
export function deleteNested(obj, dotPath) {
  const keys = dotPath.split('.')
  const stack = []
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur || typeof cur !== 'object' || !(keys[i] in cur)) return false
    stack.push([cur, keys[i]])
    cur = cur[keys[i]]
  }
  const leaf = keys[keys.length - 1]
  if (!cur || typeof cur !== 'object' || !(leaf in cur)) return false
  delete cur[leaf]
  for (let i = stack.length - 1; i >= 0; i--) {
    const [parent, key] = stack[i]
    const value = parent[key]
    if (value && typeof value === 'object' && Object.keys(value).length === 0) {
      delete parent[key]
    } else {
      break
    }
  }
  return true
}
