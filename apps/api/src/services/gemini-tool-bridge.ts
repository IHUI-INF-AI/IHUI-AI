// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Gemini 工具调用桥（第四十一轮，纯函数零依赖）。
 *
 * 现状：`/v1beta` 这条线此前**完全不支持** function calling —— 协议层注释第 17 行明写
 * "functionCall/tools(忽略)"。Gemini SDK 客户端一开工具，就得到一段没有 functionCall 的
 * 纯文本，工具链直接断在协议边界上。这是协议维度低于前沿的直接原因，不是分数问题。
 *
 * 三个真难点，各写一段：
 *
 * ① **schema 双向翻译**。Gemini 的 `parameters` 是 OpenAPI 3.0 的受限子集：不吃 `$ref`、
 *    `oneOf`、`allOf`、`additionalProperties`、`const`、`examples`；`type` 不接受数组；
 *    空值走 `nullable` 而不是 `["string","null"]`。而我们上游是 OpenAI 形状的严格 JSON Schema。
 *    两个方向都要能走：服务端方向（Gemini 子集 → JSON Schema）用来把客户端声明递给上游；
 *    客户端方向（JSON Schema → Gemini 子集）用来把我们的工具递给真 Gemini。降级每一步
 *    都留 `note`，不许静默丢字段——丢了什么、为什么丢，事后能查。
 *
 * ② **Gemini 的 functionResponse 没有 id**。它只有 `name` + `response`。而 OpenAI 的
 *    `role:'tool'` 消息必须带 `tool_call_id`，且必须指向某条 `assistant.tool_calls` 里的 id，
 *    否则上游 400。所以转换历史时必须自己**按顺序配对**：维护一张 name → 待配对调用 id 的
 *    队列，同名多次调用按 FIFO 取。配不上就降级成普通 user 文本（不许凭空编 id）。
 *
 * ③ **流式参数是增量片段**。OpenAI 流式 `delta.tool_calls[].function.arguments` 是一段段
 *    字符串；Gemini 的 `functionCall.args` 必须是**完整对象**，没有增量协议。所以要缓冲到
 *    收尾再整段发，且被 `max_tokens` 截断的半截 JSON 必须丢弃、不许发出去（发出去等于让
 *    客户端拿一个永远解析不了的参数）。
 */

/** Gemini functionDeclaration（客户端发给我们的形状） */
export interface GeminiFunctionDeclaration {
  name: string
  description?: string
  /** OpenAPI 3.0 子集 */
  parameters?: unknown
  response?: unknown
}

/** OpenAI 形状的工具声明（递给我们上游的形态） */
export interface OpenAiToolDef {
  type: 'function'
  function: {
    name: string
    description?: string
    parameters: Record<string, unknown>
    strict?: boolean
  }
}

export type SchemaNoteKind =
  | 'ref-resolved'
  | 'ref-unresolved'
  | 'union-picked'
  | 'nullable-flattened'
  | 'nullable-to-union'
  | 'field-dropped'
  | 'const-to-enum'
  | 'depth-truncated'
  | 'type-normalized'
  | 'no-parameters'

export interface SchemaNote {
  /** 出错位置，`/properties/args/items` 这种 JSON Pointer 风格 */
  path: string
  kind: SchemaNoteKind
  detail: string
}

/** Gemini 官方文档列出的可接受字段 */
const GEMINI_ALLOWED_FIELDS = new Set([
  'type',
  'format',
  'title',
  'description',
  'nullable',
  'enum',
  'maxItems',
  'minItems',
  'properties',
  'required',
  'items',
  'minProperties',
  'maxProperties',
  'minimum',
  'maximum',
  'anyOf',
  'propertyOrdering',
  'default',
  'example',
  'pattern',
])

/** Gemini 明确不接受的字段（必须删，或先降级再删） */
const GEMINI_FORBIDDEN_FIELDS = new Set([
  '$ref',
  '$defs',
  'definitions',
  '$schema',
  '$id',
  '$comment',
  'additionalProperties',
  'patternProperties',
  'propertyNames',
  'unevaluatedProperties',
  'oneOf',
  'allOf',
  'not',
  'if',
  'then',
  'else',
  'dependentSchemas',
  'multipleOf',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'examples',
  'readOnly',
  'writeOnly',
  'deprecated',
])

/** Gemini 允许的 string format（其余删掉，保留会被服务端忽略甚至拒绝） */
const GEMINI_ALLOWED_FORMATS = new Set(['enum', 'date-time'])

/** Gemini type 取值（必须小写；大写会被拒） */
const GEMINI_TYPES = new Set(['string', 'number', 'integer', 'boolean', 'array', 'object'])

const MAX_SCHEMA_DEPTH = 24

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** JSON Pointer 风格路径拼接 */
function at(path: string, key: string): string {
  return `${path}/${key}`
}

// =============================================================================
// 方向一：任意 JSON Schema → Gemini 可接受子集（我们作客户端时用）
// =============================================================================

/**
 * 降级。不可保真的地方按固定优先级处理，每一步都记 note：
 *   `$ref` → 内联解析（本地 ref）；`oneOf`/`allOf` → 取第一支 / 浅合并；
 *   `type:[a,b]` → 取第一个非 null + `nullable`；`const` → `enum:[v]`；
 *   其余禁用字段直接删。
 */
export function degradeToGeminiSchema(input: unknown): { schema: Record<string, unknown>; notes: SchemaNote[] } {
  const notes: SchemaNote[] = []
  const root = isPlainObject(input) ? input : {}
  const schema = walk(root, '', notes, root, 0)
  return { schema: isPlainObject(schema) ? schema : {}, notes }
}

/** 内联本地 ref（`#/definitions/x` / `#/$defs/x`）。环由 walk 的深度上限兜住。 */
function inlineRef(ref: string, root: Record<string, unknown>): unknown {
  if (!ref.startsWith('#/')) return null
  const parts = ref.slice(2).split('/')
  let cursor: unknown = root
  for (const part of parts) {
    if (!isPlainObject(cursor)) return null
    const decoded = part.replace(/~1/g, '/').replace(/~0/g, '~')
    cursor = (cursor as Record<string, unknown>)[decoded]
  }
  return cursor
}

function pickUnionBranch(branches: unknown[], notes: SchemaNote[], path: string): unknown {
  // 打分：有 properties 的最高（能保结构），其次有 enum，其次有 type
  let best = branches[0]
  let bestScore = -1
  for (const branch of branches) {
    if (!isPlainObject(branch)) continue
    const b = branch as Record<string, unknown>
    const score =
      (isPlainObject(b['properties']) ? 10 : 0) + (Array.isArray(b['enum']) ? 5 : 0) + (typeof b['type'] === 'string' ? 3 : 0)
    if (score > bestScore) {
      bestScore = score
      best = branch
    }
  }
  notes.push({ path, kind: 'union-picked', detail: `多分支联合只保留信息量最大的一支（${branches.length} → 1）` })
  return best
}

function walk(node: unknown, path: string, notes: SchemaNote[], root: Record<string, unknown>, depth: number): unknown {
  if (!isPlainObject(node)) return node
  if (depth > MAX_SCHEMA_DEPTH) {
    notes.push({ path, kind: 'depth-truncated', detail: `嵌套超过 ${MAX_SCHEMA_DEPTH} 层，截断为宽松 object` })
    return { type: 'object' }
  }

  const source = node as Record<string, unknown>

  // $ref：先内联再走一遍同一套规则
  if (typeof source['$ref'] === 'string') {
    const target = inlineRef(source['$ref'], root)
    if (target === null) {
      notes.push({ path, kind: 'ref-unresolved', detail: `无法内联 ${source['$ref']}，降级为宽松 object` })
      return { type: 'object' }
    }
    const resolved = walk(target, path, notes, root, depth + 1)
    if (isPlainObject(resolved)) {
      // $ref 常带兄弟字段（description 等），合并进去
      const siblings = { ...source }
      delete siblings['$ref']
      notes.push({ path, kind: 'ref-resolved', detail: `${source['$ref'] as string} 已内联` })
      return walk({ ...(resolved as Record<string, unknown>), ...siblings }, path, notes, root, depth + 1)
    }
    return resolved
  }

  // oneOf / allOf：Gemini 不吃，降级
  if (Array.isArray(source['oneOf']) && source['oneOf'].length > 0) {
    const picked = pickUnionBranch(source['oneOf'], notes, path)
    const rest = { ...source }
    delete rest['oneOf']
    delete rest['anyOf']
    return walk({ ...(isPlainObject(picked) ? picked : {}), ...rest }, path, notes, root, depth + 1)
  }
  if (Array.isArray(source['allOf']) && source['allOf'].length > 0) {
    let merged: Record<string, unknown> = {}
    for (const branch of source['allOf']) {
      if (!isPlainObject(branch)) continue
      const next = walk(branch, path, notes, root, depth + 1)
      if (!isPlainObject(next)) continue
      const n = next as Record<string, unknown>
      merged = {
        ...merged,
        ...n,
        properties: {
          ...(isPlainObject(merged['properties']) ? merged['properties'] : {}),
          ...(isPlainObject(n['properties']) ? n['properties'] : {}),
        },
        required: Array.from(
          new Set([...(Array.isArray(merged['required']) ? merged['required'] : []), ...(Array.isArray(n['required']) ? n['required'] : [])]),
        ),
      }
    }
    notes.push({ path, kind: 'union-picked', detail: 'allOf 已浅合并为一支' })
    const rest = { ...source }
    delete rest['allOf']
    const mergedOut = walk({ ...merged, ...rest }, path, notes, root, depth + 1)
    return mergedOut
  }

  const out: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(source)) {
    if (key === 'anyOf') {
      // Gemini 2.x 支持 anyOf，但仅限简单分支；复杂分支降级成第一支
      if (Array.isArray(value) && value.every((v) => isPlainObject(v) && typeof (v as Record<string, unknown>)['type'] === 'string' && !isPlainObject((v as Record<string, unknown>)['properties']))) {
        out['anyOf'] = value.map((v) => walk(v, at(path, 'anyOf'), notes, root, depth + 1))
        continue
      }
      if (Array.isArray(value) && value.length > 0) {
        const picked = pickUnionBranch(value, notes, path)
        const pickedNode = walk(picked, path, notes, root, depth + 1)
        if (isPlainObject(pickedNode)) Object.assign(out, pickedNode)
      }
      continue
    }
    if (key === 'const') {
      out['enum'] = [value]
      notes.push({ path, kind: 'const-to-enum', detail: 'const 改写为单值 enum' })
      continue
    }
    if (key === 'type') {
      if (Array.isArray(value)) {
        const nonNull = value.filter((v) => typeof v === 'string' && v !== 'null')
        const hasNull = value.includes('null')
        const chosen = nonNull[0]
        if (typeof chosen === 'string') {
          out['type'] = chosen
          if (hasNull) out['nullable'] = true
          notes.push({ path, kind: 'nullable-flattened', detail: `联合类型 [${value.join('|')}] 取 ${chosen}${hasNull ? ' + nullable' : ''}` })
        } else {
          notes.push({ path, kind: 'type-normalized', detail: '联合类型里没有可用类型，改为宽松 object' })
          out['type'] = 'object'
        }
        continue
      }
      if (typeof value === 'string') {
        const lower = value.toLowerCase()
        out['type'] = GEMINI_TYPES.has(lower) ? lower : 'string'
        if (!GEMINI_TYPES.has(lower)) {
          notes.push({ path, kind: 'type-normalized', detail: `未知类型 ${value} 归一到 string` })
        }
        continue
      }
      continue
    }
    if (key === 'format') {
      if (typeof value === 'string' && GEMINI_ALLOWED_FORMATS.has(value)) out['format'] = value
      else notes.push({ path, kind: 'field-dropped', detail: `format=${String(value)} 不在 Gemini 白名单` })
      continue
    }
    if (GEMINI_FORBIDDEN_FIELDS.has(key)) {
      notes.push({ path, kind: 'field-dropped', detail: `${key} 是 Gemini 明文不接受的字段` })
      continue
    }
    if (key === 'properties') {
      if (isPlainObject(value)) {
        const props: Record<string, unknown> = {}
        for (const [propName, propSchema] of Object.entries(value)) {
          props[propName] = walk(propSchema, at(at(path, 'properties'), propName), notes, root, depth + 1)
        }
        out['properties'] = props
      }
      continue
    }
    if (key === 'items') {
      out['items'] = walk(value, at(path, 'items'), notes, root, depth + 1)
      continue
    }
    if (key === 'enum') {
      // Gemini 的 enum 遇 string 需要 format:'enum'；这里只清掉 null 值
      if (Array.isArray(value)) out['enum'] = value.filter((v) => v !== null)
      continue
    }
    if (GEMINI_ALLOWED_FIELDS.has(key)) {
      out[key] = value
      continue
    }
    // 白名单外的其它字段：删，留 note
    notes.push({ path, kind: 'field-dropped', detail: `${key} 不在 Gemini 可接受字段表` })
  }

  // enum + type:string 时补 format:'enum'（Gemini 的取值约束写法）
  if (Array.isArray(out['enum']) && out['type'] === 'string' && out['format'] === undefined) {
    out['format'] = 'enum'
  }
  return out
}

// =============================================================================
// 方向二：Gemini functionDeclaration → OpenAI tool（我们作服务端时用）
// =============================================================================

/** Gemini 的 type 可能是大写枚举（STRING/NUMBER/…），这里归一 */
function normalizeGeminiType(type: unknown): string | undefined {
  if (typeof type !== 'string') return undefined
  const lower = type.toLowerCase()
  return GEMINI_TYPES.has(lower) ? lower : undefined
}

/**
 * Gemini `parameters` → 严格 JSON Schema。
 *
 * 与降级方向相反：这里**不许丢信息**，只做形状规整——
 * `type` 大小写、`format:'enum'` 清掉（enum 本身保留）、`nullable` 展开成
 * `type:[t,'null']`（JSON Schema 标准写法，OpenAI 系上游能接受）、
 * `propertyOrdering` 丢弃（Gemini 专有排序提示，对上游无意义）。
 */
export function geminiParamsToJsonSchema(params: unknown): { schema: Record<string, unknown>; notes: SchemaNote[] } {
  const notes: SchemaNote[] = []
  if (!isPlainObject(params)) {
    notes.push({ path: '', kind: 'no-parameters', detail: '声明没有 parameters，上游按无参函数处理' })
    return { schema: { type: 'object', properties: {} }, notes }
  }
  const schema = normalize(params, '', notes, 0)
  return { schema: isPlainObject(schema) ? schema : { type: 'object', properties: {} }, notes }
}

function normalize(node: unknown, path: string, notes: SchemaNote[], depth: number): unknown {
  if (!isPlainObject(node)) return node
  if (depth > MAX_SCHEMA_DEPTH) {
    notes.push({ path, kind: 'depth-truncated', detail: `嵌套超过 ${MAX_SCHEMA_DEPTH} 层，截断为 object` })
    return { type: 'object' }
  }
  const source = node as Record<string, unknown>
  const out: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(source)) {
    if (key === 'type') {
      const t = normalizeGeminiType(value)
      if (t) {
        out['type'] = source['nullable'] === true ? [t, 'null'] : t
        if (source['nullable'] === true) {
          notes.push({ path, kind: 'nullable-to-union', detail: 'nullable 展开为 type:[t, null]' })
        }
      } else {
        notes.push({ path, kind: 'type-normalized', detail: `type=${String(value)} 无法归一，省略` })
      }
      continue
    }
    if (key === 'nullable') continue // 已在 type 里展开
    if (key === 'format' && value === 'enum') continue // Gemini 的 enum 写法标记，上游不需要
    if (key === 'propertyOrdering') {
      notes.push({ path, kind: 'field-dropped', detail: 'propertyOrdering 是 Gemini 专有排序提示' })
      continue
    }
    if (key === 'properties') {
      if (isPlainObject(value)) {
        const props: Record<string, unknown> = {}
        for (const [propName, propSchema] of Object.entries(value)) {
          props[propName] = normalize(propSchema, at(at(path, 'properties'), propName), notes, depth + 1)
        }
        out['properties'] = props
      }
      continue
    }
    if (key === 'items') {
      out['items'] = normalize(value, at(path, 'items'), notes, depth + 1)
      continue
    }
    out[key] = value
  }

  // 有 properties 却漏了 type:object —— 上游严格校验会拒
  if (isPlainObject(out['properties']) && out['type'] === undefined) out['type'] = 'object'
  return out
}

/** Gemini `tools[]`（{functionDeclarations:[...]}）→ OpenAI tools[] */
export function geminiToolsToOpenAi(tools: unknown): { tools: OpenAiToolDef[]; notes: SchemaNote[] } {
  const notes: SchemaNote[] = []
  const out: OpenAiToolDef[] = []
  if (!Array.isArray(tools)) {
    return { tools: out, notes: [{ path: '', kind: 'field-dropped', detail: 'tools 不是数组' }] }
  }
  for (const entry of tools) {
    if (!isPlainObject(entry)) continue
    const decls = (entry as Record<string, unknown>)['functionDeclarations']
    if (!Array.isArray(decls)) {
      // 也接受 google_search 这类非函数工具，但本层不转（由调用方决定怎么处理）
      continue
    }
    for (const decl of decls) {
      if (!isPlainObject(decl)) continue
      const d = decl as unknown as GeminiFunctionDeclaration
      if (typeof d.name !== 'string' || !d.name.trim()) {
        notes.push({ path: '', kind: 'no-parameters', detail: '跳过缺少 name 的声明' })
        continue
      }
      const converted = geminiParamsToJsonSchema(d.parameters)
      notes.push(...converted.notes.map((n) => ({ ...n, detail: `[${d.name}] ${n.detail}` })))
      out.push({
        type: 'function',
        function: {
          name: d.name,
          ...(typeof d.description === 'string' && d.description ? { description: d.description } : {}),
          parameters: converted.schema,
        },
      })
    }
  }
  return { tools: out, notes }
}

// =============================================================================
// 出站：OpenAI tool_calls → Gemini parts
// =============================================================================

export interface GeminiPart {
  text?: string
  functionCall?: { name: string; args: Record<string, unknown> }
  functionResponse?: { name: string; response: Record<string, unknown> }
}

export interface OpenAiToolCallLike {
  id?: string
  type?: string
  function?: { name?: string; arguments?: string }
}

/**
 * `message.tool_calls` → `parts[].functionCall`。
 *
 * `args` 必须是对象（Gemini 没有"参数字符串"这种形态）。解析失败时**不许**把半截 JSON
 * 塞给客户端——发一个永远用不了的参数比不发更坏；退回空对象并把原文记进 note。
 */
export function openAiToolCallsToGeminiParts(toolCalls: unknown): { parts: GeminiPart[]; notes: SchemaNote[] } {
  const notes: SchemaNote[] = []
  const parts: GeminiPart[] = []
  if (!Array.isArray(toolCalls)) return { parts, notes }
  for (const raw of toolCalls as OpenAiToolCallLike[]) {
    const name = raw?.function?.name
    if (typeof name !== 'string' || !name) {
      notes.push({ path: '', kind: 'type-normalized', detail: '跳过缺少函数名的 tool_call' })
      continue
    }
    const argsText = raw?.function?.arguments
    let args: Record<string, unknown> = {}
    let parseFailed = false
    if (typeof argsText === 'string' && argsText.trim()) {
      try {
        const parsed: unknown = JSON.parse(argsText)
        if (isPlainObject(parsed)) args = parsed
        else {
          parseFailed = true
          notes.push({ path: `/${name}`, kind: 'type-normalized', detail: `参数不是对象（实际是 ${Array.isArray(parsed) ? 'array' : typeof parsed}）` })
        }
      } catch {
        parseFailed = true
        // 半截 JSON：可能被 max_tokens 截断
        notes.push({ path: `/${name}`, kind: 'type-normalized', detail: '参数 JSON 不完整（可能被输出上限截断），按空对象发出' })
      }
    }
    parts.push({ functionCall: { name, args } })
    if (parseFailed) {
      // 标记在调用方：这一枚要计入 dropped（与流式那条同一口径）
      notes.push({ path: `/${name}`, kind: 'field-dropped', detail: 'call-args-invalid' })
    }
  }
  return { parts, notes }
}

// =============================================================================
// 入站历史：Gemini contents（含 functionCall/functionResponse）→ chat messages
// =============================================================================

export interface ChatMessageLike {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>
  tool_call_id?: string
}

let syntheticCallSeq = 0

function syntheticCallId(name: string): string {
  syntheticCallSeq += 1
  return `call_gemini_${name.replace(/[^a-zA-Z0-9_]/g, '_')}_${syntheticCallSeq}`
}

/**
 * Gemini 的历史是"两条相邻的 content"：model 侧 functionCall，user 侧 functionResponse。
 * Gemini 的 functionResponse **没有 id**，只有 name —— 而 OpenAI 的 role:'tool' 必须带
 * tool_call_id 且必须指向某条 assistant.tool_calls。所以这里自己配对：
 *
 *   - 维护 `pending: Map<name, string[]>`（该 name 尚未被回填的调用 id，FIFO）
 *   - assistant 带 functionCall 时登记 id；user 带 functionResponse 时出队
 *   - 配不上（客户端历史一开始就是 functionResponse，或名字对不上）→ 降级成普通 user
 *     文本，**不许凭空编一个 id**：编出来的 id 上游一定认不出，等于把整轮打成 400。
 */
export function geminiContentsToChatMessages(contents: unknown): { messages: ChatMessageLike[]; notes: SchemaNote[] } {
  const notes: SchemaNote[] = []
  const messages: ChatMessageLike[] = []
  const pending = new Map<string, string[]>()
  if (!Array.isArray(contents)) return { messages, notes }

  for (const content of contents) {
    if (!isPlainObject(content)) continue
    const c = content as Record<string, unknown>
    const roleRaw = typeof c['role'] === 'string' ? (c['role'] as string).toLowerCase() : 'user'
    const parts = Array.isArray(c['parts']) ? (c['parts'] as unknown[]) : []

    const texts: string[] = []
    const calls: Array<{ name: string; args: Record<string, unknown> }> = []
    const responses: Array<{ name: string; response: Record<string, unknown> }> = []

    for (const part of parts) {
      if (typeof part === 'string') {
        texts.push(part)
        continue
      }
      if (!isPlainObject(part)) continue
      const p = part as Record<string, unknown>
      if (typeof p['text'] === 'string') {
        texts.push(p['text'] as string)
        continue
      }
      if (isPlainObject(p['functionCall'])) {
        const fc = p['functionCall'] as Record<string, unknown>
        const name = typeof fc['name'] === 'string' ? (fc['name'] as string) : ''
        const args = isPlainObject(fc['args']) ? (fc['args'] as Record<string, unknown>) : {}
        if (name) calls.push({ name, args })
        else notes.push({ path: '', kind: 'type-normalized', detail: '跳过缺少 name 的 functionCall part' })
        continue
      }
      if (isPlainObject(p['functionResponse'])) {
        const fr = p['functionResponse'] as Record<string, unknown>
        const name = typeof fr['name'] === 'string' ? (fr['name'] as string) : ''
        const response = isPlainObject(fr['response']) ? (fr['response'] as Record<string, unknown>) : {}
        if (name) responses.push({ name, response })
        else notes.push({ path: '', kind: 'type-normalized', detail: '跳过缺少 name 的 functionResponse part' })
      }
      // inlineData 等：本层不处理
    }

    if (roleRaw === 'model') {
      if (calls.length > 0) {
        const toolCalls = calls.map((call) => {
          const id = syntheticCallId(call.name)
          const queue = pending.get(call.name) ?? []
          queue.push(id)
          pending.set(call.name, queue)
          return { id, type: 'function' as const, function: { name: call.name, arguments: JSON.stringify(call.args) } }
        })
        messages.push({ role: 'assistant', content: texts.join('\n'), tool_calls: toolCalls })
        continue
      }
      if (texts.join('\n').trim()) messages.push({ role: 'assistant', content: texts.join('\n') })
      continue
    }

    // user / function 侧：先处理 functionResponse
    if (responses.length > 0) {
      for (const response of responses) {
        const queue = pending.get(response.name)
        const callId = queue && queue.length > 0 ? queue.shift() : undefined
        if (callId) {
          messages.push({ role: 'tool', tool_call_id: callId, content: JSON.stringify(response.response) })
        } else {
          notes.push({
            path: '',
            kind: 'field-dropped',
            detail: `functionResponse(${response.name}) 没有可配对的调用，降级为 user 文本`,
          })
          messages.push({ role: 'user', content: `[functionResponse:${response.name}] ${JSON.stringify(response.response)}` })
        }
      }
      // 同一个 content 里既有回应又有文本：文本另起一条 user
      if (texts.join('\n').trim()) messages.push({ role: 'user', content: texts.join('\n') })
      continue
    }

    if (texts.join('\n').trim()) messages.push({ role: 'user', content: texts.join('\n') })
  }

  return { messages, notes }
}

// =============================================================================
// 流式参数累加器（增量片段 → 完整对象）
// =============================================================================

export interface StreamToolDelta {
  index?: number
  id?: string
  type?: string
  function?: { name?: string; arguments?: string }
}

export interface AccumulatedToolCall {
  index: number
  id: string
  name: string
  arguments: string
  /** 收尾时 JSON.parse 成功 = true */
  argsValid: boolean
}

export interface StreamToolAccumulator {
  push(deltas: unknown): void
  /** 收尾：返回全部调用（含被截断的），由调用方决定丢弃哪些 */
  finalize(): AccumulatedToolCall[]
  openCount(): number
}

/**
 * 流式片段累加。三条纪律：
 *   - 按 `index` 归并（上游可能交错发多个调用的片段）
 *   - `id`/`name` 只取第一个非空值（后续片段可能不带）
 *   - 收尾才解析参数；解析失败标 `argsValid=false`，**由调用方丢弃**（不许发出半截 JSON）
 */
export function createStreamToolAccumulator(): StreamToolAccumulator {
  const byIndex = new Map<number, { id: string; name: string; arguments: string }>()
  let fallbackIndex = 0

  return {
    push(deltas: unknown): void {
      if (!Array.isArray(deltas)) return
      for (const raw of deltas as StreamToolDelta[]) {
        if (!isPlainObject(raw)) continue
        const index = typeof raw.index === 'number' ? raw.index : fallbackIndex++
        const entry = byIndex.get(index) ?? { id: '', name: '', arguments: '' }
        const fn = isPlainObject(raw.function) ? (raw.function as Record<string, unknown>) : undefined
        if (typeof raw.id === 'string' && raw.id && !entry.id) entry.id = raw.id
        if (fn && typeof fn['name'] === 'string' && fn['name'] && !entry.name) {
          entry.name = fn['name'] as string
        }
        if (fn && typeof fn['arguments'] === 'string') {
          entry.arguments += fn['arguments'] as string
        }
        byIndex.set(index, entry)
      }
    },
    finalize(): AccumulatedToolCall[] {
      return [...byIndex.entries()]
        .sort((a, b) => a[0] - b[0])
        .filter(([, entry]) => entry.name)
        .map(([index, entry]) => {
          const text = entry.arguments.trim()
          let argsValid = true
          if (text) {
            try {
              const parsed: unknown = JSON.parse(text)
              argsValid = isPlainObject(parsed)
            } catch {
              argsValid = false
            }
          }
          return {
            index,
            id: entry.id || `call_stream_${index}`,
            name: entry.name,
            arguments: entry.arguments,
            argsValid,
          }
        })
    },
    openCount(): number {
      return byIndex.size
    },
  }
}

/** 累加结果 → Gemini parts（只收合法的；返回丢弃计数，供可观测面记账） */
export function accumulatedToGeminiParts(calls: AccumulatedToolCall[]): {
  parts: GeminiPart[]
  dropped: number
  notes: SchemaNote[]
} {
  const parts: GeminiPart[] = []
  const notes: SchemaNote[] = []
  let dropped = 0
  for (const call of calls) {
    if (!call.argsValid) {
      dropped += 1
      notes.push({ path: `/${call.name}`, kind: 'field-dropped', detail: '流式参数被截断/非法，整枚丢弃' })
      continue
    }
    let args: Record<string, unknown> = {}
    const text = call.arguments.trim()
    if (text) {
      try {
        const parsed: unknown = JSON.parse(text)
        if (isPlainObject(parsed)) args = parsed
      } catch {
        // argsValid 已判过，这里理论到不了
      }
    }
    parts.push({ functionCall: { name: call.name, args } })
  }
  return { parts, dropped, notes }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
