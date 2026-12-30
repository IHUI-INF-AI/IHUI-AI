// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatHistoryPage — 历史对话列表(2026-07-25 立)。
 *
 * 数据源:GET /api/chat/conversations(分页 PageData<ConversationSummary>)。
 * 列表项:对话标题 + 最后消息 + 更新时间 + 消息数,每项有删除按钮(deleteConversation)。
 * 点击在插件内续聊(2026-12-05 起:带 ?cid= 回读服务端会话);右侧另留「在网页版打开」。
 */
import { toFriendlyOr } from '@ihui/shared/utils'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchApi, deleteConversation, type PageData } from '@ihui/api-client'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { useI18n } from '../../../src/i18n'
import { fmtDate } from '../../../lib/date-utils'
import { openInWeb as openItemInWeb } from '../../../lib/open-in-web'

interface ConversationSummary {
  id: string
  title: string
  lastMessage?: string | null
  lastMessageAt?: string | null
  updatedAt?: string | null
  messageCount?: number
}

export default function ChatHistoryPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [items, setItems] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<PageData<ConversationSummary>>('/api/chat/conversations', {
        params: { page: 1, pageSize: 30 },
      })
      if (res.success) setItems(res.data.list)
      else setError(res.error || t('common.failed'))
    } catch (e) {
      setError(toFriendlyOr(e, t('common.failed')))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 挂载时加载一次,load 依赖 t/setState 但无需重跑
  }, [])

  const onDelete = async (id: string) => {
    const res = await deleteConversation(id)
    if (res.success) {
      setItems((prev) => prev.filter((c) => c.id !== id))
    }
  }

  if (loading) {
    return (
      <div className="text-center text-muted-foreground py-8 px-4 text-sm">
        {t('common.loading')}
      </div>
    )
  }
  if (error) {
    return (
      <div className="m-2 flex flex-col items-center gap-2">
        <div className="bg-destructive/10 text-destructive px-2.5 py-2 rounded-md border border-line-danger text-xs text-center">
          {error}
        </div>
        <Button size="auto" variant="bare"
          type="button"
          onClick={() => void load()}
          className="gap-0 px-3 py-1.5 text-xs rounded-md border border-line-container bg-card text-foreground cursor-pointer hover:bg-muted/50 transition-colors"
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <div className="p-3 md:p-4 flex flex-col gap-2.5">
      <div className="flex items-center justify-between pb-2">
        <h3 className="m-0 text-sm font-semibold">{t('chat.history')}</h3>
        <div className="flex items-center gap-1.5">
          {/* D28 会话导入入口:与「历史对话」同页,导入完成后回到本页即为刷新后的列表 */}
          <Button size="auto" variant="bare"
            type="button"
            onClick={() => navigate('/chat/import')}
            className="gap-0 px-2 py-1 text-size-caption rounded-md border border-line-container bg-card text-foreground cursor-pointer hover:bg-muted/50 transition-colors"
          >
            {t('conversationImport.entry')}
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">{items.length}</span>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="text-center text-muted-foreground py-8 px-4 text-sm">
          {t('common.empty')}
        </div>
      ) : (
        items.map((c) => (
          <Card
            key={c.id}
            data-testid={`history-item-${c.id}`}
            className="rounded-lg border-line-container shadow-none cursor-pointer hover:bg-muted/50 transition-colors"
            onClick={() => navigate(`/chat?cid=${encodeURIComponent(c.id)}`)}
          >
            <CardContent className="p-3 min-[640px]:p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium text-sm flex-1 min-w-0 truncate">{c.title || '—'}</div>
                <div className="shrink-0 flex items-center gap-1">
                  <Button size="auto" variant="bare"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      openItemInWeb(`/chat?conversationId=${encodeURIComponent(c.id)}`)
                    }}
                    className="gap-0 shrink-0 px-2 py-1 text-size-caption rounded-md border border-line-container bg-card text-foreground cursor-pointer hover:bg-muted/50 transition-colors"
                  >
                    {t('apps.openInWeb')}
                  </Button>
                  <Button size="auto" variant="bare"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      void onDelete(c.id)
                    }}
                    className="gap-0 shrink-0 px-2 py-1 text-size-caption rounded-md border border-line-container bg-card text-foreground cursor-pointer hover:bg-muted/50 transition-colors"
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              </div>
              {c.lastMessage ? (
                <p className="m-0 mt-1 text-xs text-muted-foreground line-clamp-1">
                  {c.lastMessage}
                </p>
              ) : null}
              <div className="mt-1.5 flex items-center gap-2 text-size-caption text-muted-foreground">
                <span className="whitespace-nowrap">{fmtDate(c.lastMessageAt || c.updatedAt)}</span>
                {typeof c.messageCount === 'number' ? (
                  <span className="tabular-nums">{c.messageCount} 条</span>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
