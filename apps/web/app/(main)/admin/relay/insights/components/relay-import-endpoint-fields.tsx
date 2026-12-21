// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍‌​‌‌​‌⁠
'use client'

import { Input, Label } from '@ihui/ui-react'
import type { RelayImportGeneratorForm } from './relay-import-types'

interface Props {
  form: RelayImportGeneratorForm
  patch: (next: Partial<RelayImportGeneratorForm>) => void
}

const ENDPOINT_FIELDS = [
  ['chat', 'OpenAI Chat 端点'],
  ['responses', 'OpenAI Responses 端点'],
  ['anthropic', 'Anthropic Messages 端点'],
  ['gemini', 'Gemini 原生端点'],
] as const

const selectClass =
  'h-9 w-full rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus'

export function RelayImportEndpointFields({ form, patch }: Props) {
  return (
    <>
      <div className="space-y-1 md:col-span-2">
        <Label htmlFor="relay-gen-models">模型列表（逗号或换行分隔）</Label>
        <textarea
          id="relay-gen-models"
          value={form.models}
          onChange={(e) => patch({ models: e.target.value })}
          rows={2}
          placeholder="deepseek-chat, deepseek-reasoner"
          className="w-full rounded-md bg-background px-2 py-1.5 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        />
      </div>
      {ENDPOINT_FIELDS.map(([field, label]) => (
        <div key={field} className="space-y-1">
          <Label htmlFor={`relay-gen-${field}`}>{label}</Label>
          <Input
            id={`relay-gen-${field}`}
            value={form[field]}
            onChange={(e) => patch({ [field]: e.target.value })}
            placeholder="https://api.example.com/v1"
          />
        </div>
      ))}
      <div className="space-y-1">
        <Label htmlFor="relay-gen-website">官网地址（https）</Label>
        <Input
          id="relay-gen-website"
          value={form.website}
          onChange={(e) => patch({ website: e.target.value })}
          placeholder="https://example.com"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-keys">申请 Key 页面（https）</Label>
        <Input
          id="relay-gen-keys"
          value={form.keys}
          onChange={(e) => patch({ keys: e.target.value })}
          placeholder="https://example.com/keys"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-icon">图标地址（https，可选）</Label>
        <Input
          id="relay-gen-icon"
          value={form.icon}
          onChange={(e) => patch({ icon: e.target.value })}
          placeholder="https://example.com/logo.png"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-balance">余额查询地址（https，可选，支持 {'{key}'}）</Label>
        <Input
          id="relay-gen-balance"
          value={form.balance}
          onChange={(e) => patch({ balance: e.target.value })}
          placeholder="https://api.example.com/user/balance?key={key}"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-balance-path">
          余额字段路径（可选，支持 {';'} 多段、{'$'} 四则运算、末尾 @ 时间）
        </Label>
        <Input
          id="relay-gen-balance-path"
          value={form.balancePath}
          onChange={(e) => patch({ balancePath: e.target.value })}
          placeholder="data.balance;重置: quota.resetsAt@"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relay-gen-balance-method">余额查询方法</Label>
        <select
          id="relay-gen-balance-method"
          value={form.balanceMethod}
          onChange={(e) => patch({ balanceMethod: e.target.value === 'POST' ? 'POST' : 'GET' })}
          className={selectClass}
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
        </select>
      </div>
    </>
  )
}
