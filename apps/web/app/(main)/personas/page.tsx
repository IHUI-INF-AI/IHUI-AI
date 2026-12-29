// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { UserCircle, FileJson } from 'lucide-react'
import { Loading, Button, Card, CardContent, CardHeader } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { fetchAiServiceJson } from '@/lib/api'
import { isAdmin } from '@/lib/auth-utils'
import { useAuthStore } from '@/stores/auth'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'

const AI_SERVICE_URL = process.env.NEXT_PUBLIC_AI_SERVICE_URL ?? 'http://localhost:8803'

interface Persona {
  name: string
  description: string
}

interface PersonaListResponse {
  personas: Persona[]
  count: number
}

/** JSON Schema 中单个字段的声明(可能缺省,全部可选) */
interface SchemaProperty {
  type?: string
  description?: string
  items?: { type?: string }
  enum?: string[]
}

/** JSON Schema 子集(input_schema / output_schema) */
interface JsonSchema {
  type?: string
  description?: string
  properties?: Record<string, SchemaProperty>
  required?: string[]
  additionalProperties?: boolean | JsonSchema
}

interface PersonaDetail {
  name: string
  description: string
  input_schema: JsonSchema
  output_schema: JsonSchema
}

/**
 * 直连 ai-service(2026-09-09 0-5 迁移:统一走 fetchAiServiceJson)。
 * AI_SERVICE_URL 为绝对 URL,normalizeUrl 直通;Bearer / X-Requested-With CSRF /
 * 设备指纹 / 30s 超时由共享层注入,错误 message 兼容后端 detail 字段。
 */
async function fetchAiJson<T>(path: string): Promise<T> {
  const res = await fetchAiServiceJson<T>(`${AI_SERVICE_URL}${path}`)
  if (!res.success) throw new Error(res.error ?? '请求失败')
  return res.data as T
}

/** 字段类型展示:array 时展示 items 子类型 */
function describeType(prop: SchemaProperty): string {
  if (prop.type === 'array') {
    return prop.items?.type ? `array<${prop.items.type}>` : 'array'
  }
  return prop.type ?? 'unknown'
}

/** 契约字段树:列出字段名 + 类型 + 描述;无 properties 时直接 JSON 展示 */
function SchemaView({ schema }: { schema: JsonSchema }) {
  const t = useTranslations('eduAi.personas')
  const properties = schema.properties

  if (!properties || Object.keys(properties).length === 0) {
    return (
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted/50 p-3 font-mono text-label leading-relaxed text-muted-foreground">
        {JSON.stringify(schema, null, 2)}
      </pre>
    )
  }

  const requiredFields = schema.required ?? []

  return (
    <div className="space-y-2">
      {schema.description && (
        <p className="text-label leading-relaxed text-muted-foreground">{schema.description}</p>
      )}
      <ul className="space-y-1.5">
        {Object.entries(properties).map(([fieldName, prop]) => (
          <li key={fieldName} className="rounded-lg bg-card p-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <code className="font-mono text-label font-semibold text-primary">{fieldName}</code>
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-size-badge uppercase text-muted-foreground">
                {describeType(prop)}
              </span>
              {requiredFields.includes(fieldName) ? (
                <span className="text-size-badge font-medium text-destructive">
                  {t('required')}
                </span>
              ) : (
                <span className="text-size-badge text-muted-foreground">{t('optional')}</span>
              )}
            </div>
            {prop.description && (
              <p className="mt-1 text-label leading-relaxed text-muted-foreground">
                {prop.description}
              </p>
            )}
            {prop.enum && prop.enum.length > 0 && (
              <p className="mt-1 font-mono text-size-badge text-muted-foreground">
                {prop.enum.map((v) => JSON.stringify(v)).join(' | ')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * 内部角色契约页仅管理员/开发者调试可看(2026-12-23 产品口径收口)。
 *
 * 普通用户不渲染本页、不发 /api/personas 请求;直链访问等登录态落定后转 /forbidden。
 * 管理员资料仍在 /auth/me 回填的空窗期保持等待,避免冷启动时把管理员误踢走。
 */
export default function PersonasPage() {
  const router = useRouter()
  const { ready, allow } = useAuthGate()
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isAdminUser = isAdmin(user)

  React.useEffect(() => {
    if (!ready || isAdminUser) return
    if (!isAuthenticated || user) router.replace('/forbidden')
  }, [ready, isAdminUser, isAuthenticated, user, router])

  if (!allow || !isAdminUser) return null
  return <PersonasContent />
}

function PersonasContent() {
  const t = useTranslations('eduAi.personas')
  const tc = useTranslations('common')

  const [personas, setPersonas] = React.useState<Persona[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState('')
  const [reloadKey, setReloadKey] = React.useState(0)

  const [selectedName, setSelectedName] = React.useState<string | null>(null)
  const [detail, setDetail] = React.useState<PersonaDetail | null>(null)
  const [detailLoading, setDetailLoading] = React.useState(false)
  const [detailError, setDetailError] = React.useState<string | null>(null)

  const loadPersonas = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAiJson<PersonaListResponse>('/api/personas')
      setPersonas(data.personas ?? [])
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadPersonas()
  }, [loadPersonas, reloadKey])

  const loadDetail = React.useCallback(async (name: string) => {
    setDetailLoading(true)
    setDetailError(null)
    setDetail(null)
    try {
      const data = await fetchAiJson<PersonaDetail>(`/api/personas/${encodeURIComponent(name)}`)
      setDetail(data)
    } catch (e) {
      setDetailError(toUserFriendlyMessage(e))
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const handleToggle = (name: string) => {
    if (selectedName === name) {
      setSelectedName(null)
      setDetail(null)
      return
    }
    setSelectedName(name)
    void loadDetail(name)
  }

  const query = search.trim().toLowerCase()
  const filtered = query
    ? personas.filter(
        (p) => p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query),
      )
    : personas

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <UserCircle className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <SearchInput
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchPlaceholder')}
      />

      {error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.personas.error' }}
          variant="danger"
          title={t('error')}
          description={error}
          action={
            <Button size="sm" onClick={() => setReloadKey((k) => k + 1)}>
              {tc('refresh')}
            </Button>
          }
        />
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="h-5 w-5" />
          {t('loading')}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-12 text-center text-muted-foreground">
          <UserCircle className="h-8 w-8" />
          <p className="text-body">{query ? t('empty') : t('noPersonas')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {filtered.map((p) => {
            const isSelected = p.name === selectedName
            return (
              <Card
                key={p.name}
                className={cn(
                  'transition-colors',
                  isSelected
                    ? 'border-line-selected ring-1 ring-line-selected'
                    : 'cursor-pointer hover:border-line-container-strong hover:bg-accent/40',
                )}
              >
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => handleToggle(p.name)}
                  aria-expanded={isSelected}
                  className="block w-full rounded-md text-left"
                >
                  <CardContent className="min-[640px]:p-3 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-mono section-title-sm">
                        <UserCircle className="h-4 w-4 shrink-0 text-primary" />
                        {p.name}
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                          isSelected && 'rotate-180',
                        )}
                      />
                    </div>
                    <p className="mt-1.5 line-clamp-2 break-words text-label text-muted-foreground">
                      {p.description || '—'}
                    </p>
                  </CardContent>
                </Button>
              </Card>
            )
          })}
        </div>
      )}

      {selectedName && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <FileJson className="h-5 w-5 text-primary" />
            {selectedName}
            {detail?.description && (
              <span className="text-label font-normal text-muted-foreground">
                {detail.description}
              </span>
            )}
          </h2>

          {detailLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg py-12 text-muted-foreground">
              <Loading iconOnly size="md" className="h-5 w-5" />
              {t('loading')}
            </div>
          ) : detailError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.personas.error' }}
              variant="danger"
              title={t('error')}
              description={detailError}
            />
          ) : detail ? (
            <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2">
              <Card>
                <CardHeader className="p-3 pb-2">
                  <h3 className="text-body font-medium">{t('inputSchema')}</h3>
                </CardHeader>
                <CardContent className="min-[640px]:p-3 p-3 pt-0">
                  <SchemaView schema={detail.input_schema} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="p-3 pb-2">
                  <h3 className="text-body font-medium">{t('outputSchema')}</h3>
                </CardHeader>
                <CardContent className="min-[640px]:p-3 p-3 pt-0">
                  <SchemaView schema={detail.output_schema} />
                </CardContent>
              </Card>
            </div>
          ) : null}
        </section>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
