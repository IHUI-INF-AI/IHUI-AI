// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check } from 'lucide-react'

/**
 * 2026-12-12 改造：原「与主流方案对比」表把 ChatGPT Plus / Claude Pro / Dify / LangSmith
 * 逐格标成 ✗，其中至少 6 处与事实不符（ChatGPT 有免费版与 GPT Store、Claude Projects 有文档检索、
 * LangSmith 有免费档与 org/workspace、Dify 的 Apache 2.0 带附加条款……）。既违反《反不正当竞争法》
 * 第十一条的商业诋毁口径，也会被懂行的用户当场打脸。改成只陈述 IHUI 自己的平台能力清单：
 * 不列竞品、不打对错，事实可核，宣传合规。
 */
const CAPABILITY_KEYS = [
  'comparison.price',
  'comparison.llmCount',
  'comparison.multiTenant',
  'comparison.rag',
  'comparison.agentMarket',
  'comparison.eightEnds',
  'comparison.openSource',
  'comparison.selfHost',
  'comparison.apache2',
  'comparison.privateDeploy',
] as const

export function ComparisonTable(): React.JSX.Element {
  const t = useTranslations('pricingPage')

  return (
    <section className="mx-auto mt-14 max-w-5xl">
      <div className="text-center">
        <h2 className="text-heading font-bold tracking-tight min-[768px]:text-display">
          {t('comparison.title')}
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-body text-muted-foreground min-[768px]:text-base">
          {t('comparison.subtitle')}
        </p>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[1024px]:grid-cols-5">
        {CAPABILITY_KEYS.map((key) => (
          <li
            key={key}
            className="flex items-center gap-2 rounded-md border border-stroke-default bg-card p-2 text-body"
          >
            <Check className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="font-medium">{t(key)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
