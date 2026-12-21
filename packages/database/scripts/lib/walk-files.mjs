import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'

/** 递归列出目录下全部文件绝对路径。 */
export function walkFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walkFiles(resolve(dir, e.name)) : [resolve(dir, e.name)],
  )
}
