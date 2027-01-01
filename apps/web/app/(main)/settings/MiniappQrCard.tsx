// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { Smartphone as SmartphoneIcon } from 'lucide-react'
import { Tooltip } from '@/components/feedback'
import { Card, CardHeader, CardTitle, CardContent, QrImage } from '@ihui/ui-react'
import {
  MINIAPP_PLATFORMS,
  getMiniappOpenHref,
  type MiniappPlatformId,
} from '@ihui/shared/constants/miniapp-platforms'

const PLATFORM_LABEL_KEYS: Record<MiniappPlatformId, string> = {
  wechat: 'miniappPlatformWechat',
  alipay: 'miniappPlatformAlipay',
  douyin: 'miniappPlatformDouyin',
}

interface Props {
  t: (k: string) => string
}

/** 2026-12-30:三端小程序统一入口，每端提供小码点击/扫码两种打开方式，不再只放微信。 */
export function MiniappQrCard({ t }: Props) {
  return (
    <Card data-testid="settings-miniapp-qr">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <SmartphoneIcon className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{t('miniappTitle')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-3 text-caption leading-relaxed text-muted-foreground">
          {t('miniappQrDesc')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {MINIAPP_PLATFORMS.map((platform) => {
            const label = t(PLATFORM_LABEL_KEYS[platform.id])
            const openInNewTab = platform.id !== 'douyin'
            const openLabel = `${label} ${t('miniappOpen')}`
            return (
              <Tooltip key={platform.id} content={openLabel}>
                <a
                  href={getMiniappOpenHref(platform)}
                  {...(openInNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  data-testid={`settings-miniapp-open-${platform.id}`}
                  aria-label={openLabel}
                  className="group/tile flex flex-col items-center justify-center gap-2 rounded-lg p-1 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-focus focus-visible:ring-offset-2"
                >
                  <QrImage
                    src={platform.qrSrc}
                    alt={label}
                    size="xs"
                    className="h-20 w-20"
                    loading="eager"
                    data-testid={`settings-miniapp-qr-${platform.id}`}
                  />
                  <span className="flex items-center gap-1 text-caption font-medium text-foreground">
                    {label}
                    <ExternalLink
                      aria-hidden="true"
                      className="h-3 w-3 text-muted-foreground transition-colors group-hover/tile:text-foreground"
                    />
                  </span>
                </a>
              </Tooltip>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
