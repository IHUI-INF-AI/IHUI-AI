// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'

vi.mock('node:child_process', () => ({
  execFile: vi.fn(),
}))

const execFileMock = vi.mocked(execFile)

import {
  convertOfficeToEditableCopy,
  OfficeConversionError,
  OFFICE_CONVERT_MAX_BYTES,
} from '../office-converter.js'
import { EDITABLE_COPY_TARGET_EXTS } from '@ihui/shared/utils/document-capabilities'
import { buildBlankOfficeFile } from '../../utils/office-blank.js'

let fakeSoffice: string

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-soffice-fake-'))
  fakeSoffice = join(dir, 'soffice.exe')
  writeFileSync(fakeSoffice, 'fake')
  process.env.OFFICE_SOFFICE_PATH = fakeSoffice
})

afterAll(() => {
  delete process.env.OFFICE_SOFFICE_PATH
})

beforeEach(() => {
  execFileMock.mockReset()
})

/** 伪造 soffice:按 --outdir 与 --convert-to 在临时目录写出对应产物文件。 */
function fakeSofficeProducesTarget(): void {
  execFileMock.mockImplementation(((
    _cmd: string,
    args: string[],
    _options: unknown,
    cb: (err: Error | null, out: { stdout: string; stderr: string }) => void,
  ) => {
    const outDir = args[args.indexOf('--outdir') + 1]!
    const targetExt = args[args.indexOf('--convert-to') + 1]!
    const inputPath = args[args.length - 1]!
    const stem = basename(inputPath).replace(/\.[^.]+$/, '')
    void writeFile(join(outDir, `${stem}.${targetExt}`), 'fake-ooxml').then(() =>
      cb(null, { stdout: '', stderr: '' }),
    )
    return {} as never
  }) as never)
}

describe('convertOfficeToEditableCopy — 目标格式参数', () => {
  it('Writer 族 .doc 转成 docx,调用 soffice 时带 --convert-to docx', async () => {
    fakeSofficeProducesTarget()
    const result = await convertOfficeToEditableCopy(Buffer.from('doc bytes-1'), '旧版文档.doc')
    expect(result.targetExt).toBe('docx')
    expect(result.buffer.toString()).toBe('fake-ooxml')
    const args = execFileMock.mock.calls[0]?.[1] ?? []
    expect(args).toContain('--convert-to')
    expect(args).toContain('docx')
  })

  it('Calc 族 .ods/.xlsb 转成 xlsx,Impress 族 .odp 转成 pptx', async () => {
    fakeSofficeProducesTarget()
    const ods = await convertOfficeToEditableCopy(Buffer.from('ods bytes-2'), '表格.ods')
    expect(ods.targetExt).toBe('xlsx')
    expect(execFileMock.mock.calls.at(-1)?.[1]).toContain('xlsx')

    const xlsb = await convertOfficeToEditableCopy(Buffer.from('xlsb bytes-3'), '表格.xlsb')
    expect(xlsb.targetExt).toBe('xlsx')

    const odp = await convertOfficeToEditableCopy(Buffer.from('odp bytes-4'), '演示.odp')
    expect(odp.targetExt).toBe('pptx')
    expect(execFileMock.mock.calls.at(-1)?.[1]).toContain('pptx')
  })

  it('不在映射表的格式按 unsupported 拒绝,不起 soffice 进程', async () => {
    await expect(
      convertOfficeToEditableCopy(Buffer.from('pdf bytes'), 'preview.pdf'),
    ).rejects.toBeInstanceOf(OfficeConversionError)
    await expect(
      convertOfficeToEditableCopy(Buffer.from('pdf bytes'), 'preview.pdf'),
    ).rejects.toMatchObject({ code: 'unsupported' })
    expect(existsSync(fakeSoffice)).toBe(true)
    expect(execFileMock).not.toHaveBeenCalled()
  })
})

describe('convertOfficeToEditableCopy — 失败与超时分支', () => {
  it('soffice 进程报错时按 failed 失败返回', async () => {
    execFileMock.mockImplementation(((
      _cmd: string,
      _args: string[],
      _options: unknown,
      cb: (err: Error) => void,
    ) => {
      cb(new Error('boom'))
      return {} as never
    }) as never)
    await expect(
      convertOfficeToEditableCopy(Buffer.from('fail bytes'), 'legacy.doc'),
    ).rejects.toMatchObject({ code: 'failed' })
  })

  it('进程被超时杀死时按 timeout 失败返回', async () => {
    execFileMock.mockImplementation(((
      _cmd: string,
      _args: string[],
      _options: unknown,
      cb: (err: Error & { killed?: boolean }) => void,
    ) => {
      cb(Object.assign(new Error('killed'), { killed: true }))
      return {} as never
    }) as never)
    await expect(
      convertOfficeToEditableCopy(Buffer.from('timeout bytes'), 'legacy.doc'),
    ).rejects.toMatchObject({ code: 'timeout' })
  })
})

describe('convertOfficeToEditableCopy — 准入与转换器不可用分支', () => {
  const ORIG_ENV = {
    PATH: process.env.PATH,
    PROGRAMFILES: process.env.PROGRAMFILES,
    PROGRAMFILES_X86: process.env['PROGRAMFILES(X86)'],
  }

  afterEach(() => {
    process.env.PATH = ORIG_ENV.PATH
    process.env.PROGRAMFILES = ORIG_ENV.PROGRAMFILES
    process.env['PROGRAMFILES(X86)'] = ORIG_ENV.PROGRAMFILES_X86
    // 回到 beforeAll 伪造的存在路径:收集阶段 beforeAll 尚未执行,不能把 OFFICE_SOFFICE_PATH
    // 恢复成 undefined,否则后续用例会误判 unavailable。
    process.env.OFFICE_SOFFICE_PATH = fakeSoffice
  })

  it('找不到 soffice 二进制时按 unavailable 拒绝,不起进程', async () => {
    process.env.PATH = ''
    process.env.OFFICE_SOFFICE_PATH = join(tmpdir(), 'missing-soffice.exe')
    process.env.PROGRAMFILES = join(tmpdir(), 'no-pf')
    process.env['PROGRAMFILES(X86)'] = join(tmpdir(), 'no-pf-x86')
    await expect(
      convertOfficeToEditableCopy(Buffer.from('legacy doc bytes'), 'legacy.doc'),
    ).rejects.toMatchObject({ code: 'unavailable' })
    expect(execFileMock).not.toHaveBeenCalled()
  })

  it('超过 50MB 上限按 too-large 拒绝,不起进程', async () => {
    const oversized = Buffer.alloc(OFFICE_CONVERT_MAX_BYTES + 1)
    await expect(
      convertOfficeToEditableCopy(oversized, 'legacy.doc'),
    ).rejects.toMatchObject({ code: 'too-large' })
    expect(execFileMock).not.toHaveBeenCalled()
  })
})

describe('convertOfficeToEditableCopy — 旧格式扩展名全量矩阵', () => {
  it('映射表内每个旧格式都裁决到本族目标并传给 soffice --convert-to', async () => {
    fakeSofficeProducesTarget()
    for (const [ext, targetExt] of EDITABLE_COPY_TARGET_EXTS) {
      execFileMock.mockClear()
      const result = await convertOfficeToEditableCopy(
        Buffer.from(`bytes-${ext}`),
        `样本.${ext}`,
      )
      expect(result.targetExt).toBe(targetExt)
      const args = execFileMock.mock.calls.at(-1)?.[1] ?? []
      expect(args).toContain('--convert-to')
      expect(args).toContain(targetExt)
    }
  })
})

describe('convertOfficeToEditableCopy — 异常样本分流', () => {
  it('空文件不被准入层额外拒绝(进入转换器,由 soffice 处理)', async () => {
    fakeSofficeProducesTarget()
    const result = await convertOfficeToEditableCopy(Buffer.alloc(0), 'legacy.doc')
    expect(result.targetExt).toBe('docx')
  })

  it('截断/损坏字节在 soffice 失败时映射 failed(不裸抛 500)', async () => {
    execFileMock.mockImplementation(((_c: unknown, _a: unknown, _o: unknown, cb: (err: Error) => void) => {
      cb(new Error('corrupt'))
      return {} as never
    }) as never)
    const docx = await buildBlankOfficeFile('docx')
    const truncated = docx.buffer.subarray(0, Math.floor(docx.buffer.length / 2))
    await expect(
      convertOfficeToEditableCopy(truncated, '损坏.doc'),
    ).rejects.toMatchObject({ code: 'failed' })
  })

  it('扩展名伪装:合法 docx 字节挂 .doc 后缀按扩展名准入,内容不匹配由 soffice 判 failed', async () => {
    execFileMock.mockImplementation(((_c: unknown, _a: unknown, _o: unknown, cb: (err: Error) => void) => {
      cb(new Error('unsupported content'))
      return {} as never
    }) as never)
    const docx = await buildBlankOfficeFile('docx')
    await expect(
      convertOfficeToEditableCopy(docx.buffer, '伪装.doc'),
    ).rejects.toMatchObject({ code: 'failed' })
  })
})
