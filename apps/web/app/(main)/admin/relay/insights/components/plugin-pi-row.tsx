// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { Input, Button, NativeSelect } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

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
  prompt?: {
    message: string
    type: string
    placeholder?: string
    options?: { label: string; value: string }[]
  }
  auth?: { url?: string; instructions?: string; method?: string }
  error?: string
}

interface PluginPiRowProps {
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
  'rounded-md border border-line-container bg-surface-inputBg px-2 py-1 text-label text-foreground shadow-none outline-none focus:outline-none focus:ring-2 focus:ring-line-focus'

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
  const t = useTranslations('admin.pluginPiRow')
  const loginStatusText = (login: PiLoginSnapshot): string => {
    if (login.status === 'done') return t('statusDone')
    if (login.status === 'error') return login.error ?? t('statusFailed')
    if (login.status === 'prompt') return t('statusPrompt')
    return t('statusPending')
  }
  return (
    <div className="space-y-2 rounded-lg bg-surface-muted p-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-label font-medium">
            {p.name}
            <code className="text-caption text-muted-foreground">{p.id}</code>
            <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
              {p.api}
            </span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
              {p.signedIn ? t('signedIn', { method: p.authMethod }) : t('notSignedIn')}
            </span>
            <span className="text-caption text-muted-foreground">
              {t('modelCount', { count: p.modelCount })}
            </span>
          </div>
          <p className="text-label text-muted-foreground">
            {t('pluginPrefix')}
            {p.plugin}
            {p.baseUrl ? ` · ${p.baseUrl}` : ''}
          </p>
          {p.models.length > 0 ? (
            <p className="text-caption text-muted-foreground">
              {t('gatewayModels', {
                models: p.models
                  .slice(0, 6)
                  .map((m) => `pi/${p.id}/${m.id}`)
                  .join('、'),
              })}
              {p.models.length > 6 ? t('gatewayModelsMore', { count: p.models.length }) : ''}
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
              {busy === `models:${p.id}` ? t('refreshing') : t('refresh')}
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={onTest} disabled={busy === `test:${p.id}`}>
            {busy === `test:${p.id}` ? t('testing') : t('testRequest')}
          </Button>
          {p.signedIn ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onLogout}
              disabled={busy === `logout:${p.id}`}
            >
              {t('logout')}
            </Button>
          ) : (
            <Button size="sm" onClick={onStart} disabled={busy === `start:${p.id}`}>
              {busy === `start:${p.id}`
                ? t('starting')
                : p.oauthName
                  ? t('loginWith', { name: p.oauthName })
                  : t('login')}
            </Button>
          )}
        </div>
      </div>

      {login ? (
        <div className="space-y-2 rounded-md bg-surface-inputBg p-2">
          <div className="text-label text-muted-foreground">
            {t('loginStatus', { status: loginStatusText(login) })}
          </div>
          {login.auth?.url ? (
            <p className="text-label">
              {t('authLink')}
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
                <NativeSelect
                  value={answer}
                  onChange={(e) => onAnswerChange(e.target.value)}
                  className={`min-w-[170px] ${FIELD_CLASS}`}
                >
                  <option value="">{t('selectPlaceholder')}</option>
                  {login.prompt.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <Input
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
                {busy === `answer:${p.id}` ? t('submitting') : t('submit')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
