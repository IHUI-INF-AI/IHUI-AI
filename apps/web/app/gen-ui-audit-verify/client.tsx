// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { Button } from '@ihui/ui-react'

import { fetchApi } from '@/lib/api'

type VerifyResult = {
  valid: boolean
  reason: string
  computedHash: string | null
  signature: string
}

const REASON_TEXT: Record<string, string> = {
  ok: '哈希、签名与导出包结构全部通过',
  package_invalid: '不是合法的导出包对象',
  exported_at_invalid: 'exportedAt 字段不合法',
  total_events_invalid: 'totalEvents 字段不合法',
  pages_invalid: 'pages 字段不合法',
  page_invalid: '某个页面缺少 specId / total / events',
  page_total_mismatch: '某个页面的 total 与 events 条数不一致',
  total_mismatch: 'totalEvents 与 pages 中的事件总数不一致',
  hash_mismatch: '按稳定序列化复算的 sha256 与包内 exportHash 不一致',
  signature_missing: '导出包没有 HMAC 或 Ed25519 签名',
  hmac_signature_missing: '导出包没有 HMAC 签名',
  hmac_signature_invalid: 'HMAC 签名不通过',
  public_signature_missing: '导出包没有 Ed25519 公钥签名',
  public_key_mismatch: 'publicKeyId 与当前公开公钥不一致',
  public_signature_invalid: 'Ed25519 公钥签名不通过',
  structure_invalid: '导出包结构不合法',
}

function reasonText(reason: string): string {
  return REASON_TEXT[reason] ?? `未识别的校验失败：${reason}`
}

export function VerifyClient() {
  const [fileName, setFileName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<VerifyResult | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const verifyFile = useCallback(async (file: File) => {
    setBusy(true)
    setError(null)
    setResult(null)
    setFileName(file.name)

    try {
      const text = await file.text()
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        throw new Error('文件不是合法 JSON')
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('导出包根节点必须是对象')
      }

      const result = await fetchApi<VerifyResult>('/api/gen-ui/spec-events/public/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ package: parsed }),
      })
      if (!result.success) {
        throw new Error(result.error || '验签接口调用失败')
      }
      setResult(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '验签失败')
    } finally {
      setBusy(false)
    }
  }, [])

  const onInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (file) void verifyFile(file)
    },
    [verifyFile],
  )

  const reset = useCallback(() => {
    setFileName(null)
    setError(null)
    setResult(null)
    if (inputRef.current) inputRef.current.value = ''
  }, [])

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 md:px-8">
      <header className="space-y-3">
        <p className="text-label font-medium tracking-wide text-primary">
          GEN-UI AUDIT / PUBLIC VERIFY
        </p>
        <h1 className="text-display font-semibold text-foreground md:text-3xl">
          生成式 UI 审计导出包 · 公开验签
        </h1>
        <p className="font-[weight:inherit] max-w-3xl text-body leading-6 text-muted-foreground">
          不需要登录，也不需要服务端 HMAC 密钥。上传由管理台导出的
          JSON，页面会把文件发送到本站公开验签接口， 用 Ed25519
          公钥复算稳定序列化哈希并校验签名；请求不携带 Cookie 与 CSRF token。
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="rounded-xl border border-stroke-field bg-shell-panel p-5">
          <h2 className="section-title-sm text-foreground">1. 选择导出包</h2>
          <p className="font-[weight:inherit] mt-1 text-label leading-5 text-muted-foreground">
            从管理台「导出全部」下载的 <code className="rounded bg-muted px-1">.json</code>{' '}
            原样上传，不要手改。
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={onInputChange}
          />
          <Button
            variant="outline"
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="mt-5 flex w-full flex-col items-center justify-center rounded-md border border-dashed border-stroke-field px-4 py-10 text-center transition hover:border-stroke-selected/60 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="text-body font-medium text-foreground">
              {busy ? '正在验签…' : '点击选择 JSON 导出包'}
            </span>
            <span className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
              {fileName ? `已选择：${fileName}` : '文件只发送到当前站点的公开验签 API'}
            </span>
          </Button>

          <div className="font-[weight:inherit] mt-4 flex flex-wrap items-center gap-3 text-label">
            <a
              className="rounded-md border border-stroke-field px-3 py-1.5 text-foreground hover:border-stroke-selected/60"
              href="/api/gen-ui/spec-events/public-key"
              target="_blank"
              rel="noreferrer"
            >
              查看公开公钥
            </a>
            {fileName && (
              <Button
                variant="outline"
                type="button"
                onClick={reset}
                className="rounded-md border border-stroke-field px-3 py-1.5 text-muted-foreground hover:text-foreground"
              >
                重新选择
              </Button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-stroke-field bg-shell-panel p-5">
          <h2 className="section-title-sm text-foreground">2. 校验结果</h2>

          {!result && !error && !busy && (
            <p className="font-[weight:inherit] mt-6 text-body leading-6 text-muted-foreground">
              还没有选择文件。校验结果会显示：是否通过、失败原因、复算 sha256、签名类型与公钥
              keyId。
            </p>
          )}

          {busy && (
            <div className="font-[weight:inherit] mt-6 rounded-lg border border-stroke-field bg-muted/40 px-4 py-6 text-body text-muted-foreground">
              正在读取文件并调用公开验签接口…
            </div>
          )}

          {error && (
            <div
              data-testid="gen-ui-public-verify-error"
              className="font-[weight:inherit] mt-6 rounded-lg border border-stroke-danger bg-red-50 px-4 py-4 text-body text-red-700"
            >
              验签请求失败：{error}
            </div>
          )}

          {result && (
            <div className="mt-5 space-y-4" data-testid="gen-ui-public-verify-result">
              <div
                className={
                  result.valid
                    ? 'rounded-lg border border-stroke-success bg-emerald-50 px-4 py-4'
                    : 'rounded-lg border border-stroke-danger bg-red-50 px-4 py-4'
                }
              >
                <p
                  className={
                    result.valid
                      ? 'text-base font-semibold text-emerald-700'
                      : 'text-base font-semibold text-red-700'
                  }
                >
                  {result.valid ? '校验通过' : '校验失败'}
                </p>
                <p
                  className={
                    result.valid
                      ? 'font-[weight:inherit] mt-1 text-label text-emerald-700/80'
                      : 'font-[weight:inherit] mt-1 text-label text-red-700/80'
                  }
                >
                  {reasonText(result.reason)}
                </p>
              </div>

              <dl className="font-[weight:inherit] space-y-3 text-label">
                <div>
                  <dt className="text-muted-foreground">复算 sha256</dt>
                  <dd className="mt-1 break-all font-mono text-foreground">
                    {result.computedHash ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">签名类型</dt>
                  <dd className="mt-1 font-mono text-foreground">{result.signature}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">失败原因码</dt>
                  <dd className="mt-1 font-mono text-foreground">{result.reason}</dd>
                </div>
              </dl>

              <p className="text-caption leading-5 text-muted-foreground">
                公开验签不替代外部权威时间戳或 WORM
                存证；它只证明“这个导出包与对应私钥签出的内容一致”。
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-stroke-field bg-shell-panel p-5">
        <h2 className="section-title-sm text-foreground">离线复核</h2>
        <p className="font-[weight:inherit] mt-1 text-label leading-5 text-muted-foreground">
          不信任本站时，用同一份公钥在本地跑 CLI；不需要 API、数据库或 HMAC secret。
        </p>
        <pre className="font-[weight:inherit] mt-3 overflow-x-auto rounded-lg bg-muted/60 p-4 text-label leading-6 text-foreground">
          {`pnpm --filter @ihui/api verify:gen-ui-audit-export \\
  --package <导出包.json> \\
  --public-key <ed25519-public.pem>`}
        </pre>
      </section>
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
