import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/**
 * 以 JSON Lines（一行一个 JSON 对象）形态追加记录。
 * 空数组不建目录、不创建空文件；返回解析后的目标路径，方便调用方继续展示。
 */
export function appendJsonLines(filePath, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return filePath

  mkdirSync(dirname(resolve(filePath)), { recursive: true })
  const body = rows.map((row) => `${JSON.stringify(row)}\n`).join('')
  appendFileSync(filePath, body, 'utf8')
  return filePath
}
