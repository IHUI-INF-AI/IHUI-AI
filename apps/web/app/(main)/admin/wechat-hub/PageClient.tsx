// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BarChart3,
  BellRing,
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  ChevronDown,
  Clock,
  Contact,
  Info,
  Loader2,
  MessageSquare,
  MessagesSquare,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ihui/ui-react'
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
import { AdminPageHeader, PageShell } from '@/components/common'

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
  const [reportingOpen, setReportingOpen] = React.useState(false)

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
    <PageShell adminSurface className="mx-auto w-full max-w-6xl space-y-4">
      <AdminPageHeader
        icon={MessagesSquare}
        title="微信智联"
        subtitle="接入微信，管理会话、群与自动化，并统一设置总管汇报。"
        actions={
          <Button type="button" size="sm" variant="outline" onClick={() => setReportingOpen(true)}>
            <BellRing className="mr-1.5 h-4 w-4" aria-hidden />
            总管汇报设置
          </Button>
        }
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
          <TabsList
            variant="bar"
            aria-label="微信智联功能"
            className="flex-wrap gap-0.5 overflow-x-visible [&>button]:px-2.5"
          >
            <TabsTrigger value="conversations">
              <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>会话</span>
            </TabsTrigger>
            <TabsTrigger value="contacts">
              <Contact className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>联系人</span>
            </TabsTrigger>
            {readOnlyOcr ? (
              <TabsTrigger value="groupOps">
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>朋友圈归档</span>
              </TabsTrigger>
            ) : (
              <>
                <TabsTrigger value="send">
                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>主动发送</span>
                </TabsTrigger>
                <TabsTrigger value="groupOps">
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>群与朋友圈</span>
                </TabsTrigger>
                <TabsTrigger value="knowledge">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>知识库与群发</span>
                </TabsTrigger>
                <TabsTrigger value="autoReply">
                  <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>自动回复</span>
                </TabsTrigger>
                <TabsTrigger value="digest">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>定时日报</span>
                </TabsTrigger>
                <TabsTrigger value="jobs">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>定时任务</span>
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="analysis">
              <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>AI 分析</span>
            </TabsTrigger>
            <TabsTrigger value="insights">
              <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>报告与问数</span>
            </TabsTrigger>
            <TabsTrigger value="audit">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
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
          <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
            <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden />
            <p>先新增一个微信账号并连接，然后这里会出现会话、发送、AI 分析与审计面板。</p>
          </CardContent>
        </Card>
      )}

      {capabilitiesQuery.data && capabilitiesQuery.data.length > 0 ? (
        <details className="group rounded-xl bg-card px-3 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-body font-medium [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <Info className="h-4 w-4 text-muted-foreground" aria-hidden />
              接入方式与能力对照
            </span>
            <ChevronDown
              className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="mt-3 border-t border-line-divider pt-3">
            <CapabilitiesStrip capabilities={capabilitiesQuery.data} />
          </div>
        </details>
      ) : null}

      <Dialog open={reportingOpen} onOpenChange={setReportingOpen}>
        <DialogContent className="max-h-[88vh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>总管秘书 · 汇报设置</DialogTitle>
            <DialogDescription>
              选择哪些项目动态让总管盯着并推到微信；关掉的只留在站内。也可以在微信里发「/汇报」查看或临时开关。
            </DialogDescription>
          </DialogHeader>
          <MasterReportingCard embedded />
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
