// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'

/**
 * 区块卡:标题 + 可选动作 + 内容的分节容器。
 *
 * 此前 `admin/fin-accounting/tabs.tsx` 与 `admin/hr-lifecycle/ui.tsx` 各写一份逐字相同的
 * `Card`(235 字符),两处都叫 Card 但都不是 UI 库那个 `Card` —— 后者是带内边距阴影的通用卡,
 * 这一格是"带 h2 小节标题的分区壳"。改名 `SectionCard` 就是为了让这个区别在 import 处就看得见。
 */
export function SectionCard({
  title,
  actions,
  children,
}: {
  title: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-lg border border-stroke-subtle bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="section-title-sm">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  )
}