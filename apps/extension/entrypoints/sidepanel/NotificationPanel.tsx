// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useNotificationStore } from '../../lib/notification-store'
import { useI18n } from '../../src/i18n'
import { fmtDate } from '../../lib/date-utils'
import { Button, CloseButton } from '@ihui/ui-react'

export default function NotificationPanel() {
  const { t } = useI18n()
  const { notifications, visible, markAllRead, setVisible, clearAll } = useNotificationStore()

  if (!visible) return null

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-[90]" onClick={() => setVisible(false)} />
      {/* 豁免类别:侧边抽屉左向贴边影(方向性边缘影),非层级投影 */}
      <div
        className="fixed top-0 right-0 bottom-0 w-[300px] max-w-[90vw] bg-card shadow-[-4px_0_16px_rgba(0,0,0,0.08)] z-[100] flex flex-col"
        role="dialog"
        aria-label={t('notification.title')}
      >
        <div className="flex items-center justify-between px-3 py-2.5 shrink-0">
          <span className="font-semibold text-size-body-sm">{t('notification.title')}</span>
          <div className="flex items-center gap-1.5">
            <Button size="auto" variant="bare"
              className="gap-0 bg-transparent border border-line-container rounded-md px-2 py-0.5 text-size-caption cursor-pointer text-inherit hover:bg-muted"
              onClick={markAllRead}
              type="button"
            >
              {t('notification.markAllRead')}
            </Button>
            <Button size="auto" variant="bare"
              className="gap-0 bg-transparent border border-line-container rounded-md px-2 py-0.5 text-size-caption cursor-pointer text-inherit hover:bg-muted"
              onClick={clearAll}
              type="button"
            >
              {t('notification.clearAll')}
            </Button>
            {/* 2026-09-16 全项目统一关闭按钮 token(标题栏行内,不加 floating) */}
            <CloseButton aria-label={t('notification.close')} onClick={() => setVisible(false)} />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5">
          {notifications.length === 0 ? (
            <div className="py-8 px-3 text-center text-muted-foreground text-xs">
              {t('notification.empty')}
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`px-2.5 py-2 rounded-md mb-0.5 ${n.isRead ? '' : 'bg-muted'}`}
              >
                <div className="font-medium text-xs mb-0.5">{n.title}</div>
                {n.content ? (
                  <div className="text-size-caption text-muted-foreground mb-0.5 break-words">
                    {n.content}
                  </div>
                ) : null}
                <div className="text-size-badge text-muted-foreground">{fmtDate(n.createdAt)}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
