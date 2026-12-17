// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// O76b-2(抽件):AI 消息的元数据展开面板从 MessageItem.tsx 里整段搬出。
// 判据(可见性 / 懒取触发 / 摘要信封)仍住父件的原位置,本件只负责把已算好的值画出来,
// 所以父件那句 `!isUser && hasMetadata && metadataExpanded` 由调用方持有,组件内不再复算。
import { isChatMetadataKindSummary, METADATA_PROCESS_KIND_KEYS } from '@ihui/shared/chat'
import type { useTranslations } from 'next-intl'
import { UsageBreakdown } from './message-item-parts'

/** 懒取钩子的返回值形状(只声明本面板读到的部分,避免把 hook 内部类型外泄成硬依赖)。 */
export interface MessageMetadataLazyState {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  metadata?: Record<string, unknown> | null
}

export interface MessageMetadataProps {
  /** 目标消息 id —— 只用于 data-testid 定位,不参与数据取值。 */
  messageId: string
  /** 消息体内已有的 usage 与 model(原样透传给 UsageBreakdown)。 */
  usage: unknown
  model?: string
  /** 列表读面是否带摘要信封;缺席时整块懒取区不渲染。 */
  summarizedMetadata: boolean
  /** 展开时懒取的九类全文状态。 */
  lazyMetadata: MessageMetadataLazyState
  /** 翻译函数(`useTranslations('chat')` 的返回值,与父件同源)。 */
  t: ReturnType<typeof useTranslations>
}

export function MessageMetadata({
  messageId,
  usage,
  model,
  summarizedMetadata,
  lazyMetadata,
  t,
}: MessageMetadataProps) {
  return (
    <div
      className="mt-1.5 rounded-md border border-stroke-default bg-muted/30 p-2 text-label"
      data-testid={`message-metadata-panel-${messageId}`}
    >
      <UsageBreakdown usage={usage} model={model} />
      {summarizedMetadata && (
        <div className="mt-1" data-testid={`message-metadata-lazy-${messageId}`}>
          {lazyMetadata.status === 'failed' ? (
            <p
              className="text-muted-foreground"
              data-testid={`message-metadata-lazy-failed-${messageId}`}
            >
              {t('message.metadataUnavailable')}
            </p>
          ) : lazyMetadata.status === 'ready' ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5">
              {METADATA_PROCESS_KIND_KEYS.map((key) => {
                const value = lazyMetadata.metadata?.[key]
                const summary = isChatMetadataKindSummary(value) ? value : null
                const count = Array.isArray(value) ? value.length : summary?.count
                const present = value !== undefined && value !== null
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2"
                    data-testid={`message-metadata-kind-${key}-${messageId}`}
                  >
                    <dt className="font-mono text-muted-foreground">{key}</dt>
                    <dd className="tabular-nums">
                      {present ? (count !== undefined ? String(count) : '·') : '—'}
                    </dd>
                  </div>
                )
              })}
            </dl>
          ) : (
            <p
              className="text-muted-foreground"
              data-testid={`message-metadata-lazy-loading-${messageId}`}
            >
              {t('message.metadataLoading')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
