// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { WechatBackendCapability } from '@ihui/types'
import { cn } from '@/lib/utils'

const SUPPORT_LABELS: Array<[keyof WechatBackendCapability['supports'], string]> = [
  ['qrcodeLogin', '扫码登录'],
  ['text', '文本'],
  ['image', '图片'],
  ['file', '文件'],
  ['voice', '语音'],
  ['group', '群聊'],
  ['moments', '朋友圈'],
  ['typing', 'typing'],
  ['proactivePush', '主动推送'],
  ['webhookInbound', 'Webhook 入站'],
]

const COMPLIANCE_LABELS: Record<WechatBackendCapability['compliance'], string> = {
  official: '官方通道',
  'local-bridge': '本地桥',
  mock: '演示',
}

export default function CapabilitiesStrip({
  capabilities,
}: {
  capabilities: WechatBackendCapability[]
}) {
  if (capabilities.length === 0) return null
  return (
    <div className="grid grid-cols-1 gap-2 min-[900px]:grid-cols-3">
      {capabilities.map((item) => {
        const enabled = SUPPORT_LABELS.filter(([key]) => item.supports[key]).map(
          ([, label]) => label,
        )
        const disabled = SUPPORT_LABELS.filter(([key]) => !item.supports[key]).map(
          ([, label]) => label,
        )
        return (
          <div key={item.backend} className="space-y-1.5 rounded-lg bg-muted/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-body font-medium">{item.label}</p>
              <span
                className={cn(
                  'shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                  item.compliance === 'official'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-background text-muted-foreground',
                )}
              >
                {COMPLIANCE_LABELS[item.compliance]}
              </span>
            </div>
            <p className="text-label leading-relaxed text-muted-foreground">{item.notes}</p>
            <p className="text-label leading-relaxed">
              <span className="font-medium text-foreground">支持</span>
              <span className="text-muted-foreground">：{enabled.join('、') || '—'}</span>
            </p>
            {disabled.length > 0 ? (
              <p className="text-label leading-relaxed">
                <span className="font-medium text-muted-foreground">不支持</span>
                <span className="text-muted-foreground/70">：{disabled.join('、')}</span>
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
