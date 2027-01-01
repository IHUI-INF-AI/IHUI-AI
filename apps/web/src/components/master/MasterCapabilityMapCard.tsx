// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管「能力地图」说明卡（2026-12-30 立）。
 *
 * 冷启动时只看到几句短示例，用户不知道总管还能干什么。这里在空态欢迎卡里加一个
 * 默认收起的说明卡：展开后按 6 大能力（交付产物 / 派活组团 / 运营盘账 / 定时任务 /
 * 记忆偏好 / 追溯记录）各给一句说明 + 一条示例；整项能力卡可点，点一下即把对应示例作为消息发出。
 * 键与顺序复用 `@ihui/shared/master` 的 MASTER_CAPABILITY_KEYS，与 RN 共享屏同一份。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import { Compass } from 'lucide-react'
import { Button } from '@ihui/ui-react'

import {
  MASTER_CAPABILITY_KEYS,
  type MasterCapabilityKey,
} from '@ihui/shared/master/capability-map'

/**
 * 能力名称 / 说明 / 示例的**字面量键表**（2026-12-30）。
 * 守门 check-i18n-placeholder-arity 明令禁模板拼接键（`${key}.name` 这类运行时才知候选域的键）：
 * 改成字面量键表后，缺键/参数不一致能被 data-keys 与 placeholder-arity 两道门静态核对。
 */
const CAPABILITY_TEXT_KEYS = {
  deliver: { name: 'deliver.name', desc: 'deliver.desc', example: 'deliver.example' },
  delegate: { name: 'delegate.name', desc: 'delegate.desc', example: 'delegate.example' },
  operate: { name: 'operate.name', desc: 'operate.desc', example: 'operate.example' },
  schedule: { name: 'schedule.name', desc: 'schedule.desc', example: 'schedule.example' },
  memory: { name: 'memory.name', desc: 'memory.desc', example: 'memory.example' },
  trace: { name: 'trace.name', desc: 'trace.desc', example: 'trace.example' },
} as const satisfies Record<MasterCapabilityKey, { name: string; desc: string; example: string }>

export function MasterCapabilityMapCard({ onPrompt }: { onPrompt: (prompt: string) => void }) {
  const t = useTranslations('masterCapability')
  const [expanded, setExpanded] = React.useState(false)

  return (
    <div className="mt-3 border-t border-line-divider pt-2.5" data-testid="master-capability-map">
      <Button
        variant="ghost"
        size="xs"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        data-testid="master-capability-map-toggle"
        className="text-master-ink"
      >
        <Compass className="h-4 w-4 text-master-ink-muted" aria-hidden />
        {expanded ? t('collapse') : t('expand')}
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-master-ink-muted" aria-hidden />
        ) : (
          <ChevronDown className="h-4 w-4 text-master-ink-muted" aria-hidden />
        )}
      </Button>

      {expanded ? (
        <div className="mt-2 space-y-1.5" data-testid="master-capability-map-list">
          <p className="text-size-caption text-master-ink-subtle">{t('hint')}</p>
          {MASTER_CAPABILITY_KEYS.map((key) => {
            const textKeys = CAPABILITY_TEXT_KEYS[key]
            const name = t(textKeys.name)
            const desc = t(textKeys.desc)
            const example = t(textKeys.example)
            return (
              <Button
                key={key}
                type="button"
                variant="ghost"
                size="auto"
                padX="2.5"
                padY="2"
                data-testid={`master-capability-example-${key}`}
                aria-label={`${name}：${example}`}
                onClick={() => onPrompt(example)}
                className="block w-full rounded-md bg-master-soft text-left hover:bg-master-soft hover:text-master-ink"
              >
                <span className="block text-size-caption font-medium text-master-ink">{name}</span>
                <span className="block text-size-caption text-master-ink-subtle">{desc}</span>
                <span className="mt-1 block text-size-caption text-master-ink-muted underline decoration-dotted underline-offset-2">
                  {`→ ${example}`}
                </span>
              </Button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
