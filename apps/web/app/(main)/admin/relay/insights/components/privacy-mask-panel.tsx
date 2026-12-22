// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, ShieldCheck, ShieldOff } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface PrivacyStatus {
  enabled: boolean
  builtinModel: { enabled: boolean; version: string; featureKinds: string[]; threshold: number }
  externalLocalModel: { configured: boolean; model?: string; urlHost?: string; error?: string }
  policy: {
    defaultAction: string
    actions: Record<string, string>
    customRuleTags: string[]
    neverLiteralCount: number
    neverRegexCount: number
  } | null
  policyError?: string
}

interface PreviewResult {
  masked: string
  hits: number
  distinct: number
  kinds: string[]
  warnings: number
  blocked: boolean
  blockedLabels: string[]
  warnedLabels: string[]
  roundTripOk: boolean
}

const STATUS_KEY = ['admin', 'relay', 'privacy-status'] as const
const STATUS_PATH = '/api/admin/relay/privacy-status'
const PREVIEW_PATH = '/api/admin/relay/privacy-preview'

const ACTION_LABEL: Record<string, string> = {
  mask: '占位符替换',
  warn: '仅告警',
  block: '拦截',
}

export function PrivacyMaskPanel() {
  const [sample, setSample] = React.useState(
    '我叫张三，住在北京市朝阳区建国路88号，手机 13800138000，密码是 Secret12345',
  )
  const [preview, setPreview] = React.useState<PreviewResult | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')

  const q = useQuery({
    queryKey: STATUS_KEY,
    queryFn: async () => {
      const r = await fetchApi<PrivacyStatus>(STATUS_PATH)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const runPreview = async () => {
    setBusy(true)
    setErr('')
    try {
      const r = await fetchApi<PreviewResult>(PREVIEW_PATH, {
        method: 'POST',
        body: JSON.stringify({ text: sample }),
      })
      if (!r.success) throw apiFailureToError(r)
      setPreview(r.data)
    } catch (e) {
      setErr(errorMessageOr(e, String(e)))
    } finally {
      setBusy(false)
    }
  }

  const s = q.data
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            {s?.enabled ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
            ) : (
              <ShieldOff className="h-4 w-4 text-muted-foreground" aria-hidden />
            )}
            隐私脱敏
            <span
              className={
                s?.enabled
                  ? 'rounded bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
                  : 'rounded bg-muted px-2 py-0.5 text-label text-muted-foreground'
              }
            >
              {q.isLoading ? '加载中' : s?.enabled ? '已开启' : '未开启'}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            刷新状态
          </Button>
        </div>

        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : s ? (
          <div className="grid gap-2 text-label md:grid-cols-2">
            <div className="rounded-xs bg-muted/40 p-2">
              <div className="font-medium">内置上下文模型</div>
              <div className="text-muted-foreground">
                {s.builtinModel.enabled ? '已启用' : '已关闭'} · {s.builtinModel.version} · 阈值{' '}
                {s.builtinModel.threshold}
              </div>
              <div className="text-muted-foreground">
                覆盖：{s.builtinModel.featureKinds.join(' / ') || '—'}
              </div>
            </div>
            <div className="rounded-xs bg-muted/40 p-2">
              <div className="font-medium">外部本机模型</div>
              <div className="text-muted-foreground">
                {s.externalLocalModel.configured
                  ? `${s.externalLocalModel.model ?? '已配置'} @ ${s.externalLocalModel.urlHost ?? '未知地址'}`
                  : '未配置（仅走内置模型 + 规则）'}
              </div>
              {s.externalLocalModel.error ? (
                <div className="text-destructive">配置错误：{s.externalLocalModel.error}</div>
              ) : null}
            </div>
            <div className="rounded-xs bg-muted/40 p-2 md:col-span-2">
              <div className="font-medium">脱敏策略</div>
              {s.policy ? (
                <div className="text-muted-foreground">
                  默认动作：{ACTION_LABEL[s.policy.defaultAction] ?? s.policy.defaultAction} ·
                  自定义规则 {s.policy.customRuleTags.length} 条 · 白名单字面量{' '}
                  {s.policy.neverLiteralCount} · 白名单正则 {s.policy.neverRegexCount}
                  <div className="mt-1 break-all">
                    分类动作：
                    {Object.entries(s.policy.actions)
                      .map(([k, v]) => `${k}=${ACTION_LABEL[v] ?? v}`)
                      .join('，')}
                  </div>
                </div>
              ) : (
                <div className="text-destructive">策略加载失败：{s.policyError ?? '未知错误'}</div>
              )}
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-label font-medium">试一试（与真实请求走同一套脱敏，不落库）</div>
          <textarea
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            rows={3}
            maxLength={20000}
            aria-label="脱敏样例文本"
            className="w-full rounded-md bg-background p-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void runPreview()} disabled={busy || !sample.trim()}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
              试一下
            </Button>
            {err ? <span className="text-label text-destructive">{err}</span> : null}
          </div>
          {preview ? (
            <div className="space-y-1 rounded-md bg-muted/40 p-2 text-label">
              <div className="font-medium">
                脱敏结果 · 命中 {preview.hits} 处 / {preview.distinct} 个占位符 · 类型{' '}
                {preview.kinds.join('、') || '无'}
                {preview.blocked ? ` · 已拦截（${preview.blockedLabels.join('、')}）` : ''}
                {preview.warnings > 0 ? ` · 告警 ${preview.warnings}` : ''}
                {preview.roundTripOk ? ' · 还原校验通过' : ' · 还原校验不一致'}
              </div>
              <pre className="overflow-auto whitespace-pre-wrap break-all rounded-xs bg-background p-2 text-label">
                {preview.masked || '（无内容）'}
              </pre>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
