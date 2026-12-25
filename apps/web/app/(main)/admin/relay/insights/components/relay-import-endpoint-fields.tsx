// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍‌​‌‌​‌⁠
'use client'

import { Input, Label, NativeSelect, Textarea } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { RelayImportGeneratorForm } from './relay-import-types'

interface Props {
  form: RelayImportGeneratorForm
  patch: (next: Partial<RelayImportGeneratorForm>) => void
}

type TFn = ((key: string, values?: Record<string, string | number>) => string) & {
  raw: (key: string) => string
}
const ENDPOINT_FIELDS = [
  ['chat', 'endpointChat'],
  ['responses', 'endpointResponses'],
  ['anthropic', 'endpointAnthropic'],
  ['gemini', 'endpointGemini'],
] as const

const selectClass =
  'h-9 w-full rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus'

export function RelayImportEndpointFields({ form, patch }: Props) {
  const t = useTranslations('admin.relayImportUi') as unknown as TFn
  return (
    <>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="relay-gen-models">{t('modelsLabel')}</Label>
        <Textarea
          id="relay-gen-models"
          value={form.models}
          onChange={(e) => patch({ models: e.target.value })}
          rows={2}
          placeholder="deepseek-chat, deepseek-reasoner"
          className="w-full rounded-md bg-background px-2 py-1.5 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        />
      </div>
      {ENDPOINT_FIELDS.map(([field, labelKey]) => (
        <div key={field} className="space-y-1">
          <Label htmlFor={`relay-gen-${field}`}>{t(labelKey)}</Label>
          <Input
            id={`relay-gen-${field}`}
            value={form[field]}
            onChange={(e) => patch({ [field]: e.target.value })}
            placeholder="https://api.example.com/v1"
          />
        </div>
      ))}
      <div className="space-y-1">
        <Label htmlFor="relay-gen-website">{t('websiteLabel')}</Label>
        <Input
          id="relay-gen-website"
          value={form.website}
          onChange={(e) => patch({ website: e.target.value })}
          placeholder="https://example.com"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-keys">{t('keysLabel')}</Label>
        <Input
          id="relay-gen-keys"
          value={form.keys}
          onChange={(e) => patch({ keys: e.target.value })}
          placeholder="https://example.com/keys"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-icon">{t('iconLabel')}</Label>
        <Input
          id="relay-gen-icon"
          value={form.icon}
          onChange={(e) => patch({ icon: e.target.value })}
          placeholder="https://example.com/logo.png"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-balance">{t.raw('balanceLabel')}</Label>
        <Input
          id="relay-gen-balance"
          value={form.balance}
          onChange={(e) => patch({ balance: e.target.value })}
          placeholder="https://api.example.com/user/balance?key={key}"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-balance-path">{t('balancePathLabel')}</Label>
        <Input
          id="relay-gen-balance-path"
          value={form.balancePath}
          onChange={(e) => patch({ balancePath: e.target.value })}
          placeholder={t('balancePathPlaceholder')}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-balance-method">{t('balanceMethodLabel')}</Label>
        <NativeSelect
          id="relay-gen-balance-method"
          value={form.balanceMethod}
          onChange={(e) => patch({ balanceMethod: e.target.value === 'POST' ? 'POST' : 'GET' })}
          className={selectClass}
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
        </NativeSelect>
      </div>
    </>
  )
}
