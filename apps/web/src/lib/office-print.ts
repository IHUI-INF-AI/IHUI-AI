// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { apiOrThrow, fetchApi } from './api'
import type { PrintOrientation, PrintPaper } from './print-pages'

export type PrintDuplex = 'simplex' | 'vertical' | 'horizontal'

export interface LocalPrinter {
  readonly name: string
  readonly driver: string
  readonly port: string
  readonly status: string
  readonly statusLabel: string
  readonly isDefault: boolean
  readonly isValid: boolean
  readonly isVirtual: boolean
  readonly workOffline: boolean
  readonly canDuplex: boolean
  readonly paperSizes: readonly string[]
}

export interface LocalPrinterList {
  readonly supported: boolean
  readonly printers: readonly LocalPrinter[]
}

export interface LocalPrintJobPayload {
  readonly printer: string
  readonly documentName: string
  readonly paper: PrintPaper
  readonly orientation: PrintOrientation
  readonly copies: number
  readonly duplex?: PrintDuplex
  readonly pages: readonly string[]
}

export interface LocalPrintResult {
  readonly submitted: boolean
  readonly printer: string
  readonly pages: number
  readonly copies: number
  readonly duplex?: PrintDuplex
}

const PRINTER_STORAGE_KEY = 'ihui.office.print.printer'

export async function fetchLocalPrinters(): Promise<LocalPrinterList> {
  const result = await fetchApi<LocalPrinterList>('/api/office/printers', { timeoutMs: 20_000 })
  if (!result.success) throw new Error(result.error || '读取本机打印机失败')
  return result.data ?? { supported: false, printers: [] }
}

export async function submitLocalPrintJob(
  payload: LocalPrintJobPayload,
): Promise<LocalPrintResult> {
  return apiOrThrow<LocalPrintResult>('/api/office/print', {
    method: 'POST',
    body: JSON.stringify(payload),
    // 上限 200 页的本机打印：页图上传 + 服务端 PowerShell 编译/写临时图/提交打印队列，
    // 120s 在黑图较多的大文档上会误超时；留足 5 分钟。
    timeoutMs: 300_000,
  })
}

export function preferredPrinterName(
  printers: readonly LocalPrinter[],
  remembered?: string | null,
): string {
  const usable = printers.filter((item) => item.isValid && !item.workOffline)
  const physical = usable.filter((item) => !item.isVirtual)
  if (remembered) {
    const hit = physical.find((item) => item.name === remembered)
    if (hit) return remembered
  }
  const physicalDefault = physical.find((item) => item.isDefault)
  if (physicalDefault) return physicalDefault.name
  const firstPhysical = physical[0]
  if (firstPhysical) return firstPhysical.name
  if (remembered) {
    const anyHit = usable.find((item) => item.name === remembered)
    if (anyHit) return remembered
  }
  const anyDefault = usable.find((item) => item.isDefault)
  if (anyDefault) return anyDefault.name
  return usable[0]?.name ?? printers[0]?.name ?? ''
}

export function readRememberedPrinter(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(PRINTER_STORAGE_KEY)
  } catch {
    return null
  }
}

export function rememberPrinter(name: string): void {
  if (typeof window === 'undefined' || !name) return
  try {
    window.localStorage.setItem(PRINTER_STORAGE_KEY, name)
  } catch {
    // 隐私模式/存储被禁用时不影响本次打印
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
