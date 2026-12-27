/**
 * 工作区文件重命名与副本命名规则（2026-12-27 立，P16）。
 *
 * 单一真相源：
 * - 重命名只改展示名，保留原文件扩展名；非法路径/控制字符统一替换为下划线；
 * - 创建副本自动避开同项目已占用名称，重名时追加「(2)」「(3)」…；
 * - 服务端路由与前端输入校验共用同一套规则，不各自维护第二份。
 */

export const MAX_FILE_NAME_LENGTH = 120

const INVALID_FILE_NAME_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g

export interface SplitFileName {
  base: string
  ext: string
}

/** 拆出最后一个扩展名；隐藏文件（.gitignore）与无扩展名文件视为无扩展名。 */
export function splitFileName(name: string): SplitFileName {
  const trimmed = name.trim()
  const dot = trimmed.lastIndexOf('.')
  if (dot <= 0 || dot === trimmed.length - 1) return { base: trimmed, ext: '' }
  return { base: trimmed.slice(0, dot), ext: trimmed.slice(dot) }
}

function sanitizeBase(raw: string, maxLength: number): string {
  return raw
    .replace(INVALID_FILE_NAME_CHARS, '_')
    .replace(/\s+/g, ' ')
    .replace(/^\.+|\.+$/g, '')
    .trim()
    .slice(0, Math.max(1, maxLength))
    .trim()
}

/**
 * 规范化重命名输入：保留原扩展名，允许用户输入带原扩展名或只输入文件名主体。
 * 返回 null 表示清理后为空，调用方必须拒绝（不能静默改回原名）。
 */
export function normalizeFileRename(input: string, originalName: string): string | null {
  const original = splitFileName(originalName)
  const ext = original.ext
  let raw = (input ?? '').trim()
  if (ext && raw.toLowerCase().endsWith(ext.toLowerCase())) {
    raw = raw.slice(0, raw.length - ext.length)
  }
  const base = sanitizeBase(raw, MAX_FILE_NAME_LENGTH - ext.length)
  if (!base) return null
  return `${base}${ext}`
}

/**
 * 在已占用名称中生成唯一文件名：优先用 desiredName，冲突时在扩展名前追加 (2)、(3)…
 */
export function uniqueFileName(desiredName: string, existingNames: readonly string[]): string {
  const trimmed = desiredName.trim()
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()))
  if (!taken.has(trimmed.toLowerCase())) return trimmed
  const { base, ext } = splitFileName(trimmed)
  for (let index = 2; index < 10000; index += 1) {
    const candidate = `${base} (${index})${ext}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
  return `${base} (${Date.now()})${ext}`
}

/** 生成「副本」默认名：`原名 副本.ext`，已占用时自动递增。 */
export function buildCopyFileName(
  originalName: string,
  existingNames: readonly string[],
  copyLabel = '副本',
): string {
  const { base, ext } = splitFileName(originalName)
  const label = sanitizeBase(copyLabel, 24) || '副本'
  return uniqueFileName(`${base} ${label}${ext}`, existingNames)
}