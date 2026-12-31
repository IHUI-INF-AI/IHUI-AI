// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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
} from '../office-converter.js'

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
  execFileMock.mockImplementation(
    (
      _cmd: string,
      args: string[],
      _options: unknown,
      cb: (err: Error | null, out: { stdout: string; stderr: string }) => void,
    ) => {
      const outDir = args[args.indexOf('--outdir') + 1]
      const targetExt = args[args.indexOf('--convert-to') + 1]
      const inputPath = args[args.length - 1]
      const stem = basename(inputPath).replace(/\.[^.]+$/, '')
      void writeFile(join(outDir, `${stem}.${targetExt}`), 'fake-ooxml').then(() =>
        cb(null, { stdout: '', stderr: '' }),
      )
    },
  )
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
    execFileMock.mockImplementation(
      (_cmd: string, _args: string[], _options: unknown, cb: (err: Error) => void) => {
        cb(new Error('boom'))
      },
    )
    await expect(
      convertOfficeToEditableCopy(Buffer.from('fail bytes'), 'legacy.doc'),
    ).rejects.toMatchObject({ code: 'failed' })
  })

  it('进程被超时杀死时按 timeout 失败返回', async () => {
    execFileMock.mockImplementation(
      (_cmd: string, _args: string[], _options: unknown, cb: (err: Error & { killed?: boolean }) => void) => {
        cb(Object.assign(new Error('killed'), { killed: true }))
      },
    )
    await expect(
      convertOfficeToEditableCopy(Buffer.from('timeout bytes'), 'legacy.doc'),
    ).rejects.toMatchObject({ code: 'timeout' })
  })
})
