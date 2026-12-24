// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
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
  const t = useTranslations('admin.wechatPage')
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
        {t('loading')}
      </div>
    )
  }

  return (
    <PageShell adminSurface className="space-y-sm">
      <AdminPageHeader
        icon={MessagesSquare}
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <Button type="button" size="sm" variant="outline" onClick={() => setReportingOpen(true)}>
            <BellRing className="mr-1.5 h-4 w-4" aria-hidden />
            {t('reportingSettings')}
          </Button>
        }
      />

      {accountsQuery.isError ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(accountsQuery.error, t('unknownError'))}
          onRetry={() => void accountsQuery.refetch()}
          retryLabel={t('retry')}
          dense
        />
      ) : null}

      {readOnlyOcr ? (
        <Alert
          variant="info"
          title={t('ocrTitle')}
          description={t('ocrDesc')}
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
            aria-label={t('tabsAria')}
            className="flex-wrap gap-0.5 overflow-x-visible [&>button]:px-2.5"
          >
            <TabsTrigger value="conversations">
              <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('tabConversations')}</span>
            </TabsTrigger>
            <TabsTrigger value="contacts">
              <Contact className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('tabContacts')}</span>
            </TabsTrigger>
            {readOnlyOcr ? (
              <TabsTrigger value="groupOps">
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{t('tabArchive')}</span>
              </TabsTrigger>
            ) : (
              <>
                <TabsTrigger value="send">
                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t('tabSend')}</span>
                </TabsTrigger>
                <TabsTrigger value="groupOps">
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t('tabGroupOps')}</span>
                </TabsTrigger>
                <TabsTrigger value="knowledge">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t('tabKnowledge')}</span>
                </TabsTrigger>
                <TabsTrigger value="autoReply">
                  <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t('tabAutoReply')}</span>
                </TabsTrigger>
                <TabsTrigger value="digest">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t('tabDigest')}</span>
                </TabsTrigger>
                <TabsTrigger value="jobs">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{t('tabJobs')}</span>
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="analysis">
              <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('tabAnalysis')}</span>
            </TabsTrigger>
            <TabsTrigger value="insights">
              <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('tabInsights')}</span>
            </TabsTrigger>
            <TabsTrigger value="audit">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('tabAudit')}</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="conversations" className="mt-sm">
            <ConversationsPanel accountId={selected.id} readOnly={readOnlyOcr} />
          </TabsContent>
          <TabsContent value="contacts" className="mt-sm">
            <ContactsPanel
              accountId={selected.id}
              backend={selected.backend}
              readOnly={readOnlyOcr}
            />
            {selected.backend === 'bridge' ? (
              <FriendsAutomationCard accountId={selected.id} />
            ) : null}
          </TabsContent>
          <TabsContent value="groupOps" className="mt-sm">
            <GroupOpsPanel
              accountId={selected.id}
              backend={selected.backend}
              readOnly={readOnlyOcr}
            />
          </TabsContent>
          {readOnlyOcr ? null : (
            <>
              <TabsContent value="send" className="mt-sm">
                <SendPanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="knowledge" className="mt-sm">
                <KnowledgePanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="autoReply" className="mt-sm">
                <AutoReplyPanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="digest" className="mt-sm">
                <DigestPanel accountId={selected.id} />
              </TabsContent>
              <TabsContent value="jobs" className="mt-sm">
                <JobsPanel accountId={selected.id} />
              </TabsContent>
            </>
          )}
          <TabsContent value="analysis" className="mt-sm">
            <AnalysisPanel accountId={selected.id} />
          </TabsContent>
          <TabsContent value="insights" className="mt-sm">
            <div className="space-y-sm">
              <AskPanel accountId={selected.id} />
              <ReportPanel accountId={selected.id} />
            </div>
          </TabsContent>
          <TabsContent value="audit" className="mt-sm">
            <AuditPanel accountId={selected.id} />
          </TabsContent>
        </Tabs>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
            <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden />
            <p>{t('empty')}</p>
          </CardContent>
        </Card>
      )}

      {capabilitiesQuery.data && capabilitiesQuery.data.length > 0 ? (
        <details className="group rounded-xl bg-card px-3 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-body font-medium [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <Info className="h-4 w-4 text-muted-foreground" aria-hidden />
              {t('capabilities')}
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
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>
              {t('dialogDesc')}
            </DialogDescription>
          </DialogHeader>
          <MasterReportingCard embedded />
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠