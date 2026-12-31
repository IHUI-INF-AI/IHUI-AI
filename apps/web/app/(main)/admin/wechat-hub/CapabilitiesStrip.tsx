// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { WechatBackendCapability } from '@ihui/types'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/data'

type TFn = (key: string, values?: Record<string, string | number>) => string
const SUPPORT_KEYS: Array<[keyof WechatBackendCapability['supports'], string]> = [
  ['qrcodeLogin', 'capQrcodeLogin'],
  ['text', 'capText'],
  ['image', 'capImage'],
  ['file', 'capFile'],
  ['voice', 'capVoice'],
  ['group', 'capGroup'],
  ['moments', 'capMoments'],
  ['typing', 'capTyping'],
  ['proactivePush', 'capProactivePush'],
  ['webhookInbound', 'capWebhookInbound'],
]

const COMPLIANCE_KEYS: Record<WechatBackendCapability['compliance'], string> = {
  official: 'compOfficial',
  'local-bridge': 'compLocalBridge',
  mock: 'compMock',
}

export default function CapabilitiesStrip({
  capabilities,
}: {
  capabilities: WechatBackendCapability[]
}) {
  const t = useTranslations('admin.wechatHubUi') as unknown as TFn
  if (capabilities.length === 0) return null
  return (
    <div className="grid grid-cols-1 gap-2 min-[900px]:grid-cols-3">
      {capabilities.map((item) => {
        const enabled = SUPPORT_KEYS.filter(([key]) => item.supports[key]).map(
          ([, key]) => t(key),
        )
        const disabled = SUPPORT_KEYS.filter(([key]) => !item.supports[key]).map(
          ([, key]) => t(key),
        )
        return (
          <div key={item.backend} className="space-y-1.5 rounded-lg bg-muted-soft p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-body font-medium">{item.label}</p>
              <Badge
                variant={item.compliance === 'official' ? 'success' : 'default'}
                className="shrink-0"
              >
                {t(COMPLIANCE_KEYS[item.compliance])}
              </Badge>
            </div>
            <p className="text-label leading-relaxed text-muted-foreground">{item.notes}</p>
            <p className="text-label leading-relaxed">
              <span className="font-medium text-foreground">{t('support')}</span>
              <span className="text-muted-foreground">{t('colon')}{enabled.join(t('listSep')) || '—'}</span>
            </p>
            {disabled.length > 0 ? (
              <p className="text-label leading-relaxed">
                <span className="font-medium text-muted-foreground">{t('unsupported')}</span>
                <span className="text-muted-foreground/70">{t('colon')}{disabled.join(t('listSep'))}</span>
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠