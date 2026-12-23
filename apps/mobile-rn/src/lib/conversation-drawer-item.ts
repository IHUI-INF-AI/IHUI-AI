// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `ConversationDetail`(后端会话详情) → `DrawerConversationItem`(抽屉列表项)的唯一出口。
 *
 * 立因(2026-12-13):六个屏各写一份 `mapConversationToDrawer` —— Agent / Plaza 逐字同体,
 * News / Share 逐字同体,Chat / Profile 是两个变体。六份做的是同一件事:把一次列表 API
 * 的返回,变成抽屉里那一行(标题、时间戳、模型、收藏、来源)。六份并存时改一份必漂,
 * 而漂了不会有任何报错,只会在某一个屏的抽屉里静默少一个字段或少一句兜底文案。
 *
 * 三个实测差异,本出口逐条给说法:
 *
 * 1. **空标题兜底文案的来路不同**:Agent / Plaza / Profile 由调用方传已翻译好的字符串,
 *    Chat / News / Share 传的是一个 `t` 函数。本出口只接**已解析好的字符串** ——
 *    调用方自己写 `t('chat.untitledChat')` 或 `t('plaza.index.untitledConv')`。
 *    这样模块顶层永不触碰 `t()`(求值早于 I18nProvider 挂载,运行必炸),这条约束
 *    就此由函数签名保证,不再靠每屏一句注释提醒。
 *
 * 2. **标题截断档不同**:Profile 用 `plainTitleText(title, 40)` 去噪 + 截断 40 字,
 *    其余五屏只 `trim()`。截断档是**调用方的界面决策**,不是映射口径,所以做成
 *    `options.titleMaxChars` 显式传入;缺省 0 = 不截断(保持五屏现有观感)。
 *    两种档位都走 `|| untitled` 收口 —— 去噪后整条都是噪音(思考块、套话、纯空白)时
 *    `plainTitleText` 返回 null,一样落到兜底文案,不会有屏显示空标题。
 *
 * 3. **`source` 字段两屏漏了**:Chat / Profile 的副本没有透传 `source`。它是
 *    `DrawerConversationItem` 声明过的字段(注释:社区/客服/普通会话共用 Drawer 时用于分组),
 *    漏了就是把后端给的身份信息在映射这一步丢掉。本出口一律透传;类型上它可空,
 *    所以对现有渲染无影响,只是让后续按来源分组时六屏口径一致。
 */
import type { ConversationDetail } from '@ihui/api-client'
import { plainTitleText } from '@ihui/shared/utils/conversation-title-text'
import type { DrawerConversationItem } from '../components/Drawer'

interface DrawerConversationItemOptions {
  /**
   * 标题截断上限(按字符数,`Array.from` 计,emoji 不会被切成半个)。
   * 缺省 0 = 不截断,只做 trim + 去噪。
   */
  titleMaxChars?: number
}

/**
 * 会话详情 → 抽屉列表项。
 *
 * @param c 列表 API 的单条会话
 * @param untitled 标题为空时的兜底文案;**由调用方翻译好再传**
 * @param options 界面侧决策(标题截断档),缺省不截断
 */
export function toDrawerConversationItem(
  c: ConversationDetail,
  untitled: string,
  options: DrawerConversationItemOptions = {},
): DrawerConversationItem {
  // 时间戳口径:优先「最近活跃」,再回退「更新时间」→「创建时间」。
  // 三者都缺(历史脏数据)时用当前时刻,让这一行至少能落进「今天」分组,而不是 1970。
  const tsStr = c.lastMessageAt ?? c.updatedAt ?? c.createdAt
  const createdAt = tsStr ? new Date(tsStr).getTime() : Date.now()

  const maxChars = options.titleMaxChars ?? 0
  const title = maxChars > 0 ? plainTitleText(c.title ?? '', maxChars) : c.title?.trim() || null

  const model = c.model ?? ''
  const meta =
    c.metadata && typeof c.metadata === 'object'
      ? (c.metadata as Record<string, unknown>)
      : null
  const rawRemark = meta?.remark
  const remark =
    typeof rawRemark === 'string' && rawRemark.trim().length > 0 ? rawRemark.trim() : undefined
  return {
    id: c.id,
    title: title || untitled,
    modelConfig: model ? { id: model, name: model, icon: undefined } : undefined,
    createdAt,
    favorited: c.favorite === true,
    source: c.source,
    remark,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠