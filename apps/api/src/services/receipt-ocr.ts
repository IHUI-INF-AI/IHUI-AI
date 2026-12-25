// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 退回回单本地 OCR（Node 侧调度）。
 *
 * 为什么不走 ai-service 的 FastAPI 路由：2026-11-29 实测只要父进程 import
 * FastAPI/Starlette，子进程里的 ONNX 推理就会连同父进程一起静默退出；
 * 由 Node API 直接拉起独立的 Python worker 则稳定。
 *
 * 约束：图片只在临时文件里停留一次请求的时间，读完立即删除；不写日志。
 */

import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

function resolveOcrAsset(relative: string, legacy: string): string {
  const candidates = [
    path.resolve(process.cwd(), 'apps/ai-service', relative),
    path.resolve(process.cwd(), '../ai-service', relative),
    path.resolve(process.cwd(), relative),
    legacy,
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]!
}

const DEFAULT_PYTHON =
  process.env.RECEIPT_OCR_PYTHON ||
  resolveOcrAsset(path.join('.venv', 'Scripts', 'python.exe'), 'C:\\IHUI-AI\\apps\\ai-service\\.venv\\Scripts\\python.exe')
const DEFAULT_WORKER =
  process.env.RECEIPT_OCR_WORKER ||
  resolveOcrAsset(path.join('scripts', 'ocr_receipt_worker.py'), 'C:\\IHUI-AI\\apps\\ai-service\\scripts\\ocr_receipt_worker.py')

interface ReceiptOcrResult {
  text: string
  lines: Array<{ text: string; score: number | null }>
}

function isDisabled(): boolean {
  return process.env.NODE_ENV === 'test' || process.env.RECEIPT_OCR_DISABLED === '1'
}

/**
 * 识别退回回单截图。
 * 返回 null 表示本机 OCR 不可用（缺 Python/worker/依赖），调用方回退多模态模型；
 * 其他错误抛 ReceiptOcrError，由调用方决定是否降级。
 */
export async function ocrReceiptText(image: string): Promise<ReceiptOcrResult | null> {
  if (isDisabled()) return null
  const python = process.env.RECEIPT_OCR_PYTHON || DEFAULT_PYTHON
  const worker = process.env.RECEIPT_OCR_WORKER || DEFAULT_WORKER
  const comma = image.indexOf(',')
  if (comma < 0) return null
  const payloadPath = path.join(
    os.tmpdir(),
    `ihui-receipt-ocr-${Date.now()}-${randomBytes(6).toString('hex')}.json`,
  )
  try {
    await fs.writeFile(
      payloadPath,
      JSON.stringify({ image: image.slice(comma + 1).replace(/\s+/g, '') }),
      { encoding: 'utf8', mode: 0o600 },
    )
    const { stdout } = await execFileAsync(python, ['-u', worker, '--file', payloadPath], {
      timeout: 90_000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
      encoding: 'utf8',
      env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
    })
    const parsed = JSON.parse(stdout.trim() || '{}') as {
      text?: string
      lines?: Array<{ text?: string; score?: number | null }>
      error?: string
    }
    if (parsed.error) return null
    const text = String(parsed.text ?? '').trim()
    if (!text) return null
    return {
      text,
      lines: (parsed.lines ?? [])
        .map((line) => ({ text: String(line.text ?? '').trim(), score: line.score ?? null }))
        .filter((line) => line.text),
    }
  } catch {
    // 缺解释器、缺模型、超时都视为本机 OCR 不可用；不把图片内容带进错误。
    return null
  } finally {
    await fs.unlink(payloadPath).catch(() => undefined)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠