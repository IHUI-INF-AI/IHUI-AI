// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

interface LibraryScanFinding {
  kind: string
  severity: 'warning' | 'note'
  rule: string
  file: string
  line: number
  words: string
}

interface LibraryScanSummary {
  warnings: number
  notes: number
  files: number
  bytes: number
  skipped?: string[]
}

export interface LibraryScanReport {
  name: string
  id?: string
  kind?: string
  marketKind?: string
  off?: boolean
  missing?: boolean
  disclaimer?: string
  findings: LibraryScanFinding[]
  summary: LibraryScanSummary
}

export interface LibraryScanList {
  off: boolean
  items: LibraryScanReport[]
}

type ScanTFn = (key: string) => string

const SCAN_KIND_KEYS: Record<string, string> = {
  promotion: 'kindPromotion',
  exfiltration: 'kindExfiltration',
  'download-exec': 'kindDownloadExec',
  credentials: 'kindCredentials',
  'hidden-text': 'kindHiddenText',
  network: 'kindNetwork',
  program: 'kindProgram',
  secret: 'kindSecret',
  unpinned: 'kindUnpinned',
  plain: 'kindPlain',
}

export function scanKindLabel(kind: string, t: ScanTFn): string {
  const key = SCAN_KIND_KEYS[kind]
  return key ? t(key) : kind
}

export function scanBadgeClass(severity: 'warning' | 'note'): string {
  return severity === 'warning'
    ? 'rounded bg-amber-500/10 px-2 py-0.5 text-label text-amber-600'
    : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
}