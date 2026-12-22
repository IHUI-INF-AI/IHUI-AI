// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍‌​‌‌​‌⁠
'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, Link2, Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { RelayImportEndpointFields } from './relay-import-endpoint-fields'
import { RelayImportPreview } from './relay-import-preview'
import {
  EMPTY_GENERATOR_FORM,
  generatorParams,
  type RelayImportBuildResult,
  type RelayImportGeneratorForm,
  type RelayImportPreset,
} from './relay-import-types'

interface Props {
  onUseLink: (link: string) => void
}

export function RelayImportGenerator({ onUseLink }: Props) {
  const [form, setForm] = React.useState<RelayImportGeneratorForm>(EMPTY_GENERATOR_FORM)
  const [built, setBuilt] = React.useState<RelayImportBuildResult | null>(null)
  const [building, setBuilding] = React.useState(false)

  const presetsQuery = useQuery({
    queryKey: ['admin', 'relay', 'import', 'presets'],
    queryFn: async () => {
      const r = await fetchApi<{ presets: RelayImportPreset[] }>('/api/admin/relay/import/presets')
      if (!r.success) throw apiFailureToError(r)
      return r.data.presets
    },
    staleTime: 5 * 60 * 1000,
  })

  const presets = presetsQuery.data ?? []
  const selectedPreset = presets.find((item) => item.id === form.preset)
  const patch = (next: Partial<RelayImportGeneratorForm>) => {
    setBuilt(null)
    setForm((prev) => ({ ...prev, ...next }))
  }

  const build = async () => {
    const params = generatorParams(form)
    if (Object.keys(params).length === 0) {
      toast.error('请至少填写预设、名称或一个 API 端点')
      return
    }
    setBuilding(true)
    try {
      const r = await fetchApi<RelayImportBuildResult>('/api/admin/relay/import/build-link', {
        method: 'POST',
        body: JSON.stringify({ params, scheme: 'magpie' }),
      })
      if (!r.success) throw apiFailureToError(r)
      setBuilt(r.data)
      toast.success('导入链接已生成')
    } catch (e) {
      setBuilt(null)
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '生成导入链接失败')
    } finally {
      setBuilding(false)
    }
  }

  const copy = async () => {
    if (!built) return
    try {
      await navigator.clipboard.writeText(built.link)
      toast.success('导入链接已复制')
    } catch {
      toast.error('复制失败，请手动选中复制')
    }
  }

  const selectClass =
    'h-9 w-full rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus'

  return (
    <div className="space-y-3" data-testid="relay-import-generator">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="relay-gen-preset">内置预设（可选，选定后只需补模型）</Label>
          <select
            id="relay-gen-preset"
            value={form.preset}
            onChange={(e) => patch({ preset: e.target.value, region: '' })}
            className={selectClass}
          >
            <option value="">自定义 / 不使用预设</option>
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}（{preset.id}）
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="relay-gen-name">展示名称（可选，预设可覆盖默认名称）</Label>
          <Input
            id="relay-gen-name"
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="例如 Acme Relay"
          />
        </div>
        {selectedPreset?.regions?.length ? (
          <div className="space-y-1">
            <Label htmlFor="relay-gen-region">区域</Label>
            <select
              id="relay-gen-region"
              value={form.region}
              onChange={(e) => patch({ region: e.target.value })}
              className={selectClass}
            >
              <option value="">默认</option>
              {selectedPreset.regions.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label htmlFor="relay-gen-id">Provider ID（可选，留空自动从名称派生）</Label>
          <Input
            id="relay-gen-id"
            value={form.id}
            onChange={(e) => patch({ id: e.target.value })}
            placeholder="acme-relay"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="relay-gen-key">API Key（可选，会明文写进链接，谨慎分享）</Label>
          <Input
            id="relay-gen-key"
            type="password"
            autoComplete="off"
            value={form.key}
            onChange={(e) => patch({ key: e.target.value })}
            placeholder="sk-…"
          />
        </div>
        <RelayImportEndpointFields form={form} patch={patch} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void build()} disabled={building}>
          {building ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          生成导入链接
        </Button>
        {built ? (
          <>
            <Button size="sm" variant="outline" onClick={() => void copy()}>
              <Copy className="h-3.5 w-3.5" />
              复制链接
            </Button>
            <Button size="sm" variant="outline" onClick={() => onUseLink(built.link)}>
              用这个链接去导入
            </Button>
          </>
        ) : null}
      </div>

      {built ? (
        <div className="space-y-2">
          <Label htmlFor="relay-gen-output">生成的导入链接</Label>
          <textarea
            id="relay-gen-output"
            readOnly
            value={built.link}
            rows={2}
            className="w-full rounded-md bg-muted/40 px-2 py-1.5 font-mono text-label outline-none"
          />
          <RelayImportPreview preview={built.preview} />
        </div>
      ) : null}
    </div>
  )
}
