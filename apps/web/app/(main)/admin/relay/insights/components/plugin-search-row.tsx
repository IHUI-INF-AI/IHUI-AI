// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Input, Loading, Button } from '@ihui/ui-react'

export interface PluginSearchApiView {
  key: string
  plugin: string
  id: string
  name: string
  keysUrl?: string
  keyOptional: boolean
  urlMode: boolean
  auth?: string
  configured: boolean
  enabled: boolean
  hasKey: boolean
  keyCount: number
  hasUrl: boolean
  url?: string
}

export interface PluginSearchDraft {
  key: string
  url: string
  query: string
}

export interface PluginSearchResult {
  title: string
  url: string
  text?: string
  age?: string
}

interface Props {
  api: PluginSearchApiView
  draft: PluginSearchDraft
  rows?: PluginSearchResult[]
  busy: boolean
  onDraft: (patch: Partial<PluginSearchDraft>) => void
  onConfigure: (patch: { enabled?: boolean; key?: string; url?: string }) => void
  onRemove: () => void
  onTest: () => void
}

export function PluginSearchRow({
  api,
  draft,
  rows,
  busy,
  onDraft,
  onConfigure,
  onRemove,
  onTest,
}: Props) {
  const t = useTranslations('admin.pluginSearchRow')
  const inputClass =
    'rounded-md border-0 bg-background px-2 py-1 text-label shadow-none outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus'
  return (
    <div className="space-y-2 rounded-md bg-muted/40 p-2 text-label">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{api.name}</span>
        <code className="rounded-xs bg-background px-1.5 py-0.5 text-label">{api.key}</code>
        <span
          className={
            api.enabled
              ? 'rounded bg-emerald-500/10 px-1.5 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
              : 'rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground'
          }
        >
          {api.enabled ? t('enabled') : api.configured ? t('disabled') : t('unconfigured')}
        </span>
        {api.keyOptional ? <span className="text-muted-foreground">{t('keyOptional')}</span> : null}
        {api.urlMode ? <span className="text-muted-foreground">{t('urlRequired')}</span> : null}
        {api.auth ? (
          <span className="text-muted-foreground">{t('authUsing', { auth: api.auth })}</span>
        ) : null}
        {api.hasKey ? (
          <span className="text-muted-foreground">
            {api.keyCount > 1 ? t('keySavedCount', { count: api.keyCount }) : t('keySaved')}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!api.urlMode && !api.auth ? (
          <Input
            type="password"
            autoComplete="off"
            aria-label={t('apiKeyAria', { name: api.name })}
            placeholder={
              api.hasKey
                ? t('keyPlaceholderSaved')
                : api.keyOptional
                  ? t('keyPlaceholderOptional')
                  : t('keyPlaceholderInput')
            }
            value={draft.key}
            onChange={(e) => onDraft({ key: e.target.value })}
            className={`min-w-[180px] ${inputClass}`}
          />
        ) : null}
        {api.urlMode ? (
          <Input
            type="url"
            aria-label={t('urlAria', { name: api.name })}
            placeholder="https://searx.example"
            value={draft.url}
            onChange={(e) => onDraft({ url: e.target.value })}
            className={`min-w-[200px] ${inputClass}`}
          />
        ) : null}
        <Button
          size="sm"
          onClick={() =>
            onConfigure({
              enabled: true,
              key: draft.key.trim() || undefined,
              url: draft.url.trim(),
            })
          }
          disabled={busy}
        >
          {t('saveEnable')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onConfigure({ enabled: !api.enabled })}
          disabled={busy}
        >
          {api.enabled ? t('disable') : t('enable')}
        </Button>
        <Button size="sm" variant="outline" onClick={onRemove} disabled={busy || !api.configured}>
          {t('removeConfig')}
        </Button>
        {api.keysUrl ? (
          <a
            href={api.keysUrl}
            target="_blank"
            rel="noreferrer"
            className="text-label text-muted-foreground underline"
          >
            {t('getKey')}
          </a>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={t('queryAria', { name: api.name })}
          placeholder={t('queryPlaceholder')}
          value={draft.query}
          onChange={(e) => onDraft({ query: e.target.value })}
          className={`min-w-[180px] ${inputClass}`}
        />
        <Button size="sm" variant="outline" onClick={onTest} disabled={busy || !draft.query.trim()}>
          {busy ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : (
            <Search className="h-3.5 w-3.5" aria-hidden />
          )}
          {t('test')}
        </Button>
      </div>
      {rows ? (
        <div className="space-y-1 rounded-xs bg-background p-2">
          {rows.length === 0 ? (
            <p className="text-muted-foreground">{t('noResults')}</p>
          ) : (
            rows.map((item, idx) => (
              <p key={`${item.url}-${idx}`} className="break-all">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium underline"
                >
                  {item.title}
                </a>
                {item.text ? <span className="text-muted-foreground"> — {item.text}</span> : null}
              </p>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
