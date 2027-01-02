// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { fileExtOf } from '@ihui/shared/utils'
import {
  EDITABLE_COPY_INPUT_EXTS,
  EDITABLE_COPY_TARGET_EXTS,
  LIBREOFFICE_INPUT_EXTS as OFFICE_CONVERT_INPUT_EXTS,
  type EditableCopyTargetExt,
} from '@ihui/shared/utils/document-capabilities'
import { convertEditableCopyLocally } from '../utils/office-local-convert.js'

const execFileAsync = promisify(execFile)

/** 允许送进 LibreOffice 的输入扩展名:唯一能力集在 shared document-capabilities。 */
export { OFFICE_CONVERT_INPUT_EXTS }

export const OFFICE_CONVERT_MAX_BYTES = 50 * 1024 * 1024

const MAX_CONCURRENT = 2
const CACHE_MAX_ENTRIES = 8
const CACHE_MAX_BYTES = 64 * 1024 * 1024
const CACHE_MAX_ITEM_BYTES = 32 * 1024 * 1024

const cache = new Map<string, Buffer>()
let cacheBytes = 0

let running = 0
const waiters: Array<() => void> = []

type OfficeConversionErrorCode =
  'unsupported' | 'too-large' | 'unavailable' | 'timeout' | 'failed'

export class OfficeConversionError extends Error {
  readonly code: OfficeConversionErrorCode

  constructor(code: OfficeConversionErrorCode, message: string) {
    super(message)
    this.name = 'OfficeConversionError'
    this.code = code
  }
}

function discoverSoffice(): string | null {
  const explicit = process.env.OFFICE_SOFFICE_PATH?.trim()
  // 显式配置了转换器路径时,以该路径为准:不可达就直接判定不可用,不再静默 fallback
  // 到 PATH / 安装目录里的其他 soffice(版本不一致会让转换行为不确定)。
  if (explicit) {
    if (existsSync(explicit)) return explicit
    if (!explicit.includes('/') && !explicit.includes('\\')) {
      const pathDirs = (process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':')
      const hit = pathDirs
        .map((dir) => (dir ? join(dir, explicit) : null))
        .find((resolved) => resolved && existsSync(resolved))
      if (hit) return hit
    }
    return null
  }
  const pathDirs = (process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':')
  const commandNames =
    process.platform === 'win32'
      ? ['soffice.exe', 'soffice.com', 'soffice']
      : ['soffice', 'libreoffice']
  const pathCandidates = pathDirs.flatMap((dir) =>
    dir ? commandNames.map((name) => join(dir, name)) : [],
  )
  const candidates = [
    ...pathCandidates,
    ...(process.platform === 'win32'
      ? [
          // 零成本免安装部署:允许把 LibreOffice 解包到仓库 tools/libreoffice 或同宿主工具目录
          // (C:\DevEnv\tools\libreoffice,不写系统目录/注册表);API 服务工作目录是 apps/api 或
          // 仓库根,两种相对位置都探测,找不到仍按原逻辑报 unavailable。
          join(process.cwd(), 'tools', 'libreoffice', 'program', 'soffice.exe'),
          join(process.cwd(), '..', '..', 'tools', 'libreoffice', 'program', 'soffice.exe'),
          join(process.cwd(), '..', '..', '..', 'tools', 'libreoffice', 'program', 'soffice.exe'),
        ]
      : []),
    process.platform === 'win32'
      ? join(
          process.env.PROGRAMFILES ?? 'C:\\Program Files',
          'LibreOffice',
          'program',
          'soffice.exe',
        )
      : null,
    process.platform === 'win32'
      ? join(
          process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)',
          'LibreOffice',
          'program',
          'soffice.exe',
        )
      : null,
    '/usr/bin/soffice',
    '/usr/lib/libreoffice/program/soffice',
    '/Applications/LibreOffice.app/Contents/MacOS/soffice',
  ]
  for (const candidate of candidates) {
    if (!candidate) continue
    if (existsSync(candidate)) return candidate
    // 兼容 OFFICE_SOFFICE_PATH 直接写命令名(如 soffice)的部署习惯。
    if (!candidate.includes('/') && !candidate.includes('\\')) {
      for (const dir of pathDirs) {
        const resolved = dir ? join(dir, candidate) : null
        if (resolved && existsSync(resolved)) return resolved
      }
    }
  }
  return null
}

function cacheGet(key: string): Buffer | null {
  const hit = cache.get(key)
  if (!hit) return null
  // Map 的插入顺序就是 LRU 顺序:命中后挪到队尾。
  cache.delete(key)
  cache.set(key, hit)
  return hit
}

function cachePut(key: string, value: Buffer): void {
  if (value.length > CACHE_MAX_ITEM_BYTES) return
  const previous = cache.get(key)
  if (previous) {
    cache.delete(key)
    cacheBytes -= previous.length
  }
  cache.set(key, value)
  cacheBytes += value.length
  while (cache.size > CACHE_MAX_ENTRIES || cacheBytes > CACHE_MAX_BYTES) {
    const oldest = cache.keys().next().value as string | undefined
    if (!oldest) break
    const removedValue = cache.get(oldest)
    if (cache.delete(oldest) && removedValue) cacheBytes -= removedValue.length
  }
}

async function acquire(): Promise<void> {
  if (running < MAX_CONCURRENT) {
    running += 1
    return
  }
  await new Promise<void>((resolve) => waiters.push(resolve))
  running += 1
}

function release(): void {
  running -= 1
  const next = waiters.shift()
  if (next) next()
}

type OfficeConvertTargetExt = 'pdf' | EditableCopyTargetExt

/**
 * 用宿主机 LibreOffice 把 Office/OpenDocument 转成指定目标格式(PDF / docx / pptx / xlsx)。
 *
 * 只走 `soffice --headless --convert-to <target>`,不接受调用方拼命令行;输入/输出/时长
 * 都有硬上限,产物在私有临时目录生成,转换结束立即删目录。相同字节 + 目标格式 + 扩展名
 * 会命中进程内 LRU,避免文档中心重复打开同一文件时反复起 soffice。
 */
async function convertOfficeToFormat(
  input: Buffer,
  fileName: string,
  targetExt: OfficeConvertTargetExt,
  allowedInputExts: ReadonlySet<string>,
): Promise<Buffer> {
  const ext = fileExtOf(fileName)
  if (!allowedInputExts.has(ext)) {
    throw new OfficeConversionError('unsupported', `不支持的转换格式:${ext || '未知'}`)
  }
  if (input.length > OFFICE_CONVERT_MAX_BYTES) {
    throw new OfficeConversionError('too-large', '文件超过 50MB,无法在线转换')
  }

  const key = `${targetExt}:${ext}:${createHash('sha256').update(input).digest('hex')}`
  const cached = cacheGet(key)
  if (cached) return cached

  // 能自研转换的格式先在进程内完成，不依赖外部 LibreOffice；失败再回退 soffice。
  if (targetExt !== 'pdf') {
    const local = await convertEditableCopyLocally(input, ext)
    if (local) {
      cachePut(key, local)
      return local
    }
  }

  const soffice = discoverSoffice()
  if (!soffice) {
    throw new OfficeConversionError(
      'unavailable',
      '宿主机未安装 LibreOffice(soffice),无法转换旧版 Office 文档',
    )
  }

  await acquire()
  let workDir: string | null = null
  try {
    workDir = await mkdtemp(join(tmpdir(), 'ihui-office-convert-'))
    const inputPath = join(workDir, `input.${ext}`)
    const outputDir = join(workDir, 'out')
    const profileDir = join(workDir, 'profile')
    await writeFile(inputPath, input)
    // mkdtemp 只建目录;out/profile 必须显式建,soffice 不会替我们创建 --outdir。
    await mkdir(outputDir, { recursive: true })
    await mkdir(profileDir, { recursive: true })

    const args = [
      '--headless',
      '--norestore',
      '--nologo',
      '--nodefault',
      '--nofirststartwizard',
      '--nolockcheck',
      '--convert-to',
      targetExt,
      '--outdir',
      outputDir,
      `-env:UserInstallation=${pathToFileURL(profileDir).href}`,
      inputPath,
    ]

    await execFileAsync(soffice, args, {
      timeout: 60_000,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
      cwd: workDir,
    })

    const inputExt = fileExtOf(inputPath)
    const stem = inputExt ? basename(inputPath, `.${inputExt}`) : basename(inputPath)
    const expected = join(outputDir, `${stem}.${targetExt}`)
    let output: Buffer | null = null
    if (existsSync(expected)) output = await readFile(expected)
    if (!output) {
      const files = await readdir(outputDir)
      const outputName = files.find((name) => name.toLowerCase().endsWith(`.${targetExt}`))
      if (outputName) output = await readFile(join(outputDir, outputName))
    }
    if (!output) {
      throw new OfficeConversionError('failed', '转换未生成结果文件')
    }
    if (output.length > 100 * 1024 * 1024) {
      throw new OfficeConversionError('failed', '转换结果超过 100MB')
    }
    cachePut(key, output)
    return output
  } catch (error) {
    if (error instanceof OfficeConversionError) throw error
    const err = error as Error & { killed?: boolean }
    if (err.killed) {
      throw new OfficeConversionError('timeout', 'LibreOffice 转换超时')
    }
    throw new OfficeConversionError('failed', 'LibreOffice 转换失败')
  } finally {
    release()
    if (workDir) await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
  }
}

/** 用宿主机 LibreOffice 把 Office/OpenDocument 转成 PDF 预览。 */
export async function convertOfficeToPdf(input: Buffer, fileName: string): Promise<Buffer> {
  return convertOfficeToFormat(input, fileName, 'pdf', OFFICE_CONVERT_INPUT_EXTS)
}

/** 可编辑副本转换结果:字节 + 目标可编辑扩展名(OOXML 三族之一)。 */
export interface EditableCopyResult {
  buffer: Buffer
  targetExt: EditableCopyTargetExt
}

/**
 * 把旧版 Office / OpenDocument 档转成可编辑 OOXML 副本(docx / pptx / xlsx)。
 *
 * 无状态:输入字节进、输出字节出,不写原文件、不覆盖原文件;目标格式由共享能力表
 * `EDITABLE_COPY_TARGET_EXTS` 唯一裁决,不在表内的格式按 unsupported 拒绝。
 */
export async function convertOfficeToEditableCopy(
  input: Buffer,
  fileName: string,
): Promise<EditableCopyResult> {
  const ext = fileExtOf(fileName)
  const targetExt = EDITABLE_COPY_TARGET_EXTS.get(ext)
  if (!targetExt) {
    throw new OfficeConversionError('unsupported', `不支持的转换格式:${ext || '未知'}`)
  }
  const buffer = await convertOfficeToFormat(input, fileName, targetExt, EDITABLE_COPY_INPUT_EXTS)
  return { buffer, targetExt }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠