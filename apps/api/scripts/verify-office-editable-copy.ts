// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 旧格式转可编辑副本真实转换验证脚本（OFFICE-CLOSE-12）。
 *
 * 直接调用产品转换服务 `convertOfficeToEditableCopy`，在真实 LibreOffice 环境下逐个转换
 * .doc/.ppt/.rtf/.odt/.odp/.ods/.docm/.xlsm/.pptm/.xlsb 并核验产物是含主文档部件的 OOXML 包。
 * 用法：`pnpm --filter @ihui/api exec tsx scripts/verify-office-editable-copy.ts --dir <样本目录>`
 * 样本目录内文件名约定为 `sample.<扩展名>`；缺少样本或 LibreOffice 不可用时以 exit 2 明示未判定。
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { EDITABLE_COPY_TARGET_EXTS } from '@ihui/shared/utils/document-capabilities'
import { convertOfficeToEditableCopy } from '../src/services/office-converter.js'

const REQUIRED_EXTS = [
  'doc',
  'ppt',
  'rtf',
  'odt',
  'odp',
  'ods',
  'docm',
  'xlsm',
  'pptm',
  'xlsb',
] as const

const dirIndex = process.argv.indexOf('--dir')
const dir = dirIndex > 0 ? (process.argv[dirIndex + 1] ?? '') : ''
if (!dir) {
  console.error('用法：tsx scripts/verify-office-editable-copy.ts --dir <样本目录>')
  process.exit(2)
}

interface Row {
  readonly ext: string
  readonly status: 'ok' | 'failed' | 'error' | 'missing-input'
  readonly targetExt?: string
  readonly bytes?: number
  readonly ms?: number
  readonly code?: string
  readonly message?: string
}

const results: Row[] = []
let failed = 0
let unavailable = 0

for (const ext of REQUIRED_EXTS) {
  const file = join(dir, `sample.${ext}`)
  if (!existsSync(file)) {
    results.push({ ext, status: 'missing-input' })
    failed += 1
    continue
  }
  const input = await readFile(file)
  const started = Date.now()
  try {
    const { buffer, targetExt } = await convertOfficeToEditableCopy(input, `sample.${ext}`)
    const mainPart =
      targetExt === 'docx'
        ? 'word/document.xml'
        : targetExt === 'pptx'
          ? 'ppt/presentation.xml'
          : 'xl/workbook.xml'
    const zipOk = buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b
    const partOk = buffer.toString('latin1').includes(mainPart)
    const expected = EDITABLE_COPY_TARGET_EXTS.get(ext)
    const ok = zipOk && partOk && targetExt === expected
    if (!ok) failed += 1
    results.push({
      ext,
      status: ok ? 'ok' : 'failed',
      targetExt,
      bytes: buffer.length,
      ms: Date.now() - started,
      ...(ok ? {} : { message: `zipOk=${zipOk} partOk=${partOk} expected=${expected ?? ''}` }),
    })
  } catch (error) {
    failed += 1
    const code = (error as { code?: string }).code ?? ''
    if (code === 'unavailable') unavailable += 1
    results.push({
      ext,
      status: 'error',
      code,
      message: error instanceof Error ? error.message : String(error),
      ms: Date.now() - started,
    })
  }
}

console.log(
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      node: process.version,
      soffice: process.env.OFFICE_SOFFICE_PATH ?? 'auto',
      results,
    },
    null,
    2,
  ),
)
if (unavailable === results.length) process.exit(2)
if (failed > 0) process.exit(1)
