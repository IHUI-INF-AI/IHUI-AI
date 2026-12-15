import { readFileSync } from 'node:fs'

/** 去掉 UTF-8 文件开头可能存在的 BOM（字节顺序标记 U+FEFF）。 */
export function stripUtf8Bom(text) {
  return typeof text === 'string' && text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text
}

/** 解析 JSON 文本，并容忍 Windows 编辑器常见的 UTF-8 BOM。 */
export function parseJsonText(text) {
  return JSON.parse(stripUtf8Bom(text))
}

/** 读取 JSON 文件；默认容忍 UTF-8 BOM。 */
export function readJsonFile(filePath) {
  return parseJsonText(readFileSync(filePath, 'utf8'))
}

/** 兼容旧脚本命名：读取带 BOM 的 JSON 文件。 */
export const readJSONStripBOM = readJsonFile
