// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用文件资产病毒扫描：ClamAV INSTREAM 协议，零新增依赖。
//
// 配置：
//   GEN_APP_CLAMAV_HOST=127.0.0.1
//   GEN_APP_CLAMAV_PORT=3310
//   GEN_APP_CLAMAV_TIMEOUT_MS=10000
//   GEN_APP_CLAMAV_REQUIRED=1  # 未配置扫描器时拒绝上传，而不是降级为仅魔数校验
//
// 扫描器已配置但连接失败/超时：抛错，调用方必须拒绝上传（fail-closed）。

import { createConnection } from 'node:net'

export interface ClamScanResult {
  verdict: 'passed' | 'infected' | 'skipped'
  engine: 'clamav' | 'none'
  signature?: string
  detail?: string
}

function config() {
  const host = process.env.GEN_APP_CLAMAV_HOST?.trim()
  const port = Number(process.env.GEN_APP_CLAMAV_PORT ?? 3310)
  const timeoutMs = Math.min(
    Math.max(Number(process.env.GEN_APP_CLAMAV_TIMEOUT_MS ?? 10_000), 2_000),
    60_000,
  )
  const required = process.env.GEN_APP_CLAMAV_REQUIRED === '1'
  return { host, port: Number.isFinite(port) ? port : 3310, timeoutMs, required }
}

/**
 * 用 ClamAV INSTREAM 扫描内存中的文件。
 * 未配置扫描器时返回 skipped；配置了但不可用/超时则抛错。
 */
export async function scanGenAppAsset(buffer: Buffer): Promise<ClamScanResult> {
  const { host, port, timeoutMs, required } = config()
  if (!host) {
    if (required) {
      throw new Error('病毒扫描器未配置：GEN_APP_CLAMAV_HOST 缺失，且 GEN_APP_CLAMAV_REQUIRED=1')
    }
    return {
      verdict: 'skipped',
      engine: 'none',
      detail: '未配置 ClamAV，仅执行上传魔数与危险特征校验',
    }
  }

  const response = await withTimeout(
    scanStream(host, port, buffer),
    timeoutMs,
    `ClamAV 扫描超时（${timeoutMs}ms）`,
  )
  const text = response.trim()
  if (/FOUND/i.test(text)) {
    const signature = text
      .replace(/^stream:\s*/i, '')
      .replace(/\s+FOUND.*$/i, '')
      .trim()
    return {
      verdict: 'infected',
      engine: 'clamav',
      signature: signature || 'unknown',
      detail: text.slice(0, 200),
    }
  }
  if (/\bOK\b/i.test(text)) {
    return { verdict: 'passed', engine: 'clamav' }
  }
  throw new Error(`ClamAV 返回无法识别：${text.slice(0, 200)}`)
}

function scanStream(host: string, port: number, buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port })
    let settled = false
    let response = ''
    const finish = (err: Error | null, value?: string) => {
      if (settled) return
      settled = true
      socket.destroy()
      if (err) reject(err)
      else resolve(value ?? '')
    }

    socket.setNoDelay(true)
    socket.on('error', (err) => finish(err))
    socket.on('close', () => {
      if (!settled) finish(new Error('ClamAV 在返回结果前关闭连接'))
    })
    socket.on('data', (chunk) => {
      response += chunk.toString('utf8')
      if (/FOUND/i.test(response) || /\bOK\b/i.test(response)) {
        finish(null, response)
      }
    })
    socket.on('connect', () => {
      // ClamAV 的 INSTREAM 协议：命令以 \0 结束，随后是「长度(4字节大端) + 数据」块，0 长度结束。
      socket.write('zINSTREAM\0')
      let offset = 0
      const CHUNK = 64 * 1024
      const pump = () => {
        while (offset < buffer.length) {
          const end = Math.min(offset + CHUNK, buffer.length)
          const payload = buffer.subarray(offset, end)
          const head = Buffer.alloc(4)
          head.writeUInt32BE(payload.length, 0)
          const canContinue = socket.write(Buffer.concat([head, payload]))
          offset = end
          if (!canContinue) {
            socket.once('drain', pump)
            return
          }
        }
        socket.write(Buffer.alloc(4))
      }
      pump()
    })
  })
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
