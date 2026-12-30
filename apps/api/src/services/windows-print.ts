// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export type PrintPaper = 'A4' | 'A3' | 'Letter'
export type PrintOrientation = 'portrait' | 'landscape'
export type PrintDuplex = 'simplex' | 'vertical' | 'horizontal'

/** 单次打印任务页数上限（与前端 print-pages.ts 的 MAX_PRINT_PAGES 同值）。 */
export const MAX_PRINT_PAGES = 200

export function normalizePrintDuplex(value: unknown): PrintDuplex {
  return value === 'vertical' || value === 'horizontal' ? value : 'simplex'
}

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

export interface LocalPrinterListResult {
  readonly supported: boolean
  readonly printers: readonly LocalPrinter[]
}

export interface PrintImagesJob {
  readonly printer: string
  readonly documentName?: string
  readonly paper: PrintPaper
  readonly orientation: PrintOrientation
  readonly copies: number
  /** 单面或双面（长边/短边翻转）；未传按单面处理。 */
  readonly duplex?: PrintDuplex
  /** data:image/(jpeg|png);base64,... 或纯 base64 的页面图；按页序打印。 */
  readonly pages: readonly string[]
  /** 仅校验打印机和页面图可读，不真正送入打印队列；用于验收。 */
  readonly dryRun?: boolean
}

const LIST_SCRIPT = `$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Drawing
$items = @()
foreach ($p in (Get-CimInstance Win32_Printer)) {
  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.PrinterSettings.PrinterName = [string]$p.Name
  $papers = @()
  $canDuplex = $false
  if ($doc.PrinterSettings.IsValid) {
    $canDuplex = [bool]$doc.PrinterSettings.CanDuplex
    foreach ($s in $doc.PrinterSettings.PaperSizes) {
      if ($s.PaperName -in @('A4', 'A3', 'Letter')) { $papers += $s.PaperName }
    }
  }
  $items += [pscustomobject]@{
    name = [string]$p.Name
    driver = [string]$p.DriverName
    port = [string]$p.PortName
    status = [string]$p.PrinterStatus
    isDefault = [bool]$p.Default
    isValid = [bool]$doc.PrinterSettings.IsValid
    workOffline = [bool]$p.WorkOffline
    canDuplex = [bool]$canDuplex
    paperSizes = @($papers | Select-Object -Unique)
  }
}
ConvertTo-Json -InputObject @($items) -Depth 4 -Compress
`

const PRINT_SCRIPT = `$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Drawing
$source = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Printing;
using System.IO;

public static class IhuiPrintBridge
{
    public static string PrintPages(string printerName, string documentName, string paperName, bool landscape, int copies, string duplexMode, string[] files, bool dryRun)
    {
        if (string.IsNullOrWhiteSpace(printerName)) throw new ArgumentException("缺少打印机名称");
        if (files == null || files.Length == 0) throw new ArgumentException("缺少待打印页面");

        foreach (string file in files)
        {
            if (!File.Exists(file)) throw new FileNotFoundException("待打印页面不存在", file);
            using (Image check = Image.FromFile(file))
            {
                if (check.Width <= 0 || check.Height <= 0) throw new InvalidOperationException("页面图片无效");
            }
        }

        using (PrintDocument doc = new PrintDocument())
        {
            doc.PrinterSettings.PrinterName = printerName;
            if (!doc.PrinterSettings.IsValid) throw new InvalidOperationException("打印机不可用或未连接");

            string normalizedDuplex = (duplexMode ?? "").Trim().ToLowerInvariant();
            if (normalizedDuplex == "vertical" || normalizedDuplex == "horizontal")
            {
                if (!doc.PrinterSettings.CanDuplex) throw new InvalidOperationException("所选打印机不支持自动双面打印");
                doc.PrinterSettings.Duplex = normalizedDuplex == "vertical" ? Duplex.Vertical : Duplex.Horizontal;
            }
            else if (normalizedDuplex == "simplex" && doc.PrinterSettings.CanDuplex)
            {
                doc.PrinterSettings.Duplex = Duplex.Simplex;
            }

            if (dryRun)
            {
                return "OK:" + files.Length.ToString();
            }

            doc.DocumentName = string.IsNullOrWhiteSpace(documentName) ? "智汇AI 办公打印" : documentName;
            if (copies > 1)
            {
                doc.PrinterSettings.Copies = (short)Math.Min(copies, 99);
            }

            if (!string.IsNullOrWhiteSpace(paperName))
            {
                foreach (PaperSize candidate in doc.PrinterSettings.PaperSizes)
                {
                    if (string.Equals(candidate.PaperName, paperName, StringComparison.OrdinalIgnoreCase))
                    {
                        doc.DefaultPageSettings.PaperSize = candidate;
                        break;
                    }
                }
            }

            doc.DefaultPageSettings.Landscape = landscape;
            doc.DefaultPageSettings.Margins = new Margins(30, 30, 30, 30);

            int index = 0;
            doc.PrintPage += delegate(object sender, PrintPageEventArgs e)
            {
                using (Image image = Image.FromFile(files[index]))
                {
                    Rectangle bounds = e.MarginBounds;
                    double scale = Math.Min((double)bounds.Width / image.Width, (double)bounds.Height / image.Height);
                    if (scale <= 0) scale = 1;
                    int width = (int)Math.Floor(image.Width * scale);
                    int height = (int)Math.Floor(image.Height * scale);
                    int x = bounds.X + Math.Max(0, (bounds.Width - width) / 2);
                    int y = bounds.Y + Math.Max(0, (bounds.Height - height) / 2);
                    e.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    e.Graphics.SmoothingMode = SmoothingMode.HighQuality;
                    e.Graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    e.Graphics.DrawImage(image, new Rectangle(x, y, width, height));
                }
                index++;
                e.HasMorePages = index < files.Length;
            };
            doc.Print();
            return "OK:" + files.Length.ToString();
        }
    }
}
'@
Add-Type -TypeDefinition $source -ReferencedAssemblies @('System.Drawing')
$job = Get-Content -LiteralPath $env:IHUI_PRINT_JOB_FILE -Raw -Encoding UTF8 | ConvertFrom-Json
$pages = @($job.pages | ForEach-Object { [string]$_ })
$copies = 1
if ($null -ne $job.copies) { $copies = [int]$job.copies }
$landscape = ([string]$job.orientation -eq 'landscape')
$duplex = [string]$job.duplex
$dryRun = ($null -ne $job.dryRun -and [bool]$job.dryRun)
$result = [IhuiPrintBridge]::PrintPages([string]$job.printer, [string]$job.documentName, [string]$job.paper, $landscape, $copies, $duplex, [string[]]$pages, $dryRun)
Write-Output $result
`

const STATUS_LABELS: Readonly<Record<string, string>> = {
  '1': '其他',
  '2': '未知',
  '3': '空闲',
  '4': '打印中',
  '5': '预热中',
  '6': '已停止',
  '7': '离线',
  '8': '已暂停',
  '9': '错误',
  '10': '忙碌',
  '11': '不可用',
  '12': '等待中',
  '13': '处理中',
  '14': '初始化中',
  '15': '省电模式',
  '16': '待删除',
  '17': '需要人工处理',
}

export function isVirtualPrinterName(name: string): boolean {
  return /pdf|xps|onenote|fax|portprompt|virtual/i.test(name)
}

export function printerStatusLabel(status: string): string {
  return STATUS_LABELS[status.trim()] ?? (status.trim() || '未知')
}

export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false
  const normalized = address.trim().toLowerCase()
  return (
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '::ffff:127.0.0.1' ||
    normalized.startsWith('127.')
  )
}

/**
 * 判断请求是否确实来自运行 API 的这台电脑。
 * 云端部署时后端经本机反向代理收请求，remoteAddress 也是回环，所以还要看 X-Forwarded-For
 * 的首跳；只有首跳也是回环才视为本机打印，避免远程用户借用服务器打印机。
 */
export function isLocalPrintRequest(
  remoteAddress: string | undefined,
  forwardedFor?: string | string[],
): boolean {
  if (!isLoopbackAddress(remoteAddress)) return false
  if (!forwardedFor) return true
  const raw = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor
  const firstHop = raw?.split(',')[0]?.trim()
  return !firstHop || isLoopbackAddress(firstHop)
}

function encodePowerShell(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64')
}

async function runWindowsPowerShell(script: string, env?: NodeJS.ProcessEnv): Promise<string> {
  const { stdout } = await execFileAsync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-WindowStyle',
      'Hidden',
      '-EncodedCommand',
      encodePowerShell(script),
    ],
    {
      encoding: 'utf8',
      timeout: 60_000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, ...env },
    },
  )
  return stdout.trim()
}

function parsePrinterJson(stdout: string): LocalPrinter[] {
  const text = stdout.trim()
  if (!text) return []
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  const jsonText = start >= 0 && end >= start ? text.slice(start, end + 1) : text
  const parsed: unknown = JSON.parse(jsonText)
  const rows = Array.isArray(parsed) ? parsed : parsed ? [parsed] : []
  return rows
    .map((row): LocalPrinter | null => {
      if (!row || typeof row !== 'object') return null
      const item = row as Record<string, unknown>
      const name = String(item.name ?? '').trim()
      if (!name) return null
      const status = String(item.status ?? '').trim()
      const paperSizes = Array.isArray(item.paperSizes)
        ? item.paperSizes.map((v) => String(v)).filter(Boolean)
        : []
      return {
        name,
        driver: String(item.driver ?? '').trim(),
        port: String(item.port ?? '').trim(),
        status,
        statusLabel: printerStatusLabel(status),
        isDefault: Boolean(item.isDefault),
        isValid: Boolean(item.isValid),
        isVirtual: isVirtualPrinterName(name),
        workOffline: Boolean(item.workOffline),
        canDuplex: Boolean(item.canDuplex),
        paperSizes,
      }
    })
    .filter((item): item is LocalPrinter => item !== null)
}

export async function listLocalPrinters(): Promise<LocalPrinterListResult> {
  if (process.platform !== 'win32') return { supported: false, printers: [] }
  const stdout = await runWindowsPowerShell(LIST_SCRIPT)
  return { supported: true, printers: parsePrinterJson(stdout) }
}

function decodePageImage(page: string, index: number): Buffer {
  const trimmed = page.trim()
  const match = /^data:image\/(?:jpeg|jpg|png);base64,([\s\S]+)$/i.exec(trimmed)
  const base64 = match?.[1] ?? trimmed
  const compact = base64.replace(/\s+/g, '')
  if (!compact || !/^[A-Za-z0-9+/=]+$/.test(compact)) {
    throw new Error(`第 ${index + 1} 页图像格式无效`)
  }
  const buffer = Buffer.from(compact, 'base64')
  if (buffer.length === 0) throw new Error(`第 ${index + 1} 页图像为空`)
  return buffer
}

export async function printImagePages(
  job: PrintImagesJob,
): Promise<{ pages: number; dryRun: boolean }> {
  if (process.platform !== 'win32') throw new Error('当前系统不支持本机直连打印')
  if (job.pages.length === 0) throw new Error('没有可打印的页面')
  if (job.pages.length > MAX_PRINT_PAGES) throw new Error(`一次最多打印 ${MAX_PRINT_PAGES} 页`)
  const copies = Math.max(1, Math.min(99, Math.trunc(job.copies || 1)))
  const printer = job.printer.trim()
  if (!printer) throw new Error('请选择打印机')

  const dir = await mkdtemp(join(tmpdir(), 'ihui-print-'))
  try {
    const pageFiles: string[] = []
    for (const [i, page] of job.pages.entries()) {
      const bytes = decodePageImage(page, i)
      const file = join(dir, `page-${String(i + 1).padStart(3, '0')}.jpg`)
      await writeFile(file, bytes)
      pageFiles.push(file)
    }
    const jobFile = join(dir, 'job.json')
    await writeFile(
      jobFile,
      JSON.stringify({
        printer,
        documentName: job.documentName || '智汇AI 办公打印',
        paper: job.paper,
        orientation: job.orientation,
        copies,
        duplex: normalizePrintDuplex(job.duplex),
        pages: pageFiles,
        dryRun: Boolean(job.dryRun),
      }),
      'utf8',
    )
    const stdout = await runWindowsPowerShell(PRINT_SCRIPT, { IHUI_PRINT_JOB_FILE: jobFile })
    if (!/^OK:\d+/.test(stdout.trim())) {
      throw new Error('打印驱动未确认任务已提交')
    }
    return { pages: job.pages.length, dryRun: Boolean(job.dryRun) }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}
