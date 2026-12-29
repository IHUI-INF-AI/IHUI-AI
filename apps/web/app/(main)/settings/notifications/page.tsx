// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, PageShell, toast } from '@/components/common'
import { Mail, MessageSquare, Bell, Volume2, Check, Play, Moon } from 'lucide-react'

import { iconButtonClasses } from '@ihui/design-tokens'
import {
  Input,
  Loading,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Switch,
  TapTarget,
  Button,
  SelectableChip,
} from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { useNotification } from '@/hooks/use-notification'
import { useRingtonePreference } from '@/hooks/use-ringtone-preference'
import { RINGTONES, type RingtoneId } from '@ihui/shared/notifications/ringtone'
import { maskEmail, maskPhone } from '@ihui/shared/utils/format-mobile'
import { useAuthStore } from '@/stores/auth'
import {
  querySystemNotificationPermission,
  type SystemNotificationPermissionReport,
} from '@/lib/tauri-bridge'
import { resolveSystemPermissionView } from './system-permission-display'

/** 铃声 id → 词条键。用具名字面量表而不是模板拼接键:
 *  拼接出来的键在词典缺键时渲染出裸键名,且 check-i18n-placeholder-arity 的静态判据认不出它。
 *  RingtoneId 是封闭联合,新增铃声时这里会漏键 ⇒ 由 Record<RingtoneId, string> 编译期兜住。 */
const RINGTONE_NAME_KEYS: Record<RingtoneId, string> = {
  dingdong: 'ringtoneNames.dingdong',
  tritone: 'ringtoneNames.tritone',
  waterdrop: 'ringtoneNames.waterdrop',
  doublebell: 'ringtoneNames.doublebell',
  bubble: 'ringtoneNames.bubble',
  marimba: 'ringtoneNames.marimba',
  chime: 'ringtoneNames.chime',
  knock: 'ringtoneNames.knock',
}

interface NotificationPrefs {
  emailEnabled: boolean
  systemNotif: boolean
  marketingEmail: boolean
  smsEnabled: boolean
  inAppEnabled: boolean
  mobilePushEnabled: boolean
}

const NOTIFICATION_TYPE_KEYS = ['system', 'order', 'project', 'comment', 'mention'] as const

interface DeliveryPrefs {
  quietHoursEnabled: boolean
  quietHoursStart: string
  quietHoursEnd: string
  maxPerHour: string
  maxPerDay: string
  types: string[]
}

const DEFAULT_DELIVERY_PREFS: DeliveryPrefs = {
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  maxPerHour: '20',
  maxPerDay: '100',
  types: [...NOTIFICATION_TYPE_KEYS],
}

// G-402:每键缺省值的单一真相源。读侧从存储值还原时一律回落这张表(从未设置 / 被清空 → 该键默认),
// 不再散写 `!== 'false'` / `=== 'true'`(同一含义两键极性相反 ⇒ 漂移风险);默认态初值也取同一份。
const NOTIFICATION_DEFAULTS: NotificationPrefs = {
  emailEnabled: true,
  systemNotif: true,
  marketingEmail: false,
  smsEnabled: false,
  inAppEnabled: true,
  mobilePushEnabled: true,
}

// 显式 'true'/'false' 优先;缺省(undefined / null / 被清空)回落该键默认 —— 逐值等价于旧散写逻辑,只是集中一处。
const resolvePref = (raw: string | null | undefined, key: keyof NotificationPrefs): boolean =>
  raw === 'true' ? true : raw === 'false' ? false : NOTIFICATION_DEFAULTS[key]

export default function NotificationsPage() {
  const t = useTranslations('settings')
  const tc = useTranslations('common')
  // 2026-10-15 登录态门(与 /chat/favorites、签到助手同型):未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()
  const user = useAuthStore((s) => s.user)
  const { soundEnabled, setSoundEnabled } = useNotification()
  const { ringtoneId, selectRingtone, preview, refreshFromServer } = useRingtonePreference()
  const [prefs, setPrefs] = React.useState<NotificationPrefs>(NOTIFICATION_DEFAULTS)
  const [delivery, setDelivery] = React.useState<DeliveryPrefs>(DEFAULT_DELIVERY_PREFS)
  const [savingDelivery, setSavingDelivery] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  // 系统级通知权限三态:默认 unjudged,绝不在查询前预设 allowed。
  const [systemPermission, setSystemPermission] =
    React.useState<SystemNotificationPermissionReport | null>(null)
  const systemView = resolveSystemPermissionView(systemPermission?.state)

  // 独立查询:系统级权限不依赖登录态,也不依赖偏好接口;失败保持 null(=未判定)。
  React.useEffect(() => {
    let cancelled = false
    querySystemNotificationPermission()
      .then((report) => {
        if (!cancelled) setSystemPermission(report)
      })
      .catch(() => {
        // fail-closed:查询失败不写 allowed,保持未判定。
        if (!cancelled) setSystemPermission(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (!allow) return
    let cancelled = false
    fetchApi<{ settings: Record<string, string> }>('/settings/notifications')
      .then((res) => {
        if (cancelled) return
        if (res.success) {
          const s = res.data.settings
          setPrefs({
            emailEnabled: resolvePref(s.emailEnabled, 'emailEnabled'),
            systemNotif: resolvePref(s.systemNotif, 'systemNotif'),
            marketingEmail: resolvePref(s.marketingEmail, 'marketingEmail'),
            smsEnabled: resolvePref(s.smsEnabled, 'smsEnabled'),
            inAppEnabled: resolvePref(s.inAppEnabled, 'inAppEnabled'),
            mobilePushEnabled: resolvePref(
              s.mobilePushEnabled ?? s.pushEnabled,
              'mobilePushEnabled',
            ),
          })
          let parsedTypes: string[] = [...NOTIFICATION_TYPE_KEYS]
          if (s.types) {
            try {
              const arr: unknown = JSON.parse(s.types)
              if (Array.isArray(arr)) {
                const strings = arr.filter((item): item is string => typeof item === 'string')
                if (strings.length > 0) parsedTypes = strings
              }
            } catch {
              // 坏 JSON 回落全类型，不阻塞页面其余偏好展示
            }
          }
          setDelivery({
            quietHoursEnabled: s.quietHoursEnabled === 'true',
            quietHoursStart: s.quietHoursStart || DEFAULT_DELIVERY_PREFS.quietHoursStart,
            quietHoursEnd: s.quietHoursEnd || DEFAULT_DELIVERY_PREFS.quietHoursEnd,
            maxPerHour: s.maxPerHour ?? DEFAULT_DELIVERY_PREFS.maxPerHour,
            maxPerDay: s.maxPerDay ?? DEFAULT_DELIVERY_PREFS.maxPerDay,
            types: parsedTypes,
          })
          // 声音开关随设备跟随:以服务端为准校正本地与 state;后端无值时本地默认开。
          const serverSound = s.soundEnabled
          setSoundEnabled(serverSound !== '0' && serverSound !== 'false')
        } else {
          setError(t('notificationsLoadFailed'))
        }
      })
      .catch(() => {
        if (cancelled) return
        setError(t('notificationsLoadFailed'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t, allow, setSoundEnabled])

  React.useEffect(() => {
    if (!allow) return
    void refreshFromServer()
  }, [allow, refreshFromServer])

  const update = async (key: keyof NotificationPrefs, value: boolean) => {
    // 乐观更新失败必须回滚:不回滚时开关停在新位置、只有一条 toast,
    // 用户会以为已保存,刷新后又变回去。
    const previous = prefs[key]
    setPrefs((prev) => ({ ...prev, [key]: value }))
    const rollback = () => setPrefs((prev) => ({ ...prev, [key]: previous }))
    try {
      const res = await fetchApi('/settings/notifications', {
        method: 'PUT',
        body: JSON.stringify({ [key]: String(value) }),
      })
      if (res.success) {
        toast.success(t('notificationsSaveSuccess'))
      } else {
        rollback()
        toast.error(t('notificationsSaveFailed'))
      }
    } catch {
      rollback()
      toast.error(t('notificationsSaveFailed'))
    }
  }

  // soundEnabled 保留 useNotification hook 的 localStorage 逻辑,同时同步到后端
  const updateSound = async (value: boolean) => {
    setSoundEnabled(value)
    try {
      const res = await fetchApi('/settings/notifications', {
        method: 'PUT',
        body: JSON.stringify({ soundEnabled: String(value) }),
      })
      if (res.success) {
        toast.success(t('notificationsSaveSuccess'))
      } else {
        toast.error(t('notificationsSaveFailed'))
      }
    } catch {
      toast.error(t('notificationsSaveFailed'))
    }
  }

  // 选中铃声:hook 内已乐观更新本地 + 试听 + PUT,失败回滚;这里只补成功/失败提示。
  const handleSelectRingtone = async (id: RingtoneId) => {
    const ok = await selectRingtone(id)
    if (ok) toast.success(t('notificationsSaveSuccess'))
    else toast.error(t('notificationsSaveFailed'))
  }

  const toggleType = (type: string) => {
    setDelivery((prev) => ({
      ...prev,
      types: prev.types.includes(type)
        ? prev.types.filter((item) => item !== type)
        : [...prev.types, type],
    }))
  }

  const saveDelivery = async () => {
    const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/
    if (
      delivery.quietHoursEnabled &&
      (!timeRe.test(delivery.quietHoursStart) ||
        !timeRe.test(delivery.quietHoursEnd) ||
        delivery.quietHoursStart === delivery.quietHoursEnd)
    ) {
      toast.error(t('notifPref.invalidQuietHours'))
      return
    }
    const maxPerHour = Number(delivery.maxPerHour)
    const maxPerDay = Number(delivery.maxPerDay)
    if (
      !Number.isInteger(maxPerHour) ||
      maxPerHour < 0 ||
      maxPerHour > 1000 ||
      !Number.isInteger(maxPerDay) ||
      maxPerDay < 0 ||
      maxPerDay > 10000
    ) {
      toast.error(t('notifPref.invalidLimit'))
      return
    }
    setSavingDelivery(true)
    try {
      const res = await fetchApi('/settings/notifications', {
        method: 'PUT',
        body: JSON.stringify({
          quietHoursEnabled: String(delivery.quietHoursEnabled),
          quietHoursStart: delivery.quietHoursStart,
          quietHoursEnd: delivery.quietHoursEnd,
          maxPerHour: String(maxPerHour),
          maxPerDay: String(maxPerDay),
          types: JSON.stringify(delivery.types),
        }),
      })
      if (res.success) toast.success(t('notificationsSaveSuccess'))
      else toast.error(t('notificationsSaveFailed'))
    } catch {
      toast.error(t('notificationsSaveFailed'))
    } finally {
      setSavingDelivery(false)
    }
  }

  const boundEmail = user?.email?.trim() || ''
  const boundPhoneRaw = user?.phone?.trim() || ''
  const boundPhone = boundPhoneRaw ? boundPhoneRaw.replace(/^\+?86\s*/, '') : ''
  const emailTarget = boundEmail
    ? t('notifPref.emailBound', { email: maskEmail(boundEmail) })
    : t('notifPref.emailUnbound')
  const phoneTarget = boundPhone
    ? t('notifPref.smsBound', { phone: `+86 ${maskPhone(boundPhone)}` })
    : t('notifPref.smsUnbound')

  return (
    <PageShell className="max-w-full mx-auto w-full px-4 py-4 flex h-full flex-col">
      <div className="shrink-0">
        <h1 className="page-title">{t('notificationsTitle')}</h1>
        <p className="page-subtitle">{t('notificationsDesc')}</p>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
        {!ready ? (
          // 登录态确认中 ≠ 未登录:bootstrap 静默刷新还没跑完时就显「请先登录」,
          // 已登录用户会误判被踢出(与签到助手 HEAD 三态同型,2026-10-15 改判)。
          <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {tc('loading')}
          </div>
        ) : !allow ? (
          <AuthGatePrompt message={tGate('loginRequired')} />
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {tc('loading')}
          </div>
        ) : error ? (
          <p className="py-8 text-center text-body text-destructive">{error}</p>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Mail className="h-4 w-4" />
                  {t('emailNotif')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="block text-body text-muted-foreground">
                      {t('emailNotifDesc')}
                    </span>
                    <p
                      className="text-label text-muted-foreground"
                      data-testid="email-notif-target"
                    >
                      {emailTarget}
                      {!boundEmail && (
                        <a href="/user/profile" className="ml-1 text-primary hover:underline">
                          {t('notifPref.bindNow')}
                        </a>
                      )}
                    </p>
                  </div>
                  <Switch
                    checked={prefs.emailEnabled}
                    disabled={!boundEmail}
                    onCheckedChange={(v) => update('emailEnabled', v)}
                    className="shrink-0"
                  />
                </div>
                {prefs.emailEnabled && (
                  <div className="space-y-3 rounded-md bg-muted/40 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 flex-1 text-body">{t('systemNotif')}</span>
                      <Switch
                        size="sm"
                        checked={prefs.systemNotif}
                        onCheckedChange={(v) => update('systemNotif', v)}
                        className="shrink-0"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 flex-1 text-body">{t('marketingEmail')}</span>
                      <Switch
                        size="sm"
                        checked={prefs.marketingEmail}
                        onCheckedChange={(v) => update('marketingEmail', v)}
                        className="shrink-0"
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="h-4 w-4" />
                  {t('smsNotif')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="block text-body text-muted-foreground">
                      {t('smsNotifDesc')}
                    </span>
                    <p
                      className="font-mono text-label text-muted-foreground"
                      data-testid="sms-notif-target"
                    >
                      {phoneTarget}
                      {!boundPhone && (
                        <a
                          href="/user/profile"
                          className="ml-1 font-sans text-primary hover:underline"
                        >
                          {t('notifPref.bindNow')}
                        </a>
                      )}
                    </p>
                  </div>
                  <Switch
                    checked={prefs.smsEnabled}
                    disabled={!boundPhone}
                    onCheckedChange={(v) => update('smsEnabled', v)}
                    className="shrink-0"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4" />
                  {t('pushNotif')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 text-body text-muted-foreground">
                    {t('pushNotifDesc')}
                  </span>
                  <Switch
                    checked={prefs.inAppEnabled}
                    onCheckedChange={(v) => update('inAppEnabled', v)}
                    className="shrink-0"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4" />
                  {t('notifPref.mobilePush')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 text-body text-muted-foreground">
                    {t('notifPref.mobilePushDesc')}
                  </span>
                  <Switch
                    checked={prefs.mobilePushEnabled}
                    onCheckedChange={(v) => update('mobilePushEnabled', v)}
                    className="shrink-0"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Moon className="h-4 w-4" />
                  {t('notifPref.deliveryTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-body">{t('notifPref.quietHours')}</p>
                    <p className="text-label text-muted-foreground">
                      {t('notifPref.quietHoursDesc')}
                    </p>
                  </div>
                  <Switch
                    checked={delivery.quietHoursEnabled}
                    onCheckedChange={(v) =>
                      setDelivery((prev) => ({ ...prev, quietHoursEnabled: v }))
                    }
                    className="shrink-0"
                  />
                </div>
                {delivery.quietHoursEnabled && (
                  <div className="grid grid-cols-2 gap-3 rounded-md bg-muted/40 p-3">
                    <label className="space-y-1 text-label text-muted-foreground">
                      <span>{t('notifPref.quietHoursStart')}</span>
                      <Input
                        type="time"
                        aria-label={t('notifPref.quietHoursStart')}
                        value={delivery.quietHoursStart}
                        onChange={(e) =>
                          setDelivery((prev) => ({ ...prev, quietHoursStart: e.target.value }))
                        }
                        className="block h-8 w-full rounded-md border border-line-container bg-background px-2 text-body text-foreground shadow-none"
                      />
                    </label>
                    <label className="space-y-1 text-label text-muted-foreground">
                      <span>{t('notifPref.quietHoursEnd')}</span>
                      <Input
                        type="time"
                        aria-label={t('notifPref.quietHoursEnd')}
                        value={delivery.quietHoursEnd}
                        onChange={(e) =>
                          setDelivery((prev) => ({ ...prev, quietHoursEnd: e.target.value }))
                        }
                        className="block h-8 w-full rounded-md border border-line-container bg-background px-2 text-body text-foreground shadow-none"
                      />
                    </label>
                  </div>
                )}

                <div className="space-y-2">
                  <div>
                    <p className="text-body">{t('notifPref.rateLimit')}</p>
                    <p className="text-label text-muted-foreground">
                      {t('notifPref.rateLimitDesc')}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1 text-label text-muted-foreground">
                      <span>{t('notifPref.maxPerHour')}</span>
                      <Input
                        type="number"
                        min={0}
                        max={1000}
                        value={delivery.maxPerHour}
                        onChange={(e) =>
                          setDelivery((prev) => ({ ...prev, maxPerHour: e.target.value }))
                        }
                        className="block h-8 w-full rounded-md border border-line-container bg-background px-2 text-body text-foreground shadow-none"
                      />
                    </label>
                    <label className="space-y-1 text-label text-muted-foreground">
                      <span>{t('notifPref.maxPerDay')}</span>
                      <Input
                        type="number"
                        min={0}
                        max={10000}
                        value={delivery.maxPerDay}
                        onChange={(e) =>
                          setDelivery((prev) => ({ ...prev, maxPerDay: e.target.value }))
                        }
                        className="block h-8 w-full rounded-md border border-line-container bg-background px-2 text-body text-foreground shadow-none"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <p className="text-body">{t('notifPref.typesTitle')}</p>
                    <p className="text-label text-muted-foreground">{t('notifPref.typesDesc')}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {NOTIFICATION_TYPE_KEYS.map((type) => {
                      const selected = delivery.types.includes(type)
                      return (
                        <SelectableChip
                          key={type}
                          selected={selected}
                          variant="cta"
                          size="sm"
                          className="rounded-full"
                          onClick={() => toggleType(type)}
                        >
                          {
                            (
                              {
                                system: t('notifPref.types.system'),
                                order: t('notifPref.types.order'),
                                project: t('notifPref.types.project'),
                                comment: t('notifPref.types.comment'),
                                mention: t('notifPref.types.mention'),
                              } as const
                            )[type]
                          }
                        </SelectableChip>
                      )
                    })}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button size="sm" onClick={saveDelivery} disabled={savingDelivery}>
                    {savingDelivery ? t('notifPref.saving') : t('notifPref.saveDelivery')}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4" />
                  {t('systemPermissionTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 text-body text-muted-foreground">
                    {t('systemPermissionDesc')}
                  </span>
                  <span
                    data-testid="system-permission-state"
                    data-state={systemView.state}
                    className="shrink-0 font-mono text-label"
                  >
                    {t(systemView.labelKey)}
                  </span>
                </div>
                {systemView.showDeniedHint && (
                  <p
                    data-testid="system-permission-denied-hint"
                    className="text-body text-destructive"
                  >
                    {t('systemPermissionDeniedHint')}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Volume2 className="h-4 w-4" />
                  {t('labels.notificationSound')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 text-body text-muted-foreground">
                    {t('desc.notificationSound')}
                  </span>
                  <Switch
                    checked={soundEnabled}
                    onCheckedChange={updateSound}
                    className="shrink-0"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="h-4 w-4" />
                  {t('labels.notificationRingtone')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-3 text-body text-muted-foreground">
                  {t('desc.notificationRingtone')}
                </p>
                <div
                  role="radiogroup"
                  tabIndex={0}
                  aria-label={t('labels.notificationRingtone')}
                  className="space-y-2"
                  onKeyDown={(e) => {
                    if (
                      e.key !== 'ArrowDown' &&
                      e.key !== 'ArrowUp' &&
                      e.key !== 'ArrowLeft' &&
                      e.key !== 'ArrowRight'
                    )
                      return
                    const options = Array.from(
                      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
                    )
                    const current = options.indexOf(document.activeElement as HTMLButtonElement)
                    if (current < 0) return
                    e.preventDefault()
                    const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1
                    const next = (current + delta + options.length) % options.length
                    options[next]?.focus()
                  }}
                >
                  {RINGTONES.map((ring) => {
                    const checked = ringtoneId === ring.id
                    // 角色档:铃声选项是 control,圆角取 md(半径角色门 150)。
                    return (
                      <TapTarget
                        key={ring.id}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        onClick={() => void handleSelectRingtone(ring.id)}
                        className={`flex w-full items-center gap-3 rounded-md border border-line-container px-3 py-2 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-focus ${
                          checked
                            ? 'border-line-container-strong bg-muted/40'
                            : 'border-line-container'
                        }`}
                      >
                        <span className="min-w-0 flex-1 text-body">
                          {t(RINGTONE_NAME_KEYS[ring.id])}
                        </span>
                        <Tooltip content={t('ringtonePreview')}>
                          <span
                            role="button"
                            tabIndex={0}
                            aria-label={t('ringtonePreview')}
                            onClick={(e) => {
                              e.stopPropagation()
                              preview(ring.id)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation()
                                preview(ring.id)
                              }
                            }}
                            className={iconButtonClasses('default')}
                          >
                            <Play className="h-4 w-4" />
                          </span>
                        </Tooltip>
                        {checked && <Check className="h-4 w-4 shrink-0 text-primary" />}
                      </TapTarget>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
