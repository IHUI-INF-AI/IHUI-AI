// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common'

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

import type { McpServer } from './mcp-manager'
import { McpToolCallResult } from './mcp-tool-call-result'
import { McpViewFailure } from './mcp-view-failure'
import { type McpToolParameter, McpToolParameterForm } from './mcp-tool-parameter-form'

interface McpTool {
  name: string
  description?: string
  inputSchema?: {
    type: 'object'
    properties?: Record<
      string,
      {
        type?: 'string' | 'number' | 'boolean' | 'object'
        description?: string
        enum?: string[]
        default?: unknown
      }
    >
    required?: string[]
  }
}

interface CallToolInput {
  serverId: string
  toolName: string
  arguments: Record<string, unknown>
}

interface CallResult {
  result: unknown
  duration?: number
}

function schemaToFormParams(tool: McpTool): McpToolParameter[] {
  const props = tool.inputSchema?.properties
  if (!props) return []
  const required = new Set(tool.inputSchema?.required ?? [])
  return Object.entries(props).map(([name, prop]) => ({
    name,
    type: (prop.type ?? 'string') as McpToolParameter['type'],
    description: prop.description,
    required: required.has(name),
    default: prop.default,
    enum: prop.enum,
  }))
}

interface McpQuickCallProps {
  serverId?: string
}

export function McpQuickCall({ serverId: fixedServerId }: McpQuickCallProps) {
  const t = useTranslations('mcp')
  const [selectedServer, setSelectedServer] = React.useState(fixedServerId ?? '')
  const [selectedTool, setSelectedTool] = React.useState('')

  const serverId = fixedServerId ?? selectedServer

  const {
    data: servers,
    isLoading: serversLoading,
    isError: serversError,
    error: serversQueryError,
    refetch: refetchServers,
  } = useQuery({
    queryKey: ['mcp', 'servers'],
    queryFn: async () => {
      const res = await fetchApi<McpServer[]>('/api/ai/mcp/servers')
      return unwrapApiResult(res)
    },
    enabled: !fixedServerId,
  })

  const {
    data: tools,
    isLoading: toolsLoading,
    isError: toolsError,
    error: toolsQueryError,
    refetch: refetchTools,
  } = useQuery({
    queryKey: ['mcp', 'servers', serverId, 'tools'],
    queryFn: async () => {
      const res = await fetchApi<McpTool[]>(`/api/ai/mcp/servers/${serverId}/tools`)
      return unwrapApiResult(res)
    },
    enabled: !!serverId,
  })

  const callMutation = useMutation({
    mutationFn: async (input: CallToolInput) => {
      const res = await fetchApi<CallResult>('/api/ai/mcp/tools/call', {
        method: 'POST',
        body: JSON.stringify({
          serverId: input.serverId,
          name: input.toolName,
          arguments: input.arguments,
        }),
      })
      return unwrapApiResult(res)
    },
    onError: (err: Error) => toast.error(toUserFriendlyMessage(err)),
  })

  const currentTool = tools?.find((tool) => tool.name === selectedTool)
  const formParams = React.useMemo(
    () => (currentTool ? schemaToFormParams(currentTool) : []),
    [currentTool],
  )

  const handleServerChange = (id: string) => {
    setSelectedServer(id)
    setSelectedTool('')
  }

  const handleSubmit = (values: Record<string, unknown>) => {
    if (!serverId || !selectedTool) return
    callMutation.mutate({
      serverId,
      toolName: selectedTool,
      arguments: values,
    })
  }

  return (
    <div className="space-y-4">
      <h2 className="section-title">{t('quickCallTitle')}</h2>

      {!fixedServerId && serversError && (
        <div className="rounded-lg bg-card p-4 text-center">
          <p className="text-body text-destructive">
            {serversQueryError instanceof Error && toUserFriendlyMessage(serversQueryError)
              ? serversQueryError.message
              : t('loadFailed')}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void refetchServers()}
          >
            {t('retry')}
          </Button>
        </div>
      )}

      {!fixedServerId && !serversLoading && !serversError && (servers ?? []).length === 0 && (
        <p className="rounded-lg border border-dashed border-line-container p-8 text-center text-body text-muted-foreground">
          {t('noServers')}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
        {!fixedServerId && (
          <div className="space-y-1.5">
            <Label htmlFor="mcp-quick-server">{t('selectServer')}</Label>
            <Select value={selectedServer} onValueChange={handleServerChange}>
              <SelectTrigger id="mcp-quick-server" aria-label={t('selectServer')}>
                <SelectValue placeholder={t('selectServer')} />
              </SelectTrigger>
              <SelectContent>
                {(servers ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="mcp-quick-tool">{t('selectTool')}</Label>
          <Select value={selectedTool} onValueChange={setSelectedTool} disabled={!serverId}>
            <SelectTrigger id="mcp-quick-tool" aria-label={t('selectTool')}>
              <SelectValue placeholder={t('selectTool')} />
            </SelectTrigger>
            <SelectContent>
              {(tools ?? []).map((tool) => (
                <SelectItem key={tool.name} value={tool.name}>
                  {tool.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {currentTool?.description && (
        <p className="text-body text-muted-foreground">{currentTool.description}</p>
      )}

      {serverId && toolsLoading && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {serverId && toolsError && (
        <div className="rounded-lg bg-card p-4 text-center">
          <p className="text-body text-destructive">
            {toolsQueryError instanceof Error && toUserFriendlyMessage(toolsQueryError)
              ? toolsQueryError.message
              : t('loadFailed')}
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetchTools()}>
            {t('retry')}
          </Button>
        </div>
      )}

      {serverId && !toolsLoading && !toolsError && (tools ?? []).length === 0 && (
        <p className="rounded-lg border border-dashed border-line-container p-8 text-center text-body text-muted-foreground">
          {t('noTools')}
        </p>
      )}

      {currentTool && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-body">{t('parameters')}</CardTitle>
          </CardHeader>
          <CardContent>
            <McpToolParameterForm
              schema={formParams}
              onSubmit={handleSubmit}
              submitting={callMutation.isPending}
            />
          </CardContent>
        </Card>
      )}

      {callMutation.isPending && (
        <div className="flex items-center justify-center gap-2 py-4 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('executing')}
        </div>
      )}

      {callMutation.isSuccess && callMutation.data && (
        <McpToolCallResult
          toolName={selectedTool}
          result={callMutation.data.result}
          duration={callMutation.data.duration}
          status="success"
        />
      )}
      {callMutation.isError && (
        // D92:工具调用失败改走 15 类分类学面板(原先只把 error.message 塞进结果卡,
        // 一律显示成笼统"错误")。恢复动作 = 用同一份入参重新发起调用。
        <McpViewFailure
          error={callMutation.error}
          context={selectedTool}
          reloading={callMutation.isPending}
          onReload={() => {
            const input = callMutation.variables
            if (input) callMutation.mutate(input)
          }}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠