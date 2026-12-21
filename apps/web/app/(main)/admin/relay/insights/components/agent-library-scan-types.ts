// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

export interface LibraryScanFinding {
  kind: string
  severity: 'warning' | 'note'
  rule: string
  file: string
  line: number
  words: string
}

export interface LibraryScanSummary {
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

export const SCAN_KIND_LABELS: Record<string, string> = {
  promotion: '广告 / 推广',
  exfiltration: '外传数据',
  'download-exec': '下载并执行代码',
  credentials: '读取凭据',
  'hidden-text': '隐藏文本',
  network: '网络访问提示',
  program: '程序文件提示',
  secret: '密钥字段提示',
  unpinned: '未锁精确版本',
  plain: '明文传输地址',
}

export const SCAN_DISCLAIMER =
  '本地静态规则扫描，不联网、不调用模型；只作提醒，可能误报，请结合原文判断，不会自动修改或删除条目。'

export function scanKindLabel(kind: string): string {
  return SCAN_KIND_LABELS[kind] ?? kind
}

export function scanBadgeClass(severity: 'warning' | 'note'): string {
  return severity === 'warning'
    ? 'rounded bg-amber-500/10 px-2 py-0.5 text-label text-amber-600'
    : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
}
