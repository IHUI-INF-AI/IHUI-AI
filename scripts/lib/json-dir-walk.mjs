/**
 * 递归列出目录下全部 .json 文件的绝对路径。
 * i18n 命名空间/语言内容检查共用同一台目录遍历器。
 */
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

export function listJsonFilesDeep(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...listJsonFilesDeep(p))
    else if (name.endsWith('.json')) out.push(p)
  }
  return out
}