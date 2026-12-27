// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { Button, NativeSelect } from '@ihui/ui-react'
import { PluginAuthUsageCard, type AuthUsageView } from './plugin-auth-usage'
import { PluginAuthCheckinButton, type AuthCheckinView } from './plugin-auth-checkin'

interface AuthPromptView {
  key: string
  message: string
  type: 'text' | 'password' | 'select'
  required: boolean
  placeholder?: string
  options?: Array<{ label: string; value: string; hint?: string }>
}

interface AuthMethodView {
  index: number
  type: string
  label: string
  placeholder?: string
  prompts: AuthPromptView[]
}

export interface AuthProviderView {
  provider: string
  plugin: string
  serves: boolean
  icon?: string
  signedIn: boolean
  credentialType?: string
  methodIndex?: number
  supportsCheckin?: boolean
  lastCheckin?: AuthCheckinView
  methods: AuthMethodView[]
}

export interface PendingView {
  url: string
  instructions?: string
  requiresCode: boolean
  plugin: string
}

interface Props {
  row: AuthProviderView
  methodIndex: number
  methodInputs: Record<string, string>
  pending?: PendingView
  code: string
  busy: boolean
  starting: boolean
  onMethodPick: (index: number) => void
  onInput: (key: string, value: string) => void
  onUse: () => void
  onLogout: () => void
  onStart: () => void
  onCode: (value: string) => void
  onComplete: () => void
  usage?: AuthUsageView
  usageLoading?: boolean
  usageBusy?: boolean
  usageError?: string
  onRefreshUsage?: () => void
  onUsageAction?: (id: string) => void
  onCheckin?: () => void
  checkinBusy?: boolean
}

type TFn = (key: string, values?: Record<string, string | number>) => string
const FIELD_CLASS =
  'rounded-md bg-background px-2 py-1 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus'

export function PluginAuthRow({
  row,
  methodIndex,
  methodInputs,
  pending,
  code,
  busy,
  starting,
  onMethodPick,
  onInput,
  onUse,
  onLogout,
  onStart,
  onCode,
  onComplete,
  usage,
  usageLoading = false,
  usageBusy = false,
  usageError,
  onRefreshUsage,
  onUsageAction,
  onCheckin,
  checkinBusy = false,
}: Props) {
  const t = useTranslations('admin.pluginAuthRow') as unknown as TFn
  const method = row.methods.find((m) => m.index === methodIndex) ?? row.methods[0]
  return (
    <div className="space-y-2 rounded-md bg-muted/40 p-2 text-label">
      <div className="flex flex-wrap items-center gap-2">
        {row.icon ? (
          <img src={row.icon} alt="" className="h-4 w-4 rounded-xs object-contain" />
        ) : null}
        <span className="font-medium">{row.provider}</span>
        <span className="text-muted-foreground">plugin: {row.plugin}</span>
        {row.serves ? (
          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-label text-sky-700 dark:text-sky-400">
            {t('servingPlugin')}
          </span>
        ) : (
          <Button size="sm" variant="outline" onClick={onUse} disabled={busy}>
            {t('usePlugin')}
          </Button>
        )}
        <span
          className={
            row.signedIn
              ? 'rounded bg-emerald-500/10 px-1.5 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
              : 'rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground'
          }
        >
          {row.signedIn
            ? row.credentialType
              ? t('signedInWithCred', { cred: row.credentialType })
              : t('signedIn')
            : t('notSignedIn')}
        </span>
        {row.signedIn ? (
          <Button size="sm" variant="outline" onClick={onLogout} disabled={busy}>
            {t('logout')}
          </Button>
        ) : null}
        {row.signedIn && (row.supportsCheckin || row.lastCheckin) ? (
          <PluginAuthCheckinButton
            lastCheckin={row.lastCheckin}
            busy={checkinBusy}
            onCheckin={onCheckin ?? (() => {})}
          />
        ) : null}
      </div>

      {row.serves && row.signedIn && usage?.supported ? (
        <PluginAuthUsageCard
          usage={usage}
          loading={usageLoading}
          busy={usageBusy}
          error={usageError}
          onRefresh={onRefreshUsage ?? (() => {})}
          onAction={onUsageAction ?? (() => {})}
        />
      ) : null}

      {row.serves && row.methods.length > 0 ? (
        <div className="flex flex-wrap items-end gap-2">
          {row.methods.length > 1 ? (
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('loginMethod')}</span>
              <NativeSelect
                value={methodIndex}
                onChange={(e) => onMethodPick(Number(e.target.value))}
                className={FIELD_CLASS}
              >
                {row.methods.map((m) => (
                  <option key={m.index} value={m.index}>
                    {t('methodOption', { label: m.label, type: m.type })}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : (
            <span className="text-muted-foreground">
              {method ? t('methodOption', { label: method.label, type: method.type }) : ''}
            </span>
          )}

          {method?.prompts.map((prompt) => (
            <label key={prompt.key} className="flex flex-col gap-1">
              <span className="text-muted-foreground">{prompt.message}</span>
              {prompt.type === 'select' && prompt.options ? (
                <NativeSelect
                  value={methodInputs[prompt.key] ?? ''}
                  onChange={(e) => onInput(prompt.key, e.target.value)}
                  className={`min-w-[160px] ${FIELD_CLASS}`}
                >
                  <option value="">{t('selectPlaceholder')}</option>
                  {prompt.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <input
                  type={prompt.type === 'password' ? 'password' : 'text'}
                  autoComplete="off"
                  placeholder={prompt.placeholder ?? ''}
                  value={methodInputs[prompt.key] ?? ''}
                  onChange={(e) => onInput(prompt.key, e.target.value)}
                  className={`min-w-[170px] ${FIELD_CLASS}`}
                />
              )}
            </label>
          ))}

          <Button size="sm" onClick={onStart} disabled={busy || !method}>
            {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            {t('login')}
          </Button>
        </div>
      ) : null}

      {pending ? (
        <div className="space-y-2 rounded-xs bg-background p-2">
          <p>
            {t('pendingLogin', { plugin: pending.plugin })}
            <a href={pending.url} target="_blank" rel="noreferrer" className="break-all underline">
              {t('openAuthPage')}
            </a>
          </p>
          {pending.instructions ? (
            <p className="text-muted-foreground">{pending.instructions}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label={t('oauthCodeAria')}
              placeholder={pending.requiresCode ? t('pasteCode') : t('pasteCallback')}
              value={code}
              onChange={(e) => onCode(e.target.value)}
              className={`min-w-[200px] ${FIELD_CLASS}`}
            />
            <Button
              size="sm"
              onClick={onComplete}
              disabled={busy || (pending.requiresCode && !code.trim())}
            >
              {t('completeLogin')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
