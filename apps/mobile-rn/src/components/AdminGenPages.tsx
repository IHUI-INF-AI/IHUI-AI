// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 生成式页面（gen-ui AI / 预览 / spec 运行页）与工具代码生成器（tool/gen）的原生实现。 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { fetchApi, getToolGenMeta, postToolGen } from '@ihui/api-client'
import { EmptyState } from '@ihui/rn-app'
import { rnType, rnSpacing } from '@ihui/design-tokens'
import {
  ActionButton,
  ActionRow,
  CardBox,
  FieldLine,
  InputInline,
  LabeledInput,
  LoadingLine,
  Notice,
  PageTitle,
  SegChips,
  asList,
  str,
  useAdminUi,
  type AdminPageProps,
} from './admin-extra-ui'

type Row = Record<string, unknown>

const SPEC_PREFIX = 'admin_page_spec.'
const SPEC_DRAFT_SUFFIX = '_draft'
const SPEC_HISTORY_PREFIX = 'admin_page_spec_history.'
const SPEC_META_PREFIX = 'admin_page_spec_meta.'

interface ConfigRow {
  id: string
  key: string
  value: string
  description?: string
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchApi<T>(path, init)
  if (!res.success) throw new Error(res.error || '请求失败')
  return res.data as T
}

function normalizeConfigs(data: unknown): ConfigRow[] {
  return asList(data)
    .filter((r) => typeof r.key === 'string' && typeof r.value === 'string')
    .map((r) => ({
      id: String(r.id ?? ''),
      key: String(r.key),
      value: String(r.value),
      description: typeof r.description === 'string' ? r.description : undefined,
    }))
}

async function listConfigs(): Promise<ConfigRow[]> {
  return normalizeConfigs(await apiJson<unknown>('/api/admin/configs'))
}

async function saveConfig(
  rows: ConfigRow[],
  key: string,
  value: string,
  description: string,
): Promise<void> {
  const existing = rows.find((r) => r.key === key)
  const body = JSON.stringify({
    key,
    value,
    type: 'json',
    category: 'general',
    isPublic: false,
    description,
  })
  if (existing) {
    await apiJson(`/api/admin/configs/${encodeURIComponent(existing.id)}`, {
      method: 'PATCH',
      body,
    })
  } else {
    await apiJson('/api/admin/configs', { method: 'POST', body })
  }
}

async function removeConfig(id: string): Promise<void> {
  await apiJson(`/api/admin/configs/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

function specIdOfKey(key: string): { id: string; draft: boolean } | null {
  if (!key.startsWith(SPEC_PREFIX)) return null
  const rest = key.slice(SPEC_PREFIX.length)
  if (!rest) return null
  return rest.endsWith(SPEC_DRAFT_SUFFIX)
    ? { id: rest.slice(0, -SPEC_DRAFT_SUFFIX.length), draft: true }
    : { id: rest, draft: false }
}

function titleOfSpecText(text: string, fallback: string): string {
  try {
    const spec = JSON.parse(text) as Row
    const title = spec.title as { fallback?: unknown; key?: unknown } | undefined
    if (title && typeof title === 'object' && typeof title.fallback === 'string')
      return title.fallback
    if (typeof title === 'string') return title
    return fallback
  } catch {
    return fallback
  }
}

function parseSpecText(raw: string): Row {
  let text = raw.trim()
  if (text.startsWith('```')) {
    text = text
      .replace(/^```[a-zA-Z]*\s*\n?/, '')
      .replace(/```$/, '')
      .trim()
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start < 0 || end <= start) throw new Error('生成结果不是合法 JSON')
    try {
      parsed = JSON.parse(text.slice(start, end + 1))
    } catch {
      throw new Error('生成结果不是合法 JSON')
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('spec 必须是 JSON 对象')
  const spec = parsed as Row
  if (!spec.id || typeof spec.id !== 'string') throw new Error('spec 缺少 id')
  if (!spec.list || typeof spec.list !== 'object') throw new Error('spec 缺少 list 能力配置')
  if (!Array.isArray(spec.columns) || spec.columns.length === 0)
    throw new Error('spec 缺少 columns 列定义')
  if (!spec.form || typeof spec.form !== 'object') throw new Error('spec 缺少 form 表单配置')
  return spec
}

/** 解析 spec 能力 ID 到真实请求路径（与 Web capabilities.ts 白名单同源口径） */
function capabilityPath(
  capability: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  id?: string,
): string {
  if (capability === 'admin.configs.list') return '/api/admin/configs'
  if (capability === 'admin.configs.create') return '/api/admin/configs'
  if (capability === 'admin.configs.update')
    return `/api/admin/configs/${encodeURIComponent(id ?? '')}`
  if (capability === 'admin.configs.delete')
    return `/api/admin/configs/${encodeURIComponent(id ?? '')}`
  const m = /^gen\.([a-z][a-z0-9_]{0,62})\.(list|create|update|delete)$/.exec(capability)
  if (!m) throw new Error(`不支持的能力：${capability}`)
  const table = m[1]
  const op = m[2]
  if (op === 'list') return `/api/gen-data/${table}`
  if (op === 'create') return `/api/gen-data/${table}`
  if (op === 'update') return `/api/gen-data/${table}/${encodeURIComponent(id ?? '')}`
  if (op === 'delete') return `/api/gen-data/${table}/${encodeURIComponent(id ?? '')}`
  void method
  throw new Error(`不支持的能力动作：${capability}`)
}

function labelText(label: unknown, fallback = ''): string {
  if (typeof label === 'string') return label
  if (label && typeof label === 'object') {
    const o = label as { fallback?: unknown; key?: unknown }
    if (typeof o.fallback === 'string') return o.fallback
    if (typeof o.key === 'string') return o.key
  }
  return fallback
}

/* ==================== 生成式页面通用运行器 ==================== */

interface SpecShape {
  id: string
  title?: unknown
  primaryKey?: string
  list?: { capability?: string; params?: Record<string, string>; itemsPath?: string }
  columns?: Array<{ key?: string; label?: unknown; format?: string }>
  form?: { fields?: Array<Record<string, unknown>> }
  actions?: Array<{ id?: string; label?: unknown; capability?: string; confirm?: unknown }>
  pagination?: { mode?: string; pageSize?: number }
}

function rowsAtPath(data: unknown, itemsPath?: string): Row[] {
  if (itemsPath) {
    const parts = itemsPath.split('.').filter(Boolean)
    let cur: unknown = data
    for (const p of parts) cur = cur && typeof cur === 'object' ? (cur as Row)[p] : undefined
    return asList(cur)
  }
  const box = data as { list?: unknown; items?: unknown; data?: unknown } | null
  const nested = box?.list ?? box?.items ?? box?.data
  if (Array.isArray(nested)) return nested as Row[]
  return asList(data)
}

export function GenSpecRunner({
  colorScheme,
  specId,
}: {
  colorScheme: 'light' | 'dark'
  specId: string
}) {
  const { tk, card } = useAdminUi(colorScheme)
  const [spec, setSpec] = useState<SpecShape | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const loadSpec = useCallback(async () => {
    if (!specId) return
    setLoading(true)
    setError('')
    try {
      const rowsAll = await listConfigs()
      const pub = rowsAll.find((r) => r.key === `${SPEC_PREFIX}${specId}`)
      const dr = rowsAll.find((r) => r.key === `${SPEC_PREFIX}${specId}${SPEC_DRAFT_SUFFIX}`)
      const source = pub ?? dr
      if (!source) throw new Error(`没有找到 spec：${specId}`)
      const parsed = parseSpecText(source.value) as unknown as SpecShape
      setSpec(parsed)
    } catch (e) {
      setSpec(null)
      setError(e instanceof Error ? e.message : '加载 spec 失败')
    } finally {
      setLoading(false)
    }
  }, [specId])

  const loadRows = useCallback(async (current: SpecShape, params?: Record<string, string>) => {
    const capability = current.list?.capability ?? ''
    if (!capability) return
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams()
      for (const [k, v] of Object.entries(params ?? current.list?.params ?? {})) qs.set(k, v)
      if (current.pagination?.mode === 'client' && current.pagination.pageSize) {
        qs.set('page', '1')
        qs.set('pageSize', String(current.pagination.pageSize))
      }
      const base = capabilityPath(capability, 'GET')
      const url = qs.toString() ? `${base}${base.includes('?') ? '&' : '?'}${qs.toString()}` : base
      const data = await apiJson<unknown>(url)
      setRows(rowsAtPath(data, current.list?.itemsPath))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载数据失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSpec()
  }, [loadSpec])

  useEffect(() => {
    if (spec) void loadRows(spec)
  }, [spec, loadRows])

  const fields = useMemo(() => (spec?.form?.fields ?? []) as Array<Record<string, unknown>>, [spec])
  const columns = spec?.columns ?? []
  const pk = spec?.primaryKey ?? 'id'
  const actions = spec?.actions ?? []
  const canCreate = actions.some((a) => a.id === 'create') || fields.length > 0
  const canUpdate = actions.some((a) => a.id === 'update')
  const canDelete = actions.some((a) => a.id === 'delete')

  const actionCap = (id: string): string | null =>
    actions.find((a) => a.id === id)?.capability ?? null

  const startEdit = (row: Row) => {
    const next: Record<string, string> = {}
    for (const f of fields) {
      const key = String(f.key ?? '')
      const v = row[key]
      next[key] =
        v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    }
    setDraft(next)
    setEditingId(String(row[pk] ?? ''))
    setOkText('')
  }

  const resetForm = () => {
    const next: Record<string, string> = {}
    for (const f of fields) {
      const def = f.defaultValue
      next[String(f.key ?? '')] = def === null || def === undefined ? '' : String(def)
    }
    setDraft(next)
    setEditingId(null)
  }

  const buildPayload = (): Row => {
    const payload: Row = {}
    for (const f of fields) {
      const key = String(f.key ?? '')
      const kind = String(f.kind ?? 'text')
      const raw = (draft[key] ?? '').trim()
      if (raw === '') continue
      if (kind === 'number') {
        const n = Number(raw)
        if (!Number.isFinite(n)) throw new Error(`字段 ${key} 需要填写数字`)
        payload[key] = n
      } else if (kind === 'boolean') {
        payload[key] = raw === 'true' || raw === '1'
      } else if (kind === 'json') {
        try {
          payload[key] = JSON.parse(raw) as unknown
        } catch {
          throw new Error(`字段 ${key} 不是合法 JSON`)
        }
      } else {
        payload[key] = raw
      }
    }
    return payload
  }

  const createRecord = async () => {
    if (!spec) return
    setBusy('create')
    setError('')
    setOkText('')
    try {
      const cap = actionCap('create') ?? (spec.list?.capability ?? '').replace(/\.list$/, '.create')
      const payload = buildPayload()
      await apiJson(capabilityPath(cap, 'POST'), { method: 'POST', body: JSON.stringify(payload) })
      setOkText('已新建')
      resetForm()
      await loadRows(spec)
    } catch (e) {
      setError(e instanceof Error ? e.message : '新建失败')
    } finally {
      setBusy('')
    }
  }

  const updateRecord = async () => {
    if (!spec || !editingId) return
    setBusy('update')
    setError('')
    setOkText('')
    try {
      const cap = actionCap('update') ?? (spec.list?.capability ?? '').replace(/\.list$/, '.update')
      const payload = buildPayload()
      await apiJson(capabilityPath(cap, 'PATCH', editingId), {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      setOkText('已更新')
      resetForm()
      await loadRows(spec)
    } catch (e) {
      setError(e instanceof Error ? e.message : '更新失败')
    } finally {
      setBusy('')
    }
  }

  const deleteRecord = async (id: string) => {
    if (!spec) return
    setBusy(`del-${id}`)
    setError('')
    setOkText('')
    try {
      const cap = actionCap('delete') ?? (spec.list?.capability ?? '').replace(/\.list$/, '.delete')
      await apiJson(capabilityPath(cap, 'DELETE', id), { method: 'DELETE' })
      setOkText('已删除')
      await loadRows(spec)
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title={spec ? labelText(spec.title, spec.id) : `生成式页面 ${specId}`}
          subtitle={`规格 ID：${specId}`}
        />
        {loading ? <LoadingLine tk={tk} /> : null}
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <ActionRow>
          <ActionButton
            label="刷新数据"
            variant="outline"
            onPress={() => {
              if (spec) void loadRows(spec)
              else void loadSpec()
            }}
          />
        </ActionRow>
      </CardBox>
      {spec && columns.length > 0 ? (
        <CardBox tk={tk} card={card}>
          <PageTitle tk={tk} title="数据列表" subtitle={`共 ${rows.length} 条`} />
          {rows.length === 0 ? (
            <EmptyState
              colorScheme={colorScheme}
              dense
              askAiLabel={false}
              title="暂无数据"
              desc="可刷新或在上方表单新建"
            />
          ) : (
            rows.map((row, i) => {
              const id = String(row[pk] ?? i)
              return (
                <View key={id} style={{ gap: rnSpacing.xs }}>
                  {columns.map((col) => {
                    const key = String(col.key ?? '')
                    return (
                      <FieldLine
                        key={key}
                        tk={tk}
                        label={labelText(col.label, key)}
                        value={str(row[key])}
                      />
                    )
                  })}
                  {canUpdate || canDelete ? (
                    <ActionRow>
                      {canUpdate ? (
                        <ActionButton
                          label="编辑"
                          variant="outline"
                          onPress={() => startEdit(row)}
                        />
                      ) : null}
                      {canDelete ? (
                        <ActionButton
                          label="删除"
                          variant="destructive"
                          loading={busy === `del-${id}`}
                          onPress={() => void deleteRecord(id)}
                        />
                      ) : null}
                    </ActionRow>
                  ) : null}
                </View>
              )
            })
          )}
        </CardBox>
      ) : null}
      {spec && (canCreate || editingId) ? (
        <CardBox tk={tk} card={card}>
          <PageTitle
            tk={tk}
            title={editingId ? '编辑记录' : '新建记录'}
            subtitle="按 spec 表单字段生成"
          />
          {fields.map((f) => {
            const key = String(f.key ?? '')
            const kind = String(f.kind ?? 'text')
            return (
              <LabeledInput
                key={key}
                tk={tk}
                label={`${labelText(f.label, key)}${f.required ? ' *' : ''}${kind === 'boolean' ? '（true/false）' : ''}`}
                value={draft[key] ?? ''}
                onChangeText={(v) => setDraft((prev) => ({ ...prev, [key]: v }))}
                placeholder={kind === 'json' ? 'JSON' : labelText(f.label, key)}
                multiline={kind === 'textarea' || kind === 'json'}
              />
            )
          })}
          <ActionRow>
            {editingId ? (
              <ActionButton
                label="保存修改"
                loading={busy === 'update'}
                onPress={() => void updateRecord()}
              />
            ) : (
              <ActionButton
                label="新建"
                loading={busy === 'create'}
                onPress={() => void createRecord()}
              />
            )}
            {editingId ? (
              <ActionButton label="取消编辑" variant="outline" onPress={resetForm} />
            ) : null}
          </ActionRow>
        </CardBox>
      ) : null}
      {!spec && !loading && specId ? (
        <CardBox tk={tk} card={card}>
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="无法渲染此页面"
            desc="请检查 spec 是否存在或格式是否合法"
          />
        </CardBox>
      ) : null}
    </>
  )
}

/* ==================== gen-ui / preview ==================== */

export function AdminGenUiPreview({ colorScheme, params, query }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [specs, setSpecs] = useState<{ id: string; title: string }[]>([])
  const [specId, setSpecId] = useState(params.specId ?? query.spec ?? query.id ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const rows = await listConfigs()
      const seen = new Map<string, string>()
      for (const row of rows) {
        const info = specIdOfKey(row.key)
        if (!info || info.draft) continue
        if (!seen.has(info.id)) seen.set(info.id, titleOfSpecText(row.value, info.id))
      }
      const list = [...seen.entries()]
        .map(([id, title]) => ({ id, title }))
        .sort((a, b) => a.id.localeCompare(b.id))
      setSpecs(list)
      setSpecId((prev) => prev || list[0]?.id || '')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载 spec 列表失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title="生成式页面预览"
          subtitle="选择已发布的 spec 并按能力真实渲染数据与增删改"
        />
        {loading ? <LoadingLine tk={tk} /> : null}
        <Notice tk={tk} text={error} />
        {specs.length > 0 ? (
          <SegChips
            tk={tk}
            value={specId}
            options={specs.map((s) => ({ value: s.id, label: s.title }))}
            onChange={setSpecId}
          />
        ) : (
          <LabeledInput
            tk={tk}
            label="spec ID"
            value={specId}
            onChangeText={setSpecId}
            placeholder="输入 spec ID"
          />
        )}
        <ActionRow>
          <ActionButton label="刷新列表" variant="outline" onPress={() => void load()} />
        </ActionRow>
      </CardBox>
      {specId ? <GenSpecRunner colorScheme={colorScheme} specId={specId} /> : null}
    </>
  )
}

/* ==================== gen/[specId] ==================== */

export function AdminGenSpecPage({ colorScheme, params, query }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [specId, setSpecId] = useState(
    params.specId ?? query.specId ?? query.spec ?? query.id ?? '',
  )
  const [committed, setCommitted] = useState(specId)

  return (
    <>
      {!committed ? (
        <CardBox tk={tk} card={card}>
          <PageTitle tk={tk} title="生成式页面" subtitle="输入 spec ID 打开对应页面" />
          <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
            <InputInline
              tk={tk}
              value={specId}
              onChangeText={setSpecId}
              placeholder="spec ID"
              onSubmitEditing={() => setCommitted(specId.trim())}
            />
            <ActionButton label="打开" onPress={() => setCommitted(specId.trim())} />
          </View>
        </CardBox>
      ) : null}
      {committed ? <GenSpecRunner colorScheme={colorScheme} specId={committed} /> : null}
    </>
  )
}

/* ==================== gen-ui / AI ==================== */

const SPEC_PROMPT_HINT = `请只返回一个合法 JSON 对象（不要 Markdown 代码块、不要解释），符合 CrudSpec v1.0：
{
  "version": "1.0",
  "id": "小写字母数字点下划线短横线的页面id",
  "title": {"key": "admin.gen.title", "fallback": "中文标题"},
  "primaryKey": "id",
  "list": {"capability": "gen.<表名>.list"},
  "columns": [{"key": "字段名", "label": {"key": "admin.gen.col1", "fallback": "列名"}, "format": "text"}],
  "filters": [],
  "form": {
    "fields": [{"key": "字段名", "label": {"key": "admin.gen.f1", "fallback": "字段名"}, "kind": "text", "required": false}],
    "createTitle": {"key": "admin.gen.create", "fallback": "新建"},
    "editTitle": {"key": "admin.gen.edit", "fallback": "编辑"},
    "submit": {"key": "admin.gen.submit", "fallback": "保存"}
  },
  "actions": [
    {"id": "create", "label": {"key": "admin.gen.create", "fallback": "新建"}, "capability": "gen.<表名>.create"},
    {"id": "update", "label": {"key": "admin.gen.edit", "fallback": "编辑"}, "capability": "gen.<表名>.update"},
    {"id": "delete", "label": {"key": "admin.gen.delete", "fallback": "删除"}, "capability": "gen.<表名>.delete", "confirm": {"key": "admin.gen.deleteConfirm", "fallback": "确认删除？"}}
  ],
  "texts": {
    "loading": {"key": "admin.gen.loading", "fallback": "加载中"},
    "empty": {"key": "admin.gen.empty", "fallback": "暂无数据"},
    "error": {"key": "admin.gen.error", "fallback": "加载失败"}
  },
  "pagination": {"mode": "client", "pageSize": 20}
}`

export function AdminGenUiAi({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [rows, setRows] = useState<ConfigRow[]>([])
  const [specId, setSpecId] = useState('')
  const [specText, setSpecText] = useState('')
  const [prompt, setPrompt] = useState('')
  const [generatedModel, setGeneratedModel] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRows(await listConfigs())
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载配置失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const specs = useMemo(() => {
    const map = new Map<string, ConfigRow[]>()
    for (const row of rows) {
      const info = specIdOfKey(row.key)
      if (!info) continue
      const arr = map.get(info.id) ?? []
      arr.push(row)
      map.set(info.id, arr)
    }
    return [...map.entries()].map(([id, list]) => ({ id, list }))
  }, [rows])

  const loadSpec = async (id: string, draftPreferred = false) => {
    setSpecId(id)
    setOkText('')
    setError('')
    const current = await listConfigs().catch(() => rows)
    setRows(current)
    const pub = current.find((r) => r.key === `${SPEC_PREFIX}${id}`)
    const dr = current.find((r) => r.key === `${SPEC_PREFIX}${id}${SPEC_DRAFT_SUFFIX}`)
    const source = draftPreferred ? (dr ?? pub) : (pub ?? dr)
    setSpecText(source?.value ?? '')
  }

  const generate = async () => {
    if (!prompt.trim()) return setError('请先描述你要生成的页面')
    setBusy('ai')
    setError('')
    setOkText('')
    try {
      const data = await apiJson<{ text?: string; model?: string }>('/api/gen-ui/generate-spec', {
        method: 'POST',
        body: JSON.stringify({ prompt: `${prompt.trim()}\n\n${SPEC_PROMPT_HINT}` }),
      })
      if (!data.text) throw new Error('模型没有返回 spec 内容')
      const parsed = parseSpecText(data.text)
      const id = String(parsed.id)
      setSpecId(id)
      setSpecText(JSON.stringify(parsed, null, 2))
      setGeneratedModel(data.model ?? '')
      setOkText(`已生成 spec：${id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI 生成失败')
    } finally {
      setBusy('')
    }
  }

  const persist = async (draft: boolean) => {
    const id = specId.trim()
    if (!id) return setError('请填写 spec ID')
    let normalized: string
    try {
      normalized = JSON.stringify(parseSpecText(specText), null, 2)
      setSpecText(normalized)
    } catch (e) {
      return setError(e instanceof Error ? e.message : 'spec 格式不合法')
    }
    setBusy(draft ? 'draft' : 'publish')
    setError('')
    setOkText('')
    try {
      const latest = await listConfigs()
      const key = draft ? `${SPEC_PREFIX}${id}${SPEC_DRAFT_SUFFIX}` : `${SPEC_PREFIX}${id}`
      await saveConfig(latest, key, normalized, `gen-ui page spec: ${id}${draft ? ' (draft)' : ''}`)
      setRows(await listConfigs())
      setOkText(draft ? '草稿已保存' : '已发布为线上版本')
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  const removeSpec = async () => {
    const id = specId.trim()
    if (!id) return
    setBusy('remove')
    setError('')
    setOkText('')
    try {
      const latest = await listConfigs()
      const targets = latest.filter(
        (r) =>
          r.key === `${SPEC_PREFIX}${id}` || r.key === `${SPEC_PREFIX}${id}${SPEC_DRAFT_SUFFIX}`,
      )
      for (const t of targets) await removeConfig(t.id)
      setRows(await listConfigs())
      setSpecText('')
      setOkText('该 spec 的线上与草稿版本已删除')
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  const metaCount = rows.filter(
    (r) => r.key.startsWith(SPEC_META_PREFIX) || r.key.startsWith(SPEC_HISTORY_PREFIX),
  ).length

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title="AI 生成页面 spec"
          subtitle="描述需求生成 CrudSpec，可编辑 JSON、保存草稿并发布"
        />
        <LabeledInput
          tk={tk}
          label="页面需求描述"
          value={prompt}
          onChangeText={setPrompt}
          placeholder="例如：给我一个商品列表页，包含名称、价格、库存，支持增删改"
          multiline
        />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <Notice tk={tk} tone="muted" text={generatedModel ? `模型：${generatedModel}` : ''} />
        <ActionRow>
          <ActionButton
            label="AI 生成 spec"
            loading={busy === 'ai'}
            onPress={() => void generate()}
          />
          <ActionButton label="刷新配置" variant="outline" onPress={() => void load()} />
        </ActionRow>
        {loading ? <LoadingLine tk={tk} /> : null}
        {specs.length > 0 ? (
          <>
            <PageTitle
              tk={tk}
              title="已有 spec"
              subtitle={`共 ${specs.length} 个，另有 ${metaCount} 条历史/元数据配置`}
            />
            <SegChips
              tk={tk}
              value={specId}
              options={specs.map((s) => ({ value: s.id, label: s.id }))}
              onChange={(v) => void loadSpec(v)}
            />
          </>
        ) : null}
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title="spec JSON"
          subtitle="保存前会校验基础结构；发布后可在预览页直接运行"
        />
        <LabeledInput
          tk={tk}
          label="spec ID"
          value={specId}
          onChangeText={setSpecId}
          placeholder="如 product-list"
        />
        <LabeledInput
          tk={tk}
          label="spec 内容（JSON）"
          value={specText}
          onChangeText={setSpecText}
          placeholder="点「AI 生成 spec」自动填充，或直接粘贴合法 CrudSpec JSON"
          multiline
        />
        <ActionRow>
          <ActionButton
            label="保存草稿"
            variant="outline"
            loading={busy === 'draft'}
            onPress={() => void persist(true)}
          />
          <ActionButton
            label="发布"
            loading={busy === 'publish'}
            onPress={() => void persist(false)}
          />
          <ActionButton
            label="删除此 spec"
            variant="destructive"
            loading={busy === 'remove'}
            disabled={!specId.trim()}
            onPress={() => void removeSpec()}
          />
        </ActionRow>
      </CardBox>
    </>
  )
}

/* ==================== tool / gen ==================== */

interface GenTypeMetaLite {
  type: string
  label?: string
  description?: string
  fieldTypes?: string[]
  defaultFields?: Array<Record<string, unknown>>
}

export function AdminToolGen({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [types, setTypes] = useState<GenTypeMetaLite[]>([])
  const [type, setType] = useState('')
  const [name, setName] = useState('')
  const [fieldsText, setFieldsText] = useState('[]')
  const [withSearch, setWithSearch] = useState(true)
  const [withPagination, setWithPagination] = useState(true)
  const [withActions, setWithActions] = useState(true)
  const [result, setResult] = useState<{
    moduleName?: string
    files?: Array<{ path?: string; content?: string }>
    combined?: string
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const loadMeta = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getToolGenMeta()
      if (!res.success) throw new Error(res.error || '加载元信息失败')
      const data = res.data as unknown as { types?: GenTypeMetaLite[] } | undefined
      const list = data?.types ?? []
      setTypes(list)
      if (list.length > 0) {
        setType((prev) => prev || String(list[0]?.type ?? ''))
        setFieldsText(JSON.stringify(list[0]?.defaultFields ?? [], null, 2))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载元信息失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  const pickType = (value: string) => {
    setType(value)
    const meta = types.find((t) => String(t.type) === value)
    setFieldsText(JSON.stringify(meta?.defaultFields ?? [], null, 2))
  }

  const generate = async () => {
    if (!type) return setError('请选择生成类型')
    if (!name.trim()) return setError('请填写模块名称')
    let fields: unknown
    try {
      fields = JSON.parse(fieldsText) as unknown
    } catch {
      return setError('字段定义不是合法 JSON')
    }
    if (!Array.isArray(fields)) return setError('字段定义必须是数组')
    setBusy('gen')
    setError('')
    setResult(null)
    try {
      const res = await postToolGen({
        type: type as Parameters<typeof postToolGen>[0]['type'],
        name: name.trim(),
        fields: fields as Parameters<typeof postToolGen>[0]['fields'],
        options: { withSearch, withPagination, withActions },
      })
      if (!res.success) throw new Error(res.error || '生成失败')
      setResult((res.data ?? null) as typeof result)
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title="工具代码生成器"
          subtitle="选择模板、编辑字段 JSON，一键生成后台代码"
        />
        {loading ? <LoadingLine tk={tk} /> : null}
        <SegChips
          tk={tk}
          value={type}
          options={types.map((t) => ({ value: String(t.type), label: t.label ?? String(t.type) }))}
          onChange={pickType}
        />
        <Notice
          tk={tk}
          tone="muted"
          text={types.find((t) => String(t.type) === type)?.description ?? ''}
        />
        <LabeledInput
          tk={tk}
          label="模块名称"
          value={name}
          onChangeText={setName}
          placeholder="如 product"
        />
        <LabeledInput
          tk={tk}
          label="字段定义 JSON（[{name,type,label,required}]）"
          value={fieldsText}
          onChangeText={setFieldsText}
          multiline
        />
        <ActionRow>
          <ActionButton
            label={`搜索 ${withSearch ? '✓' : '✗'}`}
            variant="outline"
            onPress={() => setWithSearch((v) => !v)}
          />
          <ActionButton
            label={`分页 ${withPagination ? '✓' : '✗'}`}
            variant="outline"
            onPress={() => setWithPagination((v) => !v)}
          />
          <ActionButton
            label={`操作列 ${withActions ? '✓' : '✗'}`}
            variant="outline"
            onPress={() => setWithActions((v) => !v)}
          />
        </ActionRow>
        <Notice tk={tk} text={error} />
        <ActionRow>
          <ActionButton label="生成代码" loading={busy === 'gen'} onPress={() => void generate()} />
        </ActionRow>
      </CardBox>
      {result ? (
        <CardBox tk={tk} card={card}>
          <PageTitle
            tk={tk}
            title={`生成结果：${result.moduleName ?? ''}`}
            subtitle={`共 ${result.files?.length ?? 0} 个文件`}
          />
          {(result.files ?? []).map((f, i) => (
            <FieldLine
              key={String(f.path ?? i)}
              tk={tk}
              label={str(f.path)}
              value="已包含在下方合并预览中"
            />
          ))}
          <Text
            style={{
              color: tk.text.primary,
              fontSize: rnType.caption.size,
              lineHeight: rnType.caption.lineHeight,
            }}
          >
            {result.combined ?? ''}
          </Text>
        </CardBox>
      ) : null}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
