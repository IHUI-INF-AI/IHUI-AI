// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'

export interface PiModelView {
  id: string
  name: string
}

export interface PiProviderView {
  id: string
  name: string
  plugin: string
  baseUrl: string
  api: string
  models: PiModelView[]
  modelCount: number
  signedIn: boolean
  authMethod: string
  oauthName?: string
  supportsRefreshModels: boolean
  nativeStream: boolean
}

export interface PiLoginSnapshot {
  providerId: string
  status: 'prompt' | 'pending' | 'done' | 'error'
  prompt?: { message: string; type: string; placeholder?: string; options?: { label: string; value: string }[] }
  auth?: { url?: string; instructions?: string; method?: string }
  error?: string
}

export interface PluginPiRowProps {
  provider: PiProviderView
  login?: PiLoginSnapshot
  answer: string
  busy: string
  onAnswerChange: (value: string) => void
  onStart: () => void
  onAnswer: () => void
  onLogout: () => void
  onRefreshModels: () => void
  onTest: () => void
}

const FIELD_CLASS =
  'rounded-md border border-line-container bg-surface-inputBg px-2 py-1 text-label text-foreground outline-none focus:outline-none focus:ring-2 focus:ring-line-focus'

function loginStatusText(login: PiLoginSnapshot): string {
  if (login.status === 'done') return '已完成'
  if (login.status === 'error') return login.error ?? '失败'
  if (login.status === 'prompt') return '需要输入'
  return '等待中'
}

export function PluginPiRow({
  provider: p,
  login,
  answer,
  busy,
  onAnswerChange,
  onStart,
  onAnswer,
  onLogout,
  onRefreshModels,
  onTest,
}: PluginPiRowProps) {
  return (
    <div className="space-y-2 rounded-lg bg-surface-muted p-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-label font-medium">
            {p.name}
            <code className="text-caption text-muted-foreground">{p.id}</code>
            <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">{p.api}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
              {p.signedIn ? `已登录（${p.authMethod}）` : '未登录'}
            </span>
            <span className="text-caption text-muted-foreground">{p.modelCount} 个模型</span>
          </div>
          <p className="text-label text-muted-foreground">
            插件 {p.plugin}
            {p.baseUrl ? ` · ${p.baseUrl}` : ''}
          </p>
          {p.models.length > 0 ? (
            <p className="text-caption text-muted-foreground">
              网关调用模型：{p.models.slice(0, 6).map((m) => `pi/${p.id}/${m.id}`).join('、')}
              {p.models.length > 6 ? ` 等 ${p.models.length} 个` : ''}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {p.supportsRefreshModels ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onRefreshModels}
              disabled={busy === `models:${p.id}`}
            >
              {busy === `models:${p.id}` ? '刷新中…' : '刷新模型'}
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={onTest} disabled={busy === `test:${p.id}`}>
            {busy === `test:${p.id}` ? '测试中…' : '测试请求'}
          </Button>
          {p.signedIn ? (
            <Button size="sm" variant="outline" onClick={onLogout} disabled={busy === `logout:${p.id}`}>
              退出登录
            </Button>
          ) : (
            <Button size="sm" onClick={onStart} disabled={busy === `start:${p.id}`}>
              {busy === `start:${p.id}` ? '启动中…' : p.oauthName ? `登录（${p.oauthName}）` : '登录'}
            </Button>
          )}
        </div>
      </div>

      {login ? (
        <div className="space-y-2 rounded-md bg-surface-inputBg p-2">
          <div className="text-label text-muted-foreground">登录状态：{loginStatusText(login)}</div>
          {login.auth?.url ? (
            <p className="text-label">
              授权链接：
              <a href={login.auth.url} target="_blank" rel="noreferrer" className="underline">
                {login.auth.url}
              </a>
              {login.auth.instructions ? (
                <span className="text-muted-foreground">（{login.auth.instructions}）</span>
              ) : null}
            </p>
          ) : null}
          {login.status === 'prompt' && login.prompt ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label">{login.prompt.message}</span>
              {login.prompt.type === 'select' && login.prompt.options ? (
                <select value={answer} onChange={(e) => onAnswerChange(e.target.value)} className={`min-w-[170px] ${FIELD_CLASS}`}>
                  <option value="">请选择</option>
                  {login.prompt.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={login.prompt.type === 'password' ? 'password' : 'text'}
                  autoComplete="off"
                  placeholder={login.prompt.placeholder ?? ''}
                  value={answer}
                  onChange={(e) => onAnswerChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onAnswer()
                  }}
                  className={`min-w-[190px] ${FIELD_CLASS}`}
                />
              )}
              <Button size="sm" onClick={onAnswer} disabled={busy === `answer:${p.id}`}>
                {busy === `answer:${p.id}` ? '提交中…' : '提交'}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}