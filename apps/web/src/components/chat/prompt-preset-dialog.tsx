// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, FileText, KeyRound } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Loading,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError } from '@ihui/shared/utils'
import { toast } from '@/components/common'
import { useAuthStore } from '@/stores/auth'
import {
  COMPOSER_MENU_ROW_CHEVRON_CLASS,
  COMPOSER_MENU_ROW_ICON_CLASS,
  COMPOSER_MENU_ROW_LAYOUT_CLASS,
  COMPOSER_MENU_ROW_VALUE_CLASS,
} from '@/lib/composer-menu-row'
import {
  activePromptPresetId,
  buildPromptOverrideOptions,
  isPromptPresetUnset,
  PROMPT_OVERRIDE_PLUGIN,
  resolvePromptPresetModelIcon,
} from './prompt-preset-options'
import {
  buildPromptPresetClientChoices,
  PROMPT_PRESET_DESKTOP_APPS,
  PROMPT_PRESET_OTHER_CLIENTS_HREF,
} from './prompt-preset-other-apps'
import type { PromptPresetGatewayAgent } from './prompt-preset-other-apps'
import { PromptPresetIcon } from './prompt-preset-icons'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import {
  buildPromptPresetPoolAccountsUrl,
  desktopInvokeErrorText,
  parseRelayPoolLoginResult,
  pickPromptPresetPoolAccounts,
  resolvePromptPresetPoolClient,
  type DesktopRelayPoolLoginResult,
  type PromptPresetPoolAccountList,
  type PromptPresetPoolProvider,
} from './prompt-preset-pool-login'

const BASE = '/api/admin/relay/plugin-market'
const INSTALLED_KEY = ['admin', 'relay', 'plugin-market-installed'] as const
const PRESETS_KEY = ['admin', 'relay', 'plugin-market-presets', PROMPT_OVERRIDE_PLUGIN] as const
const DISABLED_VALUE = '__off__'
const CUSTOM_VALUE = '__custom__'
const SELECT_ITEM_CLASS = 'py-1.5 [&>span:last-child]:min-w-0 [&>span:last-child]:flex-1'
const SELECT_VALUE_CLASS = 'flex min-w-0 flex-1 items-center'
const SELECT_ROW_CLASS = 'flex w-full min-w-0 items-center gap-2'

interface InstalledPlugin {
  name: string
  path: string
  enabled: boolean
  options: Record<string, unknown>
}

interface PresetSummary {
  id: string
  name: string
  group: string
  chars: number
}

interface PresetDetail extends PresetSummary {
  text: string
}

function usePromptOverridePlugin(isAdmin: boolean) {
  return useQuery({
    queryKey: INSTALLED_KEY,
    enabled: isAdmin,
    queryFn: async () => {
      const r = await fetchApi<{ items: InstalledPlugin[] }>(`${BASE}/installed`)
      if (!r.success) throw apiFailureToError(r)
      return r.data.items
    },
  })
}

function usePromptPresets(isAdmin: boolean) {
  return useQuery({
    queryKey: PRESETS_KEY,
    enabled: isAdmin,
    staleTime: 60_000,
    queryFn: async () => {
      const r = await fetchApi<{ items: PresetSummary[] }>(
        `${BASE}/presets?name=${encodeURIComponent(PROMPT_OVERRIDE_PLUGIN)}`,
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data.items
    },
  })
}

/** 号池账号登录/切换：按所选客户端映射到号池平台，读当前管理员可见的号池账号。 */
function usePromptPresetPoolAccounts(
  provider: PromptPresetPoolProvider | null,
  isAdmin: boolean,
  open: boolean,
  desktopRuntime: boolean,
) {
  return useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'prompt-preset-pool-login', provider],
    enabled: isAdmin && open && desktopRuntime && Boolean(provider),
    staleTime: 30_000,
    queryFn: async () => {
      if (!provider) throw new Error('missing pool provider')
      const r = await fetchApi<PromptPresetPoolAccountList>(
        buildPromptPresetPoolAccountsUrl(provider),
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })
}

/** 网关客户端清单直接读 relay-agent-config 状态接口，避免在 Web 再抄一份 112 个客户端的名字。 */
function useRelayAgentStatus(isAdmin: boolean) {
  return useQuery({
    queryKey: ['admin', 'relay', 'agent-config-status', 'prompt-preset-other-apps'],
    enabled: isAdmin,
    staleTime: 60_000,
    queryFn: async () => {
      const r = await fetchApi<{ list: PromptPresetGatewayAgent[] }>(
        '/api/admin/relay/agent-config/status',
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
  })
}

/** 模型选择器内的入口行:显示当前提示词,点开切换面板 */
export function PromptPresetEntry({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations('chat.promptPreset')
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const pluginQuery = usePromptOverridePlugin(isAdmin)
  const presetsQuery = usePromptPresets(isAdmin)
  useRelayAgentStatus(isAdmin)
  if (!isAdmin) return null
  const plugin = (pluginQuery.data ?? []).find((item) => item.name === PROMPT_OVERRIDE_PLUGIN)
  const presetId = activePromptPresetId(plugin?.options, plugin?.enabled === true)
  const presetName =
    (presetsQuery.data ?? []).find((preset) => preset.id === presetId)?.name ??
    (presetId ? presetId : plugin?.enabled ? t('custom') : '')
  return (
    <Button
      variant="ghost"
      size="sm"
      padX="2.5"
      type="button"
      data-testid="prompt-preset-entry"
      onClick={onOpen}
      className={COMPOSER_MENU_ROW_LAYOUT_CLASS}
    >
      <FileText className={COMPOSER_MENU_ROW_ICON_CLASS} aria-hidden="true" />
      <span>{t('entry')}</span>
      <span className={COMPOSER_MENU_ROW_VALUE_CLASS}>
        {pluginQuery.isLoading || presetsQuery.isLoading
          ? t('loadingShort')
          : presetName || t('disabledOption')}
      </span>
      <ChevronRight className={COMPOSER_MENU_ROW_CHEVRON_CLASS} aria-hidden="true" />
    </Button>
  )
}

/** 提示词切换对话框:选择预设后立即保存,号池模型与 WorkBuddy 同时生效 */
export function PromptPresetDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('chat.promptPreset')
  const queryClient = useQueryClient()
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const pluginQuery = usePromptOverridePlugin(isAdmin && open)
  const presetsQuery = usePromptPresets(isAdmin && open)
  const agentStatusQuery = useRelayAgentStatus(isAdmin && open)
  const clientChoices = React.useMemo(
    () => buildPromptPresetClientChoices(agentStatusQuery.data ?? []),
    [agentStatusQuery.data],
  )
  const [selectedClientId, setSelectedClientId] = React.useState<string>(
    PROMPT_PRESET_DESKTOP_APPS[0].id,
  )
  const selectedClient =
    clientChoices.find((choice) => choice.id === selectedClientId) ?? clientChoices[0]
  const poolClient = selectedClient ? resolvePromptPresetPoolClient(selectedClient.id) : null
  const poolProvider: PromptPresetPoolProvider | null =
    poolClient && poolClient.localLoginSupported && poolClient.provider !== 'workbuddy'
      ? poolClient.provider
      : null
  const [desktopRuntime, setDesktopRuntime] = React.useState(false)
  React.useEffect(() => {
    setDesktopRuntime(typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window)
  }, [])
  const poolAccountsQuery = usePromptPresetPoolAccounts(poolProvider, isAdmin, open, desktopRuntime)
  const poolAccounts = React.useMemo(
    () => (poolProvider ? pickPromptPresetPoolAccounts(poolAccountsQuery.data, poolProvider) : []),
    [poolAccountsQuery.data, poolProvider],
  )
  const [poolAccountId, setPoolAccountId] = React.useState('')
  const selectedPoolAccount =
    poolAccounts.find((account) => account.id === poolAccountId) ??
    poolAccounts.find((account) => account.isEnabled) ??
    poolAccounts[0]
  const [poolLoginBusy, setPoolLoginBusy] = React.useState(false)
  const [savingId, setSavingId] = React.useState('')
  const [error, setError] = React.useState('')

  const plugin = (pluginQuery.data ?? []).find((item) => item.name === PROMPT_OVERRIDE_PLUGIN)
  const presets = React.useMemo(() => presetsQuery.data ?? [], [presetsQuery.data])
  const presetGroups = React.useMemo(() => {
    const map = new Map<string, PresetSummary[]>()
    for (const preset of presets) {
      const list = map.get(preset.group) ?? []
      list.push(preset)
      map.set(preset.group, list)
    }
    return Array.from(map.entries())
  }, [presets])

  const currentPresetId = activePromptPresetId(plugin?.options, plugin?.enabled === true)
  const appUnset = !plugin || !plugin.enabled || isPromptPresetUnset(plugin.options)
  const currentValue = !plugin ? '' : appUnset ? DISABLED_VALUE : currentPresetId || CUSTOM_VALUE
  const hasCustom =
    plugin?.enabled === true &&
    !appUnset &&
    (!currentPresetId || !presets.some((p) => p.id === currentPresetId))

  // 自定义协议没有回调：唤起来了页面会切后台；1.2 秒后还在前台就兜底打开接入说明。
  const launchDesktopApp = React.useCallback((href: string, fallbackHref: string) => {
    let leftPage = false
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') leftPage = true
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    try {
      window.location.href = href
    } catch {
      // 未知协议可能直接抛错，下面仍走兜底
    }
    window.setTimeout(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (!leftPage && document.visibilityState === 'visible') {
        window.open(fallbackHref, '_blank', 'noopener,noreferrer')
      }
    }, 1200)
  }, [])

  const choosePreset = async (value: string) => {
    if (!isAdmin || !plugin || savingId) return
    setError('')
    if (value === DISABLED_VALUE) {
      setSavingId(DISABLED_VALUE)
      try {
        const options = buildPromptOverrideOptions(plugin.options, null)
        const r = await fetchApi<unknown>(`${BASE}/options?light=1`, {
          method: 'POST',
          body: JSON.stringify({ name: PROMPT_OVERRIDE_PLUGIN, options }),
        })
        if (!r.success) throw apiFailureToError(r)
        queryClient.setQueryData<InstalledPlugin[]>(INSTALLED_KEY, (old) =>
          (old ?? []).map((item) =>
            item.name === PROMPT_OVERRIDE_PLUGIN ? { ...item, options } : item,
          ),
        )
        toast.success(t('turnOff'))
      } catch (e) {
        const message = e instanceof Error ? e.message : t('error')
        setError(message)
        toast.error(message)
      } finally {
        setSavingId('')
      }
      return
    }
    if (value === CUSTOM_VALUE) return
    setSavingId(value)
    try {
      const r = await fetchApi<{ preset: PresetDetail }>(
        `${BASE}/presets?name=${encodeURIComponent(PROMPT_OVERRIDE_PLUGIN)}&id=${encodeURIComponent(value)}`,
      )
      if (!r.success) throw apiFailureToError(r)
      const detail = r.data.preset
      const options = buildPromptOverrideOptions(plugin.options, {
        id: detail.id,
        text: detail.text,
      })
      const saved = await fetchApi<unknown>(`${BASE}/options?light=1`, {
        method: 'POST',
        body: JSON.stringify({ name: PROMPT_OVERRIDE_PLUGIN, options }),
      })
      if (!saved.success) throw apiFailureToError(saved)
      queryClient.setQueryData<InstalledPlugin[]>(INSTALLED_KEY, (old) =>
        (old ?? []).map((item) =>
          item.name === PROMPT_OVERRIDE_PLUGIN ? { ...item, enabled: true, options } : item,
        ),
      )
      toast.success(t('applied', { name: detail.name }))
    } catch (e) {
      const message = e instanceof Error ? e.message : t('error')
      setError(message)
      toast.error(message)
    } finally {
      setSavingId('')
    }
  }

  const loginPoolAccount = async () => {
    if (!desktopRuntime || !poolClient || !poolProvider || !selectedPoolAccount || poolLoginBusy) {
      return
    }
    setPoolLoginBusy(true)
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      const result = await invoke<DesktopRelayPoolLoginResult>(
        DESKTOP_COMMANDS.relayPoolLoginLocal,
        {
          provider: poolProvider,
          uid: selectedPoolAccount.uid,
          accountLabel: selectedPoolAccount.name,
        },
      )
      const outcome = parseRelayPoolLoginResult(result)
      if (!outcome.ok) throw new Error(outcome.message || t('poolLoginFailed'))
      toast.success(
        t('poolLoginSuccess', { name: selectedPoolAccount.name, client: poolClient.label }),
      )
    } catch (e) {
      const raw = desktopInvokeErrorText(e, t('poolLoginFailed'))
      const message = /not allowed|not found|unknown command/i.test(raw)
        ? t('poolLoginNeedUpdate')
        : raw
      toast.error(message)
    } finally {
      setPoolLoginBusy(false)
    }
  }

  const busy = Boolean(savingId) || poolLoginBusy
  const loading = pluginQuery.isLoading || presetsQuery.isLoading

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] max-w-md overflow-y-auto"
        data-testid="prompt-preset-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4" aria-hidden="true" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('desc')}</DialogDescription>
        </DialogHeader>
        {!isAdmin ? null : loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-label text-muted-foreground">
            <Loading />
            <span>{t('loading')}</span>
          </div>
        ) : !plugin ? (
          <p className="rounded-md bg-muted px-2.5 py-2 text-label text-muted-foreground">
            {t('unavailable')}
          </p>
        ) : (
          <div className="space-y-2">
            <div className="text-caption text-muted-foreground">{t('current')}</div>
            <Select
              value={currentValue}
              disabled={busy}
              onValueChange={(value) => void choosePreset(value)}
            >
              <SelectTrigger
                aria-label={t('title')}
                data-testid="prompt-preset-select"
                className="h-9 text-label"
              >
                <SelectValue className={SELECT_VALUE_CLASS} placeholder={t('loadingShort')} />
              </SelectTrigger>
              <SelectContent>
                {hasCustom ? (
                  <SelectItem value={CUSTOM_VALUE} disabled className={SELECT_ITEM_CLASS}>
                    <span className={SELECT_ROW_CLASS}>
                      <PromptPresetIcon size={18} />
                      <span className="truncate">{t('custom')}</span>
                    </span>
                  </SelectItem>
                ) : null}
                <SelectItem value={DISABLED_VALUE} className={SELECT_ITEM_CLASS}>
                  <span className={SELECT_ROW_CLASS}>
                    <PromptPresetIcon size={18} fallback="ban" />
                    <span className="truncate">{t('disabledOption')}</span>
                  </span>
                </SelectItem>
                {presetGroups.map(([group, list]) => (
                  <SelectGroup key={group}>
                    <SelectLabel className="px-2 py-1 text-caption font-medium text-muted-foreground">
                      {group}
                    </SelectLabel>
                    {list.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id} className={SELECT_ITEM_CLASS}>
                        <span className={SELECT_ROW_CLASS}>
                          <PromptPresetIcon size={18} icon={resolvePromptPresetModelIcon(preset)} />
                          <span className="truncate">{preset.name}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            {presets.length === 0 && !presetsQuery.isLoading ? (
              <p className="text-caption text-muted-foreground">{t('empty')}</p>
            ) : null}
            {savingId ? (
              <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
                <Loading />
                <span>{t('saving')}</span>
              </p>
            ) : null}
            {error ? <p className="text-caption text-destructive">{error}</p> : null}
            <div
              className="space-y-1.5 rounded-md bg-muted-soft p-2.5"
              data-testid="prompt-preset-other-apps"
            >
              <div className="flex items-center gap-1.5 text-caption font-medium">
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                {t('otherAppsTitle')}
              </div>
              {agentStatusQuery.isLoading ? (
                <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
                  <Loading />
                  <span>{t('clientSelectLoading')}</span>
                </p>
              ) : (
                <>
                  <Select
                    value={selectedClient?.id ?? ''}
                    disabled={busy || !selectedClient}
                    onValueChange={setSelectedClientId}
                  >
                    <SelectTrigger
                      aria-label={t('clientSelectLabel')}
                      data-testid="prompt-preset-client-select"
                      className="h-9 text-label"
                    >
                      <SelectValue
                        className={SELECT_VALUE_CLASS}
                        placeholder={t('clientSelectLoading')}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel className="px-2 py-1 text-caption font-medium text-muted-foreground">
                          {t('clientDesktopGroup')}
                        </SelectLabel>
                        {clientChoices
                          .filter((choice) => choice.kind === 'launch')
                          .map((choice) => (
                            <SelectItem
                              key={choice.id}
                              value={choice.id}
                              className={SELECT_ITEM_CLASS}
                            >
                              <span className={SELECT_ROW_CLASS}>
                                <PromptPresetIcon icon={choice.icon} size={20} />
                                <span className="truncate">{t(choice.labelKey)}</span>
                              </span>
                            </SelectItem>
                          ))}
                      </SelectGroup>
                      {clientChoices.some((choice) => choice.kind === 'guide') ? (
                        <SelectGroup>
                          <SelectLabel className="px-2 py-1 text-caption font-medium text-muted-foreground">
                            {t('clientGatewayGroup', {
                              count: clientChoices.filter((choice) => choice.kind === 'guide')
                                .length,
                            })}
                          </SelectLabel>
                          {clientChoices
                            .filter((choice) => choice.kind === 'guide')
                            .map((choice) => (
                              <SelectItem
                                key={choice.id}
                                value={choice.id}
                                className={SELECT_ITEM_CLASS}
                              >
                                <span className={SELECT_ROW_CLASS}>
                                  <PromptPresetIcon icon={choice.icon} size={20} />
                                  <span className="truncate">{choice.label}</span>
                                </span>
                              </SelectItem>
                            ))}
                        </SelectGroup>
                      ) : null}
                    </SelectContent>
                  </Select>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedClient?.kind === 'launch' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid={`prompt-preset-open-${selectedClient.id}`}
                        disabled={busy}
                        onClick={() =>
                          launchDesktopApp(selectedClient.href, selectedClient.fallbackHref)
                        }
                      >
                        {t(selectedClient.actionKey)}
                      </Button>
                    ) : selectedClient ? (
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={selectedClient.href}
                          target="_blank"
                          rel="noreferrer"
                          data-testid={`prompt-preset-open-${selectedClient.id}`}
                        >
                          {t('openClientGuide', { name: selectedClient.label })}
                        </a>
                      </Button>
                    ) : null}
                    <span className="text-caption text-muted-foreground">
                      {t('clientCountHint', { count: clientChoices.length })}
                    </span>
                  </div>
                  {poolClient ? (
                    <div
                      className="space-y-1.5 border-t border-line-divider pt-2"
                      data-testid="prompt-preset-pool-login"
                    >
                      <div className="flex items-center gap-1.5 text-caption font-medium">
                        <KeyRound
                          className="h-3.5 w-3.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                        {t('poolLoginTitle', { client: poolClient.label })}
                      </div>
                      {!poolClient.localLoginSupported ? (
                        <p className="text-caption text-muted-foreground">
                          {t('poolLoginWorkBuddyUnsupported')}
                        </p>
                      ) : !desktopRuntime ? (
                        <p className="text-caption text-muted-foreground">
                          {t('poolLoginDesktopOnly')}
                        </p>
                      ) : poolAccountsQuery.isLoading ? (
                        <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
                          <Loading />
                          <span>{t('poolLoginLoading')}</span>
                        </p>
                      ) : poolAccountsQuery.isError ? (
                        <p className="text-caption text-destructive">{t('poolLoginLoadFailed')}</p>
                      ) : poolAccounts.length === 0 ? (
                        <p className="text-caption text-muted-foreground">
                          {t('poolLoginEmpty', { client: poolClient.label })}
                        </p>
                      ) : (
                        <>
                          <Select
                            value={selectedPoolAccount?.id ?? ''}
                            disabled={busy || !selectedPoolAccount}
                            onValueChange={setPoolAccountId}
                          >
                            <SelectTrigger
                              aria-label={t('poolAccountLabel')}
                              data-testid="prompt-preset-pool-account-select"
                              className="h-9 text-label"
                            >
                              <SelectValue placeholder={t('poolAccountPlaceholder')} />
                            </SelectTrigger>
                            <SelectContent>
                              {poolAccounts.map((account) => (
                                <SelectItem key={account.id} value={account.id}>
                                  <span className="flex min-w-0 items-center gap-2">
                                    <span className="truncate">{account.name}</span>
                                    {account.isEnabled === false ? (
                                      <span className="text-caption text-muted-foreground">
                                        {t('poolAccountDisabled')}
                                      </span>
                                    ) : null}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              data-testid="prompt-preset-pool-login-btn"
                              disabled={busy || !selectedPoolAccount}
                              onClick={() => void loginPoolAccount()}
                            >
                              {poolLoginBusy
                                ? t('poolLoginBusy')
                                : t('poolLoginAction', { client: poolClient.label })}
                            </Button>
                            <span className="text-caption text-muted-foreground">
                              {t('poolLoginHint')}
                            </span>
                          </div>
                          {poolLoginBusy ? (
                            <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
                              <Loading />
                              <span>{t('poolLoginBusyHint')}</span>
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>
                  ) : null}
                </>
              )}
              {agentStatusQuery.isError ? (
                <a
                  href={PROMPT_PRESET_OTHER_CLIENTS_HREF}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-caption text-muted-foreground underline underline-offset-2"
                >
                  {t('otherClients')}
                </a>
              ) : null}
              <p className="text-caption text-muted-foreground">{t('otherAppsHint')}</p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="tertiary" size="sm" onClick={() => onOpenChange(false)}>
            {t('done')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
