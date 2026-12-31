// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'

import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { MessageCircleQuestion, Search } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatAskResult, WechatAskSqlResult } from '@ihui/types'
import { buildResultCsv } from './copy-result-csv'
import { formatWechatMonthDayTime } from './format-time'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { copyTextToClipboard } from '@/lib/clipboard'

const EXAMPLE_KEYS = ['ex1', 'ex2', 'ex3'] as const

export default function AskPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatAskPanel')
  const [question, setQuestion] = React.useState('')
  const [conversationId, setConversationId] = React.useState('all')
  const [useSql, setUseSql] = React.useState(false)
  const [result, setResult] = React.useState<WechatAskResult | null>(null)
  const [sqlResult, setSqlResult] = React.useState<WechatAskSqlResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [rowsOpen, setRowsOpen] = React.useState(false)
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null)
  const [copyError, setCopyError] = React.useState<{ key: string; message: string } | null>(null)
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  const conversationsQuery = useQuery({
    queryKey: ['wechat-hub', 'conversations', accountId],
    queryFn: () => wechatHubApi.conversations(accountId, 100),
  })
  const conversations = conversationsQuery.data ?? []

  const askMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.ask(accountId, {
        question,
        conversationId: conversationId === 'all' ? undefined : conversationId,
      }),
    onSuccess: (data) => {
      setResult(data)
      setSqlResult(null)
      setError(null)
      setRowsOpen(false)
      setCopiedKey(null)
      setCopyError(null)
    },
    onError: (e) => {
      setResult(null)
      setSqlResult(null)
      setError(toFriendlyOr(e, t('askFailed')))
      setRowsOpen(false)
      setCopiedKey(null)
      setCopyError(null)
    },
  })

  /** 只读查询：SQL 由服务端生成、校验、执行，前端只展示模型写了什么。 */
  const sqlMutation = useMutation({
    mutationFn: () => wechatHubApi.askSql(accountId, { question }),
    onSuccess: (data) => {
      setSqlResult(data)
      setResult(null)
      setError(null)
      setRowsOpen(false)
      setCopiedKey(null)
      setCopyError(null)
    },
    onError: (e) => {
      setSqlResult(null)
      setResult(null)
      setError(toFriendlyOr(e, t('sqlFailed')))
      setRowsOpen(false)
      setCopiedKey(null)
      setCopyError(null)
    },
  })

  const submit = () => {
    if (question.trim().length === 0) return
    if (useSql) sqlMutation.mutate()
    else askMutation.mutate()
  }
  const pending = askMutation.isPending || sqlMutation.isPending
  const sqlRows: Record<string, unknown>[] =
    sqlResult && Array.isArray(sqlResult.rows) ? sqlResult.rows : []
  const rowsAvailable = sqlResult !== null && Array.isArray(sqlResult.rows)
  const sqlColumns = sqlRows.length > 0 ? Object.keys(sqlRows[0] ?? {}) : []
  const cellText = (value: unknown) => (value === null || value === undefined ? '' : String(value))

  const resultColumns: Column<Record<string, unknown>>[] = sqlColumns.map((column) => ({
    key: column,
    title: <span className="break-all">{column}</span>,
    render: (row) => (
      <span className="block max-w-[240px] break-all align-top">{cellText(row[column])}</span>
    ),
  }))

  const runCopy = async (text: string, key: string) => {
    const ok = await copyTextToClipboard(text)
    if (ok) {
      setCopyError(null)
      setCopiedKey(key)
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey(null)
        copyTimerRef.current = null
      }, 2000)
    } else {
      setCopiedKey(null)
      setCopyError({ key, message: t('copyDenied') })
    }
  }

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-body">
            <MessageCircleQuestion className="h-4 w-4 text-primary" />
            {t('title')}
          </CardTitle>
          <CardDescription>
            {t('desc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
              variant="danger"
              title={t('queryFailed')}
              description={error}
            />
          ) : null}
          <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-[2fr_1fr]">
            <div className="space-y-1">
              <Label>{t('question')}</Label>
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t('questionPlaceholder')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && question.trim().length > 0) submit()
                }}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('scope')}</Label>
              <Select value={conversationId} onValueChange={setConversationId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allConversations')}</SelectItem>
                  {conversations.map((conversation) => (
                    <SelectItem key={conversation.id} value={conversation.id}>
                      {conversation.title || conversation.platformChatId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={submit} disabled={pending || question.trim().length === 0}>
              {pending ? (
                <Loading iconOnly size="md" className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Search className="mr-1.5 h-3.5 w-3.5" />
              )}
              {t('ask')}
            </Button>
            <Tooltip content={t('sqlTip')}>
              <Button
                variant={useSql ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUseSql((value) => !value)}
              >
                {useSql ? t('sqlOn') : t('sqlOff')}
              </Button>
            </Tooltip>
            {EXAMPLE_KEYS.map((exampleKey) => (
              <Button key={exampleKey} variant="ghost" size="sm" onClick={() => setQuestion(t(exampleKey))}>
                {t(exampleKey)}
              </Button>
            ))}
          </div>

          {sqlResult ? (
            <div className="space-y-2">
              <div className="rounded-md bg-muted-soft p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="text-size-caption text-muted-foreground">
                    {sqlResult.rowCount > 0 ? t('rowCount', { count: sqlResult.rowCount }) : t('noResult')}
                  </span>
                </div>
                <p className="text-body whitespace-pre-wrap">{sqlResult.answer}</p>
              </div>
              {sqlResult.note ? (
                <Alert variant="warning" title={t('notSql')} description={sqlResult.note} />
              ) : null}
              {sqlResult.sql ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-size-caption text-muted-foreground">
                      {t('sqlLabel')}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => runCopy(sqlResult.sql ?? '', 'sql')}
                    >
                      {copiedKey === 'sql' ? t('copied') : t('copySql')}
                    </Button>
                  </div>
                  <p className="rounded-md border border-line-divider p-2 text-size-label text-muted-foreground whitespace-pre-wrap break-words">
                    {sqlResult.sql}
                  </p>
                  {copyError?.key === 'sql' ? (
                    <p className="text-size-caption text-muted-foreground">{toUserFriendlyMessage(copyError)}</p>
                  ) : null}
                </div>
              ) : null}
              {sqlRows.length > 0 ? (
                <div className="space-y-1">
                  <Button variant="ghost" size="sm" onClick={() => setRowsOpen((open) => !open)}>
                    {rowsOpen ? t('collapseRows') : t('viewRows')}
                  </Button>
                  {rowsOpen ? (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => runCopy(buildResultCsv(sqlColumns, sqlRows), 'csv')}
                        >
                          {copiedKey === 'csv' ? t('copied') : t('copyCsv')}
                        </Button>
                        {copyError?.key === 'csv' ? (
                          <p className="text-size-caption text-muted-foreground">
                            {toUserFriendlyMessage(copyError)}
                          </p>
                        ) : null}
                      </div>
                      {sqlResult.rowCount >= 50 ? (
                        <p className="text-size-caption text-muted-foreground">
                          {t('limitReached')}
                        </p>
                      ) : null}
                      <DataTable<Record<string, unknown>>
                        columns={resultColumns}
                        data={sqlRows.slice(0, 10)}
                        rowKey={(_, i) => String(i)}
                        emptyState={t('emptyRows')}
                        rowClassName="even:bg-muted-soft"
                      />
                      {sqlRows.length > 10 ? (
                        <p className="text-size-caption text-muted-foreground">
                          {t('firstTen')}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : rowsAvailable && sqlRows.length === 0 && sqlResult.sql ? (
                <p className="text-size-label text-muted-foreground">{t('noRows')}</p>
              ) : null}
            </div>
          ) : null}

          {result ? (
            <div className="space-y-3">
              <div className="rounded-md bg-muted-soft p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="text-size-caption text-muted-foreground">
                    {result.generatedBy === 'llm' ? t('llmSummary') : t('localSearch')}
                  </span>
                  {result.plan.keywords.length > 0 ? (
                    <span className="text-size-caption text-muted-foreground">
                      {t('keywords', { words: result.plan.keywords.join('、') })}
                    </span>
                  ) : null}
                  {result.plan.senderName ? (
                    <span className="text-size-caption text-muted-foreground">
                      {t('sender', { name: result.plan.senderName })}
                    </span>
                  ) : null}
                </div>
                <p className="text-body whitespace-pre-wrap">{result.answer}</p>
              </div>

              {result.citations.length > 0 ? (
                <div className="space-y-1">
                  <p className="text-size-caption text-muted-foreground">
                    {t('cited', { count: result.citations.length })}
                  </p>
                  <ul className="max-h-[280px] space-y-1 overflow-auto rounded-md p-2">
                    {result.citations.slice(0, 20).map((citation) => (
                      <li
                        key={citation.messageId}
                        className="text-size-label text-muted-foreground"
                      >
                        <span className="text-foreground">{citation.senderName ?? t('other')}</span>
                        {' · '}
                        {formatWechatMonthDayTime(citation.sentAt)}
                        {'：'}
                        {citation.snippet}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠