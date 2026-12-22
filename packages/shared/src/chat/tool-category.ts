


/** 活动条目五大类目(对象维度) */
export type ActivityCategory = 'file' | 'image' | 'search' | 'thinking' | 'custom'

/**
 * 类目 → taskStatus 下的双时态词表键(字面量,禁止动态拼接绕过键扫描)。
 * 值走 ICU `{state, select, running {…} completed {…} other {…}}`,与 H28 已验证链路一致。
 */
export const TOOL_CATEGORY_ACTIVITY_KEYS: Readonly<Record<ActivityCategory, string>> = {
  file: 'fileActivity',
  image: 'imageActivity',
  search: 'searchActivity',
  thinking: 'thinkingActivity',
  custom: 'customActivity',
}

/** 文件类:读 / 写 / 创建 / 删除 / 列出 / 解析文档 / 解决冲突 / 审阅 / 上传文件 */
const FILE_TOOLS: ReadonlySet<string> = new Set([
  'read_file',
  'edit_file',
  'file_edit',
  'apply_diff',
  'replace_in_file',
  'patch',
  'write_file',
  'create_file',
  'delete_file',
  'list_files',
  'parse_document',
  'document_tables',
  'extract_document_assets',
  'resolve_conflict',
  'review_pr',
  // 显式交付声明(2026-11-14):登记最终交付物,归文件类(不是"思考"类)
  'present_files',
])

/** 图片类:图像 / 视频 / 音乐 / 语音 / 视觉分析 / 截图 */
const IMAGE_TOOLS: ReadonlySet<string> = new Set([
  'image_generation',
  'image_edit',
  'video_generation',
  'music_generation',
  'voice_tts',
  'audio_transcription',
  'vision_analyze',
  'screenshot_url',
  'browser_screenshot',
  'computer_screenshot_screen',
])

/** 搜索类:网页 / 代码库 / 文件 / 知识库 / 抓取 等检索动作 */
const SEARCH_TOOLS: ReadonlySet<string> = new Set([
  'web_search',
  'search_web',
  'file_search',
  'search_codebase',
  'grep',
  'glob',
  'index_codebase',
  'knowledge_lookup',
  'context_recall',
  'fetch_url',
  'fetch_readable',
  'crawl_site',
  'map_site',
  'extract_web',
  'api_endpoints_search',
])

/** 思考类:分析 / 生成(测试·图表) / 汇总 / 调度子代理 / 计划 / 主动建议 / 参数查看 / 厂商查询 */
const THINKING_TOOLS: ReadonlySet<string> = new Set([
  'analyze_code',
  'generate_test',
  'generate_chart',
  'summarize_artifacts',
  'orchestrate_agents',
  'dispatch_subagent',
  'schedule_task',
  'configure_automation_task',
  'bg_task_status',
  'proactive_suggestion',
  'get_tool_schema',
])

/** 工具码名 → 类目;未登记(插件 / MCP 动态名 / 命令 / 浏览器操控 / 电脑操控 / 教务 / 数据库 等)一律落 'custom' */
export function toolCategory(toolName: string): ActivityCategory {
  if (FILE_TOOLS.has(toolName)) return 'file'
  if (IMAGE_TOOLS.has(toolName)) return 'image'
  if (SEARCH_TOOLS.has(toolName)) return 'search'
  if (THINKING_TOOLS.has(toolName)) return 'thinking'
  return 'custom'
}

/** 工具调用状态(与 @ihui/types 的 AgentToolCall['status'] 同集合,此处不引类型包以免成环) */
type ToolActivityStatus = 'running' | 'success' | 'error' | 'cancelled'

/** 类目全集(顺序即摘要展示顺序:文件 → 图像 → 检索 → 分析 → 其他) */
export const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
  'file',
  'image',
  'search',
  'thinking',
  'custom',
]

/** 一轮内工具活动的聚合计数(只数,不取词;文案由端侧按类目键渲染) */
export interface ToolActivitySummary {
  total: number
  running: number
  failed: number
  byCategory: Record<ActivityCategory, number>
}

interface ToolActivitySummaryItem {
  toolName: string
  status: ToolActivityStatus
}

/**
 * 按类目聚合一轮工具活动。分类判据**只走 `toolCategory`**(§0.6 单一真相源),
 * 本函数不识别任何工具名;认不出的工具由 `toolCategory` 落 'custom'。
 */
export function summarizeToolActivity(
  items: readonly ToolActivitySummaryItem[],
): ToolActivitySummary {
  const byCategory: Record<ActivityCategory, number> = {
    file: 0,
    image: 0,
    search: 0,
    thinking: 0,
    custom: 0,
  }
  let running = 0
  let failed = 0
  for (const item of items) {
    byCategory[toolCategory(item.toolName)] += 1
    if (item.status === 'running') running += 1
    if (item.status === 'error') failed += 1
  }
  return { total: items.length, running, failed, byCategory }
}

// 曾在此处放 `toolActivitySearchQuery`(D81 第③项),2026-09-25 删除。它是 `tool-display.ts`
// 里 `SUBJECT_KEYS.query` 的**严格子集**(实测 7 键 ⊂ 10 键,差的 description/selector/target
// 恰是它取不到的),即同一件事的第二份取值表 —— 取查询词的唯一入口是
// `describeToolCall().subject`(web / miniapp / RN 三端同一口径已在用)。
// 需要"只取搜索类工具的查询词"时,请在调用方按 `toolCategory(toolName) === 'search'` 过滤
// `describeToolCall` 的结果,**不得**在此另立一份键表。

// ─────────────────────────────────────────────────────────────────────────────
// ⑤ 活动按连接器读写分组(D81 第⑤项):把带连接器来源的工具活动按"读 / 写"方向聚合。
// 纯函数,跨端共用;渲染层用 readingConnector / writingConnector 词表给分组加标签。
//
// 接线状态(2026-10-29 实测更新,替换 2026-09-25 的"零消费者"登记):
// **已部分接线**。生产消费者 = `apps/web/src/components/ai/progress-sections/tool-call-summary-card.tsx`
// (类目卡区块旁的「连接器分组」段):它把带来源的工具卡映射成 `ConnectorActivityItem`
// (direction 经共享层 `FILE_WRITE_TOOLS` 判定),再喂本函数分组并渲染分组头,
// 单测 `__tests__/connector-group-wiring.test.tsx` 钉住"同连接器同方向合一组 + 分组头文案"。
// 仍**未接**的一步:逐行的方向标签由 `tool-call-card.tsx` 各自打一次(属"逐行注解"),
// 其宿主列表在 `MessageItem.tsx` 的 `m.toolCalls?.map()`,该文件当时被他席未提交改动占用,
// 故"整条消息级分组替换逐行注解"留待该文件落地后再接。**不得**用"把单元素数组喂进来"
// 制造消费计数 —— 那只会产出一条假的装车证明。
// ─────────────────────────────────────────────────────────────────────────────

export type ConnectorDirection = 'read' | 'write'

export interface ConnectorActivityItem {
  id: string
  /** 连接器(连接器来源)名称,如 "github" / "notion";无来源可为空 */
  connector?: string
  /** 该活动相对连接器的方向:读 / 写;缺省按 'read' 处理 */
  direction?: ConnectorDirection
  /** 活动展示标签(已由调用方本地化,如类目动词或工具名) */
  label: string
}

export interface ConnectorActivityGroup {
  connector: string
  direction: ConnectorDirection
  items: ConnectorActivityItem[]
}

const EMPTY_CONNECTOR = '__none__'

/** 按连接器 + 读/写方向分组;无来源的活动归入单一"无连接器"组 */
export function groupToolActivitiesByConnector(
  items: ConnectorActivityItem[],
): ConnectorActivityGroup[] {
  const map = new Map<string, ConnectorActivityGroup>()
  for (const item of items) {
    const connector =
      item.connector && item.connector.trim() !== '' ? item.connector : EMPTY_CONNECTOR
    const direction: ConnectorDirection = item.direction === 'write' ? 'write' : 'read'
    const groupKey = `${connector}::${direction}`
    const group = map.get(groupKey)
    if (group) {
      group.items.push(item)
    } else {
      map.set(groupKey, { connector, direction, items: [item] })
    }
  }
  return [...map.values()].sort((a, b) => {
    if (a.connector !== b.connector) return a.connector.localeCompare(b.connector)
    return a.direction.localeCompare(b.direction)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠