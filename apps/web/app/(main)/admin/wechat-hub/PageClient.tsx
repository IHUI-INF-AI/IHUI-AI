// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  Clock,
  Contact,
  Loader2,
  MessageSquare,
  MessagesSquare,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Card, CardContent, Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatAccountView } from '@ihui/types'
import AccountsPanel from './AccountsPanel'
import AnalysisPanel from './AnalysisPanel'
import AuditPanel from './AuditPanel'
import AutoReplyPanel from './AutoReplyPanel'
import BridgeStatusCard from './BridgeStatusCard'
import CapabilitiesStrip from './CapabilitiesStrip'
import ContactsPanel from './ContactsPanel'
import ConversationsPanel from './ConversationsPanel'
import DigestPanel from './DigestPanel'
import FriendsAutomationCard from './FriendsAutomationCard'
import GroupOpsPanel from './GroupOpsPanel'
import KnowledgePanel from './KnowledgePanel'
import MasterReportingCard from './MasterReportingCard'
import SendPanel from './SendPanel'
import ReportPanel from './ReportPanel'
import AskPanel from './AskPanel'
import JobsPanel from './JobsPanel'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'
import { PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

type TabKey =
  | 'conversations'
  | 'contacts'
  | 'send'
  | 'autoReply'
  | 'digest'
  | 'jobs'
  | 'analysis'
  | 'insights'
  | 'audit'
  | 'groupOps'
  | 'knowledge'

export default function PageClient() {
  const qc = useQueryClient()
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [tab, setTab] = React.useState<TabKey>('conversations')

  const accountsQuery = useQuery({
    queryKey: ['wechat-hub', 'accounts'],
    queryFn: wechatHubApi.accounts,
    refetchInterval: 15_000,
  })
  const capabilitiesQuery = useQuery({
    queryKey: ['wechat-hub', 'capabilities'],
    queryFn: wechatHubApi.capabilities,
    staleTime: 10 * 60 * 1000,
  })

  const accounts = React.useMemo(() => accountsQuery.data ?? [], [accountsQuery.data])
  React.useEffect(() => {
    if (accounts.length === 0) {
      setSelectedId(null)
      return
    }
    const exists = accounts.some((item) => item.id === selectedId)
    if (!exists) setSelectedId(accounts[0]?.id ?? null)
  }, [accounts, selectedId])

  const selected: WechatAccountView | undefined = accounts.find((item) => item.id === selectedId)
  const readOnlyOcr =
    selected?.metadata.driver === 'ocr' || selected?.metadata.driver === 'ocr-readonly'
  React.useEffect(() => {
    if (!readOnlyOcr) return
    if (
      tab !== 'conversations' &&
      tab !== 'contacts' &&
      tab !== 'groupOps' &&
      tab !== 'analysis' &&
      tab !== 'insights' &&
      tab !== 'audit'
    ) {
      setTab('conversations')
    }
  }, [readOnlyOcr, tab])

  if (accountsQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        加载微信账号…
      </div>
    )
  }

  return (
    <PageShell adminSurface className="space-y-4 px-1">
      <AdminPageHeading
        icon={MessagesSquare}
        titleClassName="flex items-center gap-2"
        title={<span>微信智联</span>}
        subtitle="扫码登录 → 实时收消息 → 联系人/群管理 → 自动回复与定时日报 → 知识库 RAG → 群发与朋友圈 →
          AI 分析，全链路可审计。"
      />

      {accountsQuery.isError ? (
        <ErrorState
          message="加载微信账号失败"
          hint={errorMessageOr(accountsQuery.error, '未知错误')}
          onRetry={() => void accountsQuery.refetch()}
          retryLabel="重试"
          dense
        />
      ) : null}

      <CapabilitiesStrip capabilities={capabilitiesQuery.data ?? []} />

      <MasterReportingCard />

      {readOnlyOcr ? (
        <Alert
          variant="info"
          title="截图 OCR 只读接入"
          description="只能读取微信当前打开的会话，且 OCR 可能有错字，按原文入库；发送、群管理动作、自动回复、定时日报与群发不可用。朋友圈只读归档与本地媒体，发布不可用。"
        />
      ) : null}

      <AccountsPanel
        accounts={accounts}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id)
          setTab('conversations')
        }}
        onChanged={() => {
          void qc.invalidateQueries({ queryKey: ['wechat-hub'] })
        }}
      />

      {selected && selected.backend === 'bridge' ? (
        <BridgeStatusCard accountId={selected.id} />
      ) : null}

      {selected ? (
        <Tabs value={tab} onValueChange={(value) => setTab(value as TabKey)}>
          <TabsList className="h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="conversations" className="gap-1">
              <MessageSquare className="h-3 w-3" />
              <span>会话与消息</span>
            </TabsTrigger>
            <TabsTrigger value="contacts" className="gap-1">
              <Contact className="h-3 w-3" />
              <span>联系人与群成员</span>
            </TabsTrigger>
            {readOnlyOcr ? (
              <TabsTrigger value="groupOps" className="gap-1">
                <Users className="h-3 w-3" />
                <span>朋友圈归档</span>
              </TabsTrigger>
            ) : (
              <>
                <TabsTrigger value="send" className="gap-1">
                  <Send className="h-3 w-3" />
                  <span>主动发送</span>
                </TabsTrigger>
                <TabsTrigger value="groupOps" className="gap-1">
                  <Users className="h-3 w-3" />
                  <span>群与朋友圈</span>
                </TabsTrigger>
                <TabsTrigger value="knowledge" className="gap-1">
                  <BookOpen className="h-3 w-3" />
                  <span>知识库与群发</span>
                </TabsTrigger>
                <TabsTrigger value="autoReply" className="gap-1">
                  <Bot className="h-3 w-3" />
                  <span>自动回复</span>
                </TabsTrigger>
                <TabsTrigger value="digest" className="gap-1">
                  <Clock className="h-3 w-3" />
                  <span>定时日报</span>
                </TabsTrigger>
                <TabsTrigger value="jobs" className="gap-1">
                  <CalendarClock className="h-3 w-3" />
                  <span>定时群发与报告</span>
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="analysis" className="gap-1">
              <Brain className="h-3 w-3" />
              <span>AI 分析</span>
            </TabsTrigger>
            <TabsTrigger value="insights" className="gap-1">
              <BarChart3 className="h-3 w-3" />
              <span>报告与问数</span>
            </TabsTrigger>
            <TabsTrigger value="audit" className="gap-1">
              <ShieldCheck className="h-3 w-3" />
              <span>动作审计</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="conversations" className="mt-3">
            <ConversationsPanel accountId={selected.id} readOnly={readOnlyOcr} />
          </TabsContent>
          <TabsContent value="contacts" className="mt-3">
            <ContactsPanel
              accountId={selected.id}
              backend={selected.backend}
              readOnly={readOnlyOcr}
            />
            {selected.backend === 'bridge' ? (
              <FriendsAutomationCard accountId={selected.id} />
            ) : null}
          </TabsContent>
          <TabsContent value="groupOps" className="mt-3">
            <GroupOpsPanel
              accountId={selected.id}
              backend={selected.backend}
              readOnly={readOnlyOcr}
            />
          </TabsContent>
          {readOnlyOcr ? null : (
            <>
              <TabsContent value="send" className="mt-3">
                <SendPanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="knowledge" className="mt-3">
                <KnowledgePanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="autoReply" className="mt-3">
                <AutoReplyPanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="digest" className="mt-3">
                <DigestPanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="jobs" className="mt-3">
                <JobsPanel accountId={selected.id} />
              </TabsContent>
            </>
          )}
          <TabsContent value="analysis" className="mt-3">
            <AnalysisPanel accountId={selected.id} />
          </TabsContent>
          <TabsContent value="insights" className="mt-3">
            <div className="space-y-3">
              <AskPanel accountId={selected.id} />
              <ReportPanel accountId={selected.id} />
            </div>
          </TabsContent>
          <TabsContent value="audit" className="mt-3">
            <AuditPanel accountId={selected.id} />
          </TabsContent>
        </Tabs>
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-body text-muted-foreground">
            先新增一个微信账号并连接，然后这里会出现会话、发送、AI 分析与审计面板。
          </CardContent>
        </Card>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
