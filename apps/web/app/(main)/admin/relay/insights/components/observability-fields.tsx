// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { Input, Label, Switch } from '@ihui/ui-react'
import type { OtelSettings } from './observability-types'

interface ObservabilityFieldsProps {
  form: OtelSettings
  onPatch: (next: Partial<OtelSettings>) => void
}

export function ObservabilityFields({ form, onPatch }: ObservabilityFieldsProps) {
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="otel-endpoint">
            OTLP HTTP endpoint（自动追加 /v1/traces 与 /v1/metrics）
          </Label>
          <Input
            id="otel-endpoint"
            value={form.endpoint}
            onChange={(e) => onPatch({ endpoint: e.target.value })}
            placeholder="http://localhost:4318"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="otel-headers">请求头（逗号分隔 name=value，空格等用百分号编码）</Label>
          <textarea
            id="otel-headers"
            value={form.headers}
            onChange={(e) => onPatch({ headers: e.target.value })}
            placeholder="Authorization=Bearer%20token"
            rows={2}
            className="w-full rounded-md bg-background px-2 py-1.5 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          />
        </div>
      </div>

      <div className="grid gap-2 text-label md:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>启用 OTLP 导出</span>
          <Switch
            checked={form.enabled}
            onCheckedChange={(on) => onPatch({ enabled: on })}
            aria-label="启用 OTLP 导出"
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>同时导出 OTLP 指标（调用数/token/耗时/费用）</span>
          <Switch
            checked={form.metrics}
            onCheckedChange={(on) => onPatch({ metrics: on })}
            aria-label="导出 OTLP 指标"
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>附带会话 ID（conversationId → gen_ai.conversation.id）</span>
          <Switch
            checked={form.sessions}
            onCheckedChange={(on) => onPatch({ sessions: on })}
            aria-label="附带会话 ID"
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>附带请求与响应正文（input/output）</span>
          <Switch
            checked={form.bodies}
            onCheckedChange={(on) => onPatch({ bodies: on })}
            aria-label="附带请求响应正文"
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2 md:col-span-2">
          <span>正文不截断（默认超过 256KB 截断；开启后上限 2MB）</span>
          <Switch
            checked={form.bodiesWhole}
            onCheckedChange={(on) => onPatch({ bodiesWhole: on })}
            disabled={!form.bodies}
            aria-label="正文不截断"
          />
        </div>
      </div>
    </>
  )
}
