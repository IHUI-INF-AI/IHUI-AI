// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ArrowLeft,
  FileText,
  Loader2,
  MessageSquare,
  Play,
  StopCircle,
  Terminal,
} from 'lucide-react'
import { Button, Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'

import {
  getCrewSession,
  listCrewSessionMessages,
  listCrewSessionTasks,
  listCrewRunArtifacts,
  streamCrewRun,
} from '@ihui/api-client'
import { formatTimeOnly } from '@/lib/date-utils'
import { fmtTime, parseSseChunk, sseToLogEntry, statusBadgeClass } from '../helpers'
import type { StreamLogEntry } from '../types'
import { AiAlert } from '@/components/ai/ai-assist'

export default function CrewSessionDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const sessionId = params.id

  const [logs, setLogs] = React.useState<StreamLogEntry[]>([])
  const [streaming, setStreaming] = React.useState(false)
  const abortRef = React.useRef<AbortController | null>(null)
  const logEndRef = React.useRef<HTMLDivElement>(null)

  const sessionQ = useQuery({
    queryKey: ['crew', 'session', sessionId],
    queryFn: () => getCrewSession(sessionId),
    enabled: !!sessionId,
    refetchInterval: streaming ? false : 5_000,
  })

  const tasksQ = useQuery({
    queryKey: ['crew', 'session', sessionId, 'tasks'],
    queryFn: () => listCrewSessionTasks(sessionId),
    enabled: !!sessionId,
    refetchInterval: streaming ? 2_000 : 15_000,
  })

  const messagesQ = useQuery({
    queryKey: ['crew', 'session', sessionId, 'messages'],
    queryFn: () => listCrewSessionMessages(sessionId),
    enabled: !!sessionId,
    refetchInterval: streaming ? 2_000 : 30_000,
  })

  // 产物需要 runId,简化:用 sessionId 兜底(后端可能用 sessionId 作为 runId)
  const artifactsQ = useQuery({
    queryKey: ['crew', 'session', sessionId, 'artifacts'],
    queryFn: () => listCrewRunArtifacts(sessionId),
    enabled: !!sessionId,
    refetchInterval: streaming ? 3_000 : 30_000,
    retry: false,
  })

  React.useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  async function startStream() {
    if (streaming) return
    setStreaming(true)
    setLogs([])
    const ac = new AbortController()
    abortRef.current = ac
    try {
      const body = await streamCrewRun(sessionId)
      if (!body) {
        toast.error('未获得流响应')
        return
      }
      const reader = body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const { events, rest } = parseSseChunk(buffer)
        buffer = rest
        for (const evt of events) {
          const entry = sseToLogEntry(evt)
          if (entry) {
            setLogs((prev) => [...prev, entry])
            if (entry.type === 'complete' || entry.type === 'error') {
              setStreaming(false)
              abortRef.current = null
            }
          }
        }
      }
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setStreaming(false)
      abortRef.current = null
    }
  }

  function stopStream() {
    abortRef.current?.abort()
    setStreaming(false)
    setLogs((prev) => [...prev, { type: 'error', text: '⏹ 用户已停止', ts: Date.now() }])
  }

  React.useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const session = sessionQ.data
  const tasks = tasksQ.data ?? []
  const messages = messagesQ.data ?? []
  const artifacts = artifactsQ.data ?? []

  if (sessionQ.isLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 加载会话...
      </div>
    )
  }
  if (sessionQ.error) {
    return (
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/admin/crew')}>
          <ArrowLeft className="mr-1 h-4 w-4" /> 返回列表
        </Button>
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.crew.[id].error' }}
          variant="danger"
          title="加载失败"
          description={(sessionQ.error as Error).message}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/crew">
              <ArrowLeft className="mr-1 h-4 w-4" /> 返回
            </Link>
          </Button>
          <div>
            <h1 className="text-heading font-bold tracking-tight">
              {session?.title || '未命名会话'}
            </h1>
            <p className="text-label text-muted-foreground">
              ID: {sessionId} · {session?.userId}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded px-2 py-0.5 text-label ${statusBadgeClass(session?.status ?? '')}`}
          >
            {session?.status}
          </span>
          {streaming ? (
            <Button variant="outline" size="sm" onClick={stopStream}>
              <StopCircle className="mr-1 h-4 w-4 text-rose-600" /> 停止
            </Button>
          ) : (
            <Button size="sm" onClick={startStream}>
              <Play className="mr-1 h-4 w-4" /> 流式执行
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-lg border bg-card p-3">
        <p className="text-label font-medium text-muted-foreground">输入</p>
        <p className="mt-1 whitespace-pre-wrap text-body">{session?.inputMessage}</p>
        {session?.outputMessage && (
          <>
            <p className="mt-3 text-label font-medium text-muted-foreground">最终输出</p>
            <p className="mt-1 whitespace-pre-wrap text-body">{session.outputMessage}</p>
          </>
        )}
        <p className="mt-3 text-label text-muted-foreground">
          创建: {fmtTime(session?.createdAt)} · 完成: {fmtTime(session?.completedAt)}
        </p>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList className="flex w-full flex-wrap gap-1">
          <TabsTrigger value="tasks">任务 ({tasks.length})</TabsTrigger>
          <TabsTrigger value="messages">消息 ({messages.length})</TabsTrigger>
          <TabsTrigger value="artifacts">产物 ({artifacts.length})</TabsTrigger>
          <TabsTrigger value="logs">实时日志 ({logs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-3 space-y-3">
          <div className="rounded-lg border bg-card">
            {tasks.length === 0 ? (
              <div className="py-8 text-center text-body text-muted-foreground">暂无任务</div>
            ) : (
              <div className="space-y-2">
                {tasks.map((t) => (
                  <div key={t.id} className="p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-label text-muted-foreground">#{t.taskIndex}</span>
                        <span className="text-body font-medium">{t.agentRole}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-label ${statusBadgeClass(t.status)}`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <span className="text-label text-muted-foreground">
                        {fmtTime(t.startedAt)} → {fmtTime(t.completedAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-body text-muted-foreground">{t.description}</p>
                    {t.outputData && (
                      <pre className="mt-2 overflow-x-auto rounded bg-muted/50 p-2 text-label">
                        {t.outputData}
                      </pre>
                    )}
                    {t.errorMessage && (
                      <p className="mt-1 text-label text-rose-600">错误: {t.errorMessage}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="messages" className="mt-3 space-y-3">
          <div className="rounded-lg border bg-card">
            {messages.length === 0 ? (
              <div className="py-8 text-center text-body text-muted-foreground">暂无消息</div>
            ) : (
              <div className="space-y-2">
                {messages.map((m) => (
                  <div key={m.id} className="flex gap-3 p-3">
                    <MessageSquare className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-label font-medium">{m.fromRole}</span>
                        <span className="text-label text-muted-foreground">→</span>
                        <span className="text-label font-medium">{m.toRole}</span>
                        <span className="ml-auto text-label text-muted-foreground">
                          {fmtTime(m.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-body">{m.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="artifacts" className="mt-3 space-y-3">
          <div className="rounded-lg border bg-card">
            {artifacts.length === 0 ? (
              <div className="py-8 text-center text-body text-muted-foreground">暂无产物</div>
            ) : (
              <div className="space-y-2">
                {artifacts.map((a) => (
                  <div key={a.id} className="p-3">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span className="text-body font-medium">{a.name}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                        {a.type}
                      </span>
                      <span className="ml-auto text-label text-muted-foreground">
                        {fmtTime(a.createdAt)}
                      </span>
                    </div>
                    <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted/50 p-2 text-label">
                      {a.content}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="logs" className="mt-3 space-y-3">
          <div className="rounded-lg border bg-card">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="flex items-center gap-1.5 text-label font-medium">
                <Terminal className="h-4 w-4" /> 实时日志
              </span>
              <span className="text-label text-muted-foreground">
                {streaming ? '运行中...' : '空闲'}
              </span>
            </div>
            <div className="max-h-96 overflow-auto p-3 font-mono text-label">
              {logs.length === 0 ? (
                <p className="text-muted-foreground">点击「流式执行」开始...</p>
              ) : (
                logs.map((l, i) => (
                  <div key={i} className="py-0.5">
                    <span className="text-muted-foreground">[{formatTimeOnly(l.ts)}]</span> {l.text}
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
