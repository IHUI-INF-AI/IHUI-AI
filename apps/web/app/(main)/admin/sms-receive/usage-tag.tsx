// 短信台账用途标签(2026-12-19 页面治理：自 page.tsx 拆出)
import { useTranslations } from 'next-intl'
import type { PhoneHistoryItem } from './types'

/** 台账用途小标签:注册=新号首次接码 / 登录=该号已注册过该平台 */
export function UsageTag({ kind }: { kind: PhoneHistoryItem['usageKind'] }) {
  const t = useTranslations('admin.smsReceivePage')
  if (kind === 'register')
    return (
      <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-label text-emerald-600">
        {t('usageRegister')}
      </span>
    )
  if (kind === 'login')
    return (
      <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-label text-amber-600">
        {t('usageLogin')}
      </span>
    )
  return (
    <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">{t('usageOther')}</span>
  )
}