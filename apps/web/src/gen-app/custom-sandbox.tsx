// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 自定义代码沙箱：iframe opaque origin + postMessage 数据桥。禁止直连外网/读宿主存储。

'use client'

import * as React from 'react'
import { AlertTriangle, Loader2, RefreshCw, Shield } from 'lucide-react'

import type { GenAppBlock } from '@ihui/shared/gen-app'
import { toast } from '@/components/common'
import { cn } from '@/lib/utils'
import { useGenAppRender } from './render-context'

const BRIDGE_CHANNEL = 'ihui-gen-app-bridge'
const RESULT_CHANNEL = 'ihui-gen-app-bridge-result'

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function nonceAttribute(nonce?: string): string {
  return nonce ? ` nonce="${escapeHtmlAttribute(nonce)}"` : ''
}

/**
 * srcDoc 文档会继承父页的 CSP。CSP3 的 nonce 分支不含 'unsafe-inline'，
 * 因此自定义 HTML 里的每个内联 script 都必须带上与父页相同的 nonce，否则
 * 会出现“iframe 已挂载、脚本却完全不执行”。已有 nonce 先剥掉再统一注入，
 * 避免自定义代码自带的旧 nonce 与本次请求不匹配。
 */
function applyScriptNonce(html: string, nonce?: string): string {
  if (!nonce) return html
  return html
    .replace(/\snonce=("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/<script\b/gi, `<script${nonceAttribute(nonce)}`)
}

interface DataScope {
  collection: string
  fields?: string[]
  mode?: 'read' | 'write' | 'readwrite'
}

interface SandboxManifest {
  dataScopes?: DataScope[]
  network?: { enabled?: boolean; allowedHosts?: string[]; requireApproval?: boolean }
  actions?: string[]
  storage?: string
  assets?: boolean
}

function readManifest(block: GenAppBlock): SandboxManifest {
  const meta = block.meta ?? {}
  const manifest = meta.manifest
  if (manifest && typeof manifest === 'object') return manifest as SandboxManifest
  return {}
}

function hasScope(manifest: SandboxManifest, collection: string, mode: 'read' | 'write'): boolean {
  return (manifest.dataScopes ?? []).some((scope) => {
    if (scope.collection !== collection) return false
    const scopeMode = scope.mode ?? 'read'
    return scopeMode === 'readwrite' || scopeMode === mode
  })
}

function bridgeScript(nonce?: string): string {
  return `<script${nonceAttribute(nonce)}>
(() => {
  let seq = 0;
  const pending = new Map();
  const call = (type, payload = {}) => new Promise((resolve, reject) => {
    const id = 'req-' + (++seq);
    pending.set(id, { resolve, reject });
    parent.postMessage({ channel: '${BRIDGE_CHANNEL}', type, id, payload }, '*');
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); reject(new Error('请求超时')); }
    }, 70000);
  });
  window.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.channel !== '${RESULT_CHANNEL}' || !data.id) return;
    const item = pending.get(data.id);
    if (!item) return;
    pending.delete(data.id);
    if (data.ok) item.resolve(data.data);
    else item.reject(new Error(data.error || '请求失败'));
  });
  window.GenAppBridge = {
    query: (collection, options = {}) => call('query', { collection, ...options }),
    mutate: (collection, data) => call('mutate', { collection, data }),
    navigate: (path) => call('navigate', { path }),
    toast: (message) => call('toast', { message }),
    resize: (height) => call('resize', { height }),
    ui: {
      upload: (file) => call('upload', { file }),
    },
    net: {
      fetch: (url, options = {}) => call('net', { url, ...options }),
    },
  };
})();
</script>`
}

function buildDocument(block: GenAppBlock, nonce?: string): string {
  const baseStyle = `<style>
    *{box-sizing:border-box} body{margin:0;font-family:var(--font-sans, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif);color:#0f172a;background:#fff;line-height:1.6}
    button,input,select,textarea{font:inherit} a{color:inherit}
  </style>`
  const source = applyScriptNonce(block.code ?? '', nonce)
  if (block.type === 'custom_html') {
    const bridge = bridgeScript(nonce)
    // 桥必须先于用户代码执行：用户脚本常在页面顶部直接调用 GenAppBridge，
    // 若把 bridge 追加到 </body> 前，用户脚本已经跑完，桥对象还不存在。
    if (/<head[\s>]/i.test(source)) {
      return source.replace(/<head([^>]*)>/i, `<head$1>${bridge}`)
    }
    if (/<html[\s>]/i.test(source)) {
      return source.replace(/<html([^>]*)>/i, `<html$1><head>${bridge}</head>`)
    }
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${baseStyle}${bridge}</head><body>${source}</body></html>`
  }
  const compiled = typeof block.meta?.compiledCode === 'string' ? block.meta.compiledCode : ''
  if (!compiled) {
    return `<!doctype html><html><body style="display:flex;min-height:240px;align-items:center;justify-content:center;color:#64748b;font-size:var(--text-body, 14px)">React 区块尚未编译，请先在应用设置中发布/编译</body></html>`
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${baseStyle}</head><body><div id="root"></div>${bridgeScript(nonce)}<script${nonceAttribute(nonce)}>${compiled.replace(/<\/script/gi, '<\\/script')}</script></body></html>`
}

export function CustomSandboxBlock({ block }: { block: GenAppBlock }) {
  const ctx = useGenAppRender()
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null)
  const [height, setHeight] = React.useState(360)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [error, setError] = React.useState<string | null>(null)
  const [ready, setReady] = React.useState(false)
  const [nonce, setNonce] = React.useState('')
  const manifest = React.useMemo(() => readManifest(block), [block])
  const doc = React.useMemo(() => buildDocument(block, nonce), [block, nonce])

  React.useEffect(() => {
    const meta = document.querySelector('meta[name="ihui-csp-nonce"]')
    setNonce(meta?.getAttribute('content') ?? '')
  }, [])

  const reply = React.useCallback(
    (id: string, ok: boolean, data: unknown, errorMessage?: string) => {
      iframeRef.current?.contentWindow?.postMessage(
        { channel: RESULT_CHANNEL, id, ok, data, error: errorMessage },
        '*',
      )
    },
    [],
  )

  React.useEffect(() => {
    const handler = async (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return
      const data = event.data as
        | { channel?: string; type?: string; id?: string; payload?: Record<string, unknown> }
        | undefined
      if (!data || data.channel !== BRIDGE_CHANNEL || !data.id || !data.type) return
      const id = data.id
      const payload = data.payload ?? {}
      try {
        if (data.type === 'query') {
          const collection = String(payload.collection ?? '')
          if (!hasScope(manifest, collection, 'read')) throw new Error('该区块没有读取此集合的权限')
          const result = await ctx.listCollectionRecords(collection, { pageSize: 100 })
          reply(id, true, {
            items: result.items.map((record) => ({
              id: record.id,
              status: record.status,
              data: record.data,
              createdAt: record.createdAt,
            })),
            total: result.total,
          })
          return
        }
        if (data.type === 'mutate') {
          const collection = String(payload.collection ?? '')
          if (!hasScope(manifest, collection, 'write'))
            throw new Error('该区块没有写入此集合的权限')
          const values =
            payload.data && typeof payload.data === 'object'
              ? (payload.data as Record<string, unknown>)
              : {}
          const record = await ctx.submitCollectionRecord(collection, values)
          reply(id, true, { id: record.id, status: record.status, data: record.data })
          ctx.refresh()
          return
        }
        if (data.type === 'navigate') {
          const path = String(payload.path ?? '')
          const base = ctx.mode === 'edit' ? `/apps/${ctx.app.id}` : `/s/${ctx.app.shortCode}`
          const url = path.startsWith('/') ? path : `${base}/${path}`
          window.location.assign(url)
          reply(id, true, { ok: true })
          return
        }
        if (data.type === 'toast') {
          // 直接走平台统一 toast(sonner 代理),不再派发无人消费的自定义事件:
          // 之前 dispatchEvent('ihui:toast') 在 apps/web/src 全量没有 addEventListener,
          // 区块点了「提示」等于零副作用(桌面事件链路守门规则 D)。
          toast(String(payload.message ?? ''))
          reply(id, true, { ok: true })
          return
        }
        if (data.type === 'resize') {
          const next = Math.max(120, Math.min(2000, Number(payload.height) || 360))
          setHeight(next)
          reply(id, true, { ok: true })
          return
        }
        if (data.type === 'upload') {
          if (!manifest.assets && manifest.storage !== 'asset')
            throw new Error('该区块未申请文件上传权限')
          const file = payload.file
          if (!(file instanceof File)) throw new Error('上传内容不是文件')
          const asset = await ctx.uploadAsset(file)
          const url = await ctx.resolveAssetUrl(asset.assetId)
          reply(id, true, { assetId: asset.assetId, url, mime: asset.mime, size: asset.sizeBytes })
          return
        }
        if (data.type === 'net') {
          if (!manifest.network?.enabled) throw new Error('该区块未申请网络权限')
          const url = String(payload.url ?? '')
          let host = ''
          try {
            host = new URL(url).hostname
          } catch {
            throw new Error('URL 不合法')
          }
          const allowed = manifest.network.allowedHosts ?? []
          if (allowed.length && !allowed.includes(host))
            throw new Error(`域名 ${host} 不在权限清单内`)
          const result = await ctx.requestExternalFetch({
            blockId: block.id,
            url,
            method: String(payload.method ?? 'GET').toUpperCase(),
            body: typeof payload.body === 'string' ? payload.body : undefined,
            contentType:
              payload.headers && typeof payload.headers === 'object'
                ? String((payload.headers as Record<string, unknown>)['content-type'] ?? '')
                : undefined,
          })
          reply(id, true, result)
          return
        }
        throw new Error(`未知桥接动作：${data.type}`)
      } catch (err) {
        reply(id, false, null, err instanceof Error ? err.message : '桥接失败')
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [block.id, ctx, manifest, reply])

  const sandbox =
    'allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads'

  return (
    <section className="overflow-hidden rounded-[var(--gen-radius)] border border-[var(--gen-border)] bg-white shadow-elevation-sm">
      <div className="font-[weight:inherit] flex items-center justify-between gap-3 border-b border-[var(--gen-border)] bg-slate-50 px-4 py-2 text-label text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5" />
          自定义代码沙箱 · 独立源 · 数据桥受权限清单约束
        </span>
        <button
          type="button"
          className="inline-flex items-center gap-1 hover:text-slate-800"
          onClick={() => {
            setReady(false)
            setReloadKey((key) => key + 1)
          }}
        >
          <RefreshCw className={cn('h-3.5 w-3.5', !ready && 'animate-spin')} />
          重载
        </button>
      </div>
      {error && (
        <div className="font-[weight:inherit] flex items-center gap-2 border-b border-rose-100 bg-rose-50 px-4 py-2 text-label text-rose-700">
          <AlertTriangle className="h-3.5 w-3.5" />
          {error}
        </div>
      )}
      {!ready && (
        <div className="font-[weight:inherit] flex items-center justify-center gap-2 border-b border-[var(--gen-border)] py-2 text-label text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          沙箱加载中…
        </div>
      )}
      <iframe
        key={reloadKey}
        ref={iframeRef}
        title={`自定义区块 ${block.id}`}
        sandbox={sandbox}
        srcDoc={doc}
        style={{ height }}
        className="w-full border-0 bg-white"
        onLoad={() => setReady(true)}
        onError={() => setError('沙箱加载失败')}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
