// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管工具包面板（2027-01-02 Y1-Q4-01 补）。
 *
 * 把原先只能在总管对话里触发的 tool_pack 四个动作做进 Web 控制台原生页签：
 * 列出工具包、搜索工具、查看入参结构、填 JSON 参数并二次确认后调用。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw, Search, Wrench, X } from 'lucide-react'

import { Button, Input, SearchInput, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  callMasterToolPack,
  prettyToolPackJson,
  toolPackErrorText,
  type ToolPackCallResult,
  type ToolPackListResult,
  type ToolPackSchemaResult,
  type ToolPackSearchResult,
  type ToolPackToolSchema,
} from './master-tool-pack'

function schemaText(schema: ToolPackToolSchema | undefined): string {
  if (!schema) return ''
  return prettyToolPackJson({
    name: schema.name,
    description: schema.description,
    input_schema: schema.input_schema ?? {},
  })
}

type PendingToolPackCall = {
  tool: string
  args: Record<string, unknown>
}

export function MasterToolPackPanel({
  onClose,
  className,
}: {
  onClose?: () => void
  className?: string
}) {
  const t = useTranslations('masterToolPack')
  const [packs, setPacks] = React.useState<Array<{ name: string; count: number; tools: string[] }>>(
    [],
  )
  const [totalCount, setTotalCount] = React.useState<number | null>(null)
  const [listLoading, setListLoading] = React.useState(true)
  const [listError, setListError] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [searching, setSearching] = React.useState(false)
  const [searchError, setSearchError] = React.useState('')
  const [searchResult, setSearchResult] = React.useState<ToolPackSearchResult | null>(null)
  const [schemaLoading, setSchemaLoading] = React.useState(false)
  const [schemaError, setSchemaError] = React.useState('')
  const [schemaResult, setSchemaResult] = React.useState<ToolPackSchemaResult | null>(null)
  const [callTool, setCallTool] = React.useState('')
  const [callArgs, setCallArgs] = React.useState('{}')
  const [callConfirming, setCallConfirming] = React.useState(false)
  const [pendingCall, setPendingCall] = React.useState<PendingToolPackCall | null>(null)
  const [callRunning, setCallRunning] = React.useState(false)
  const [callError, setCallError] = React.useState('')
  const [callResult, setCallResult] = React.useState<ToolPackCallResult | null>(null)
  const listSeq = React.useRef(0)
  const searchSeq = React.useRef(0)
  const schemaSeq = React.useRef(0)
  const callSeq = React.useRef(0)

  const loadList = React.useCallback(async () => {
    const seq = ++listSeq.current
    setListLoading(true)
    setListError('')
    try {
      const result = await callMasterToolPack<ToolPackListResult>({ action: 'list' })
      if (seq !== listSeq.current) return
      const entries = Object.entries(result.packs ?? {}).map(([name, info]) => ({
        name,
        count: Number(info?.count ?? 0),
        tools: Array.isArray(info?.tools) ? info.tools : [],
      }))
      setPacks(entries)
      setTotalCount(typeof result.all?.count === 'number' ? result.all.count : null)
    } catch (cause) {
      if (seq !== listSeq.current) return
      setListError(toolPackErrorText(cause, t('loadFailed')))
    } finally {
      if (seq === listSeq.current) setListLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    void loadList()
  }, [loadList])

  const runSearch = async () => {
    const text = query.trim()
    if (!text || searching) return
    const seq = ++searchSeq.current
    setSearching(true)
    setSearchError('')
    setSearchResult(null)
    try {
      const result = await callMasterToolPack<ToolPackSearchResult>({
        action: 'search',
        query: text,
      })
      if (seq !== searchSeq.current) return
      setSearchResult(result)
    } catch (cause) {
      if (seq !== searchSeq.current) return
      setSearchError(toolPackErrorText(cause, t('searchFailed')))
    } finally {
      if (seq === searchSeq.current) setSearching(false)
    }
  }

  const loadSchema = async (input: { pack?: string; tool?: string }) => {
    const seq = ++schemaSeq.current
    setSchemaLoading(true)
    setSchemaError('')
    setSchemaResult(null)
    try {
      const result = await callMasterToolPack<ToolPackSchemaResult>({ action: 'schema', ...input })
      if (seq !== schemaSeq.current) return
      setSchemaResult(result)
    } catch (cause) {
      if (seq !== schemaSeq.current) return
      setSchemaError(toolPackErrorText(cause, t('schemaFailed')))
    } finally {
      if (seq === schemaSeq.current) setSchemaLoading(false)
    }
  }

  const prepareCall = () => {
    const tool = callTool.trim()
    if (!tool) {
      setCallError(t('callNoTool'))
      return
    }
    let parsed: unknown
    try {
      parsed = callArgs.trim() ? JSON.parse(callArgs) : {}
    } catch {
      setCallError(t('callInvalidJson'))
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setCallError(t('callInvalidJson'))
      return
    }
    setCallError('')
    setPendingCall({ tool, args: parsed as Record<string, unknown> })
    setCallConfirming(true)
  }

  const cancelCall = () => {
    if (callRunning) return
    setCallConfirming(false)
    setPendingCall(null)
  }

  const executeCall = async () => {
    if (!pendingCall || callRunning) return
    const seq = ++callSeq.current
    const { tool, args } = pendingCall
    setCallRunning(true)
    setCallError('')
    setCallResult(null)
    try {
      const result = await callMasterToolPack<ToolPackCallResult>({
        action: 'call',
        tool,
        arguments: args,
      })
      if (seq !== callSeq.current) return
      setCallResult(result)
      setPendingCall(null)
      setCallConfirming(false)
    } catch (cause) {
      if (seq !== callSeq.current) return
      setCallError(toolPackErrorText(cause, t('callFailed')))
    } finally {
      if (seq === callSeq.current) setCallRunning(false)
    }
  }

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <Wrench className="h-4 w-4 text-master-ink-muted" aria-hidden />
          {t('title')}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="xs"
            padX="1.5"
            type="button"
            onClick={() => void loadList()}
            className="gap-1 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <RefreshCw className={cn('h-3 w-3', listLoading && 'animate-spin')} aria-hidden />
            {t('refresh')}
          </Button>
          {onClose ? (
            <Button
              variant="icon-muted"
              size="icon-xs"
              type="button"
              onClick={onClose}
              aria-label={t('closeAria')}
              className="text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4">
        <p className="text-size-label text-master-ink-muted">{t('subtitle')}</p>

        <section
          className="rounded-lg border border-line-divider bg-master-surface p-3"
          data-testid="master-tool-pack-list"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-size-label font-medium text-master-ink">
              {t('packsTitle')}
              {totalCount !== null ? (
                <span className="ml-1.5 font-normal text-master-ink-subtle">
                  {t('totalCount', { count: totalCount })}
                </span>
              ) : null}
            </h3>
          </div>
          {listLoading && packs.length === 0 ? (
            <p className="text-size-label text-master-ink-subtle">{t('loading')}</p>
          ) : listError ? (
            <p className="text-size-label text-master-red" role="alert">
              {listError}
            </p>
          ) : packs.length === 0 ? (
            <p className="text-size-label text-master-ink-subtle">{t('packsEmpty')}</p>
          ) : (
            <ul className="space-y-1.5">
              {packs.map((pack) => (
                <li
                  key={pack.name}
                  className="flex items-center gap-2 rounded-md bg-master-soft px-2 py-1.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-size-label font-medium text-master-ink">
                      {pack.name}
                    </div>
                    <div className="truncate text-size-caption text-master-ink-subtle">
                      {t('packCount', { count: pack.count })}
                      {pack.tools.length > 0 ? ` · ${pack.tools.slice(0, 6).join(', ')}` : ''}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="xs"
                    type="button"
                    disabled={schemaLoading}
                    onClick={() => void loadSchema({ pack: pack.name })}
                  >
                    {t('viewSchema')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="rounded-lg border border-line-divider bg-master-surface p-3"
          data-testid="master-tool-pack-search"
        >
          <h3 className="mb-2 text-size-label font-medium text-master-ink">{t('searchTitle')}</h3>
          <div className="flex items-center gap-1.5">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onSubmit={() => void runSearch()}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              data-testid="master-tool-pack-search-input"
              wrapperClassName="min-w-0 flex-1"
            />
            <Button
              variant="outline"
              size="default"
              type="button"
              disabled={searching || !query.trim()}
              onClick={() => void runSearch()}
              className="shrink-0 gap-1"
              data-testid="master-tool-pack-search-submit"
            >
              <Search className="h-3.5 w-3.5" aria-hidden />
              {searching ? t('searching') : t('searchAction')}
            </Button>
          </div>
          {searchError ? (
            <p className="mt-2 text-size-label text-master-red" role="alert">
              {searchError}
            </p>
          ) : null}
          {searchResult ? (
            <div className="mt-2 space-y-1.5">
              <p className="text-size-caption text-master-ink-subtle">
                {t('searchResults', {
                  count: searchResult.total ?? searchResult.tools?.length ?? 0,
                })}
                {searchResult.truncated ? ` · ${t('searchTruncated')}` : ''}
              </p>
              {(searchResult.tools ?? []).length === 0 ? (
                <p className="text-size-label text-master-ink-subtle">{t('searchEmpty')}</p>
              ) : (
                <ul className="space-y-1">
                  {(searchResult.tools ?? []).map((tool) => (
                    <li key={tool.tool}>
                      <Button
                        variant="ghost"
                        size="auto"
                        padX="2"
                        padY="1.5"
                        type="button"
                        disabled={callConfirming || callRunning}
                        onClick={() => {
                          setCallTool(tool.tool)
                          void loadSchema({ tool: tool.tool })
                        }}
                        className="flex w-full flex-col items-start gap-0.5 whitespace-normal rounded-md text-left font-normal"
                      >
                        <span className="text-size-label font-medium text-master-ink">
                          {tool.tool}
                        </span>
                        {tool.description ? (
                          <span className="line-clamp-2 text-size-caption text-master-ink-subtle">
                            {tool.description}
                          </span>
                        ) : null}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </section>

        <section
          className="rounded-lg border border-line-divider bg-master-surface p-3"
          data-testid="master-tool-pack-schema"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-size-label font-medium text-master-ink">{t('schemaTitle')}</h3>
            {schemaResult ? (
              <Button variant="ghost" size="xs" type="button" onClick={() => setSchemaResult(null)}>
                {t('schemaClose')}
              </Button>
            ) : null}
          </div>
          {schemaLoading ? (
            <p className="text-size-label text-master-ink-subtle">{t('loading')}</p>
          ) : schemaError ? (
            <p className="text-size-label text-master-red" role="alert">
              {schemaError}
            </p>
          ) : !schemaResult ? (
            <p className="text-size-label text-master-ink-subtle">{t('schemaEmpty')}</p>
          ) : schemaResult.tool ? (
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md bg-master-soft p-2 text-size-caption text-master-ink">
              {schemaText(schemaResult.tool)}
            </pre>
          ) : (
            <ul className="space-y-1">
              {(schemaResult.tools ?? []).map((tool, index) => (
                <li key={tool.name ?? index} className="rounded-md bg-master-soft p-2">
                  <Button
                    variant="link"
                    size="auto"
                    type="button"
                    disabled={callConfirming || callRunning}
                    className="mb-1 p-0 text-left text-size-label font-medium text-master-ink"
                    onClick={() => {
                      if (tool.name) {
                        setCallTool(tool.name)
                        void loadSchema({ tool: tool.name })
                      }
                    }}
                  >
                    {tool.name}
                  </Button>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all text-size-caption text-master-ink-muted">
                    {schemaText(tool)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="rounded-lg border border-line-divider bg-master-surface p-3"
          data-testid="master-tool-pack-call"
        >
          <h3 className="text-size-label font-medium text-master-ink">{t('callTitle')}</h3>
          <p className="mb-2 mt-1 text-size-caption text-master-ink-subtle">{t('callDesc')}</p>
          <div className="space-y-2">
            <Input
              value={callTool}
              onChange={(event) => setCallTool(event.target.value)}
              disabled={callConfirming || callRunning}
              placeholder={t('callToolPlaceholder')}
              aria-label={t('callToolPlaceholder')}
              data-testid="master-tool-pack-call-tool"
            />
            <Textarea
              value={callArgs}
              onChange={(event) => setCallArgs(event.target.value)}
              disabled={callConfirming || callRunning}
              placeholder={t('callArgsPlaceholder')}
              aria-label={t('callArgsPlaceholder')}
              rows={4}
              data-testid="master-tool-pack-call-args"
              className="font-mono"
            />
            {callError ? (
              <p className="text-size-label text-master-red" role="alert">
                {callError}
              </p>
            ) : null}
            {callConfirming ? (
              <div
                className="rounded-md border border-master-gold/40 bg-master-gold-soft p-2"
                data-testid="master-tool-pack-call-confirm"
              >
                <p className="text-size-label text-master-ink">
                  {t('callConfirmDesc', { tool: pendingCall?.tool ?? '' })}
                </p>
                <div className="mt-2 flex items-center gap-1.5">
                  <Button
                    size="xs"
                    type="button"
                    disabled={callRunning}
                    onClick={() => void executeCall()}
                    data-testid="master-tool-pack-call-confirm-yes"
                  >
                    {callRunning ? t('callRunning') : t('callConfirm')}
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    type="button"
                    disabled={callRunning}
                    onClick={cancelCall}
                  >
                    {t('callCancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="outline"
                size="xs"
                type="button"
                disabled={callRunning}
                onClick={prepareCall}
                data-testid="master-tool-pack-call-submit"
              >
                {t('callAction')}
              </Button>
            )}
          </div>
          {callResult ? (
            <div className="mt-3">
              <div className="mb-1 text-size-caption font-medium text-master-ink-muted">
                {t('resultTitle')}
              </div>
              <pre
                className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-md bg-master-soft p-2 text-size-caption text-master-ink"
                data-testid="master-tool-pack-call-result"
              >
                {prettyToolPackJson(callResult)}
              </pre>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
