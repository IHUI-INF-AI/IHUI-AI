// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 页面感知条(浏览器插件端,2026-12-05)。
 *
 * 插件最大的优势是知道用户正在看哪个网页,但侧栏此前对这个事实零利用 —— 用户问
 * "这页说的什么/帮我总结",AI 只能反问网址。这里读取当前标签页的标题与来源,
 * 点击把页面上下文写进输入框(是否发送仍由用户决定,不替用户做主)。
 *
 * 2026-12-05 增加自家站点识别:当用户就在智汇AI 的 Web 应用里时,页名与记录 ID
 * 走 `@ihui/shared/chat/page-names` 的同一份字典(「订单」「模型网关」),而不是
 * 浏览器标签标题(「订单管理 - 智汇AI」)—— 与 Web 侧栏的 AI 面板说同一句话。
 *
 * 边界(宁可少采):
 *  - 只认 http/https;chrome://、扩展页、新标签页一律不显示;
 *  - 只传 origin + pathname,不传 query(查询串可能带一次性凭据/搜索词);
 *  - 标题截断 60 字。
 */

import { useCallback, useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { buildPageAssistPrompt } from '@ihui/shared/chat/page-assist'
import { entityIdFromPath, isIhuiWebHost, pageNameFromPath } from '@ihui/shared/chat/page-names'

import { useI18n } from '../../../src/i18n'
import { Button } from '@ihui/ui-react'

interface ActivePage {
  title: string
  origin: string
  path: string
  /** 面向用户的页名:自家站点走共享字典,外部网页用标签标题 */
  label: string
  /** 自家站点正在查看的记录 ID(如订单号);外部网页为 null */
  entityId: string | null
}

export function PageContextBar({ onPick }: { onPick: (prompt: string) => void }) {
  const { t } = useI18n()
  const [page, setPage] = useState<ActivePage | null>(null)

  useEffect(() => {
    let alive = true
    const read = async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
        const tab = tabs[0]
        const url = tab?.url ?? ''
        if (!/^https?:/i.test(url)) {
          if (alive) setPage(null)
          return
        }
        const u = new URL(url)
        if (!alive) return
        const title = (tab?.title ?? '').trim() || u.host
        const ours = isIhuiWebHost(u.hostname)
        setPage({
          title,
          origin: u.origin,
          path: u.pathname,
          label: ours ? pageNameFromPath(u.pathname) : title.slice(0, 60),
          entityId: ours ? entityIdFromPath(u.pathname) : null,
        })
      } catch {
        // 权限不可用或标签页已关闭:不显示感知条,不阻断聊天。
        if (alive) setPage(null)
      }
    }
    void read()
    const onSwitch = () => void read()
    const onUpdated = (_tabId: number, info: chrome.tabs.OnUpdatedInfo) => {
      if (info.status === 'complete' || typeof info.title === 'string') void read()
    }
    chrome.tabs.onActivated.addListener(onSwitch)
    chrome.tabs.onUpdated.addListener(onUpdated)
    return () => {
      alive = false
      chrome.tabs.onActivated.removeListener(onSwitch)
      chrome.tabs.onUpdated.removeListener(onUpdated)
    }
  }, [])

  const handlePick = useCallback(() => {
    if (!page) return
    onPick(
      buildPageAssistPrompt({
        pageName: page.label,
        pathname: `${page.origin}${page.path}`,
        heading: page.title,
        entityId: page.entityId,
      }),
    )
  }, [onPick, page])

  if (!page) return null

  return (
    <div
      className="mx-2.5 mb-1.5 flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2 py-1.5"
      data-testid="ext-page-context"
    >
      <span className="flex min-w-0 items-center gap-1.5 text-size-caption text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{t('chat.pageAssist.looking', { page: page.label })}</span>
      </span>
      <Button size="auto" variant="bare"
        type="button"
        onClick={handlePick}
        className="gap-0 shrink-0 text-size-caption font-medium text-primary hover:underline"
        data-testid="ext-page-assist-analyze"
      >
        {t('chat.pageAssist.analyze')}
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
