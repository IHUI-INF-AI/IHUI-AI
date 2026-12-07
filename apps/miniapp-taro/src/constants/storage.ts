// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * miniapp-taro 端 storage key 集中管理
 *
 * 命名说明:
 * - 跨端共享 key(值一致)从 @ihui/shared/constants 引入并 re-export,避免重复
 * - 端独占 key / 历史遗留 key(值与共享包不同)在本地定义,保留实际值向后兼容:
 *   * LOCALE_KEY='lang'           共享包为 'ihui-locale' — 不可替换,否则丢失用户语言偏好
 *   * THEME_KEY='theme'           共享包为 'ihui-theme' — 不可替换
 *   * USER_INFO_LEGACY_KEY='ihui_user_info'(下划线)  共享包为 'ihui-user-info'(连字符)
 *     auth.ts 已做双读迁移;share.ts 读 legacy key 保兼容
 *
 * 各页面禁止本地硬编码 storage key 字符串,必须 import 本文件常量。
 */

import {
  TOKEN_STORAGE_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  INVITE_CODE_STORAGE_KEY,
  VIP_STORAGE_KEY,
  VIP_ORDERS_KEY,
  VIP_PAID_STATUS_KEY,
} from '@ihui/shared/constants'
import { SESSION_LOGGED_OUT_STORAGE_KEY } from '@ihui/shared/auth/auto-login-policy'

// 跨端共享(值一致,re-export 统一入口)
export {
  TOKEN_STORAGE_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  INVITE_CODE_STORAGE_KEY,
  VIP_STORAGE_KEY,
  VIP_ORDERS_KEY,
  VIP_PAID_STATUS_KEY,
}

// 端独占 / 历史遗留 key(保留实际值,向后兼容)
export const LOCALE_KEY = 'lang' as const
export const THEME_KEY = 'theme' as const
export const USER_INFO_LEGACY_KEY = 'ihui_user_info' as const

// i18n 按需语言包缓存 key 前缀(完整 key: `lang_pack_<locale>_<version>`,version 为载荷 sha256)。
// 刻意**不带** ihui_ 前缀:app.tsx onMemoryWarning 的 L5 清理只摘 ihui_ 前缀 key —— 语言包虽
// 可再下载(非关键数据),但内存紧张时把它清掉会立刻触发重新拉取,反而加重弱网负担;
// 用户显式"清除缓存"仍可按各组清理逻辑处置(清掉后下次冷启自然重下,静默回落不受影响)。
export const I18N_PACK_KEY_PREFIX = 'lang_pack_' as const

// storage key 前缀(用于 app.tsx 内存清理时识别 ihui_ 前缀的 key)
export const IHUI_KEY_PREFIX = 'ihui_' as const

// AI 相关
export const IMAGE_HISTORY_KEY = 'ihui_image_history' as const
export const IMAGE_FAVORITES_KEY = 'ihui_image_favorites' as const
export const VIDEO_HISTORY_KEY = 'ihui_video_history' as const
// 对话与收藏内容此前只在 chat.tsx 里各写一份字面量,收进本表(§0.6:同一份清单只许一处)
export const AI_CHAT_HISTORY_KEY = 'ai_chat_history' as const
export const AI_FAVORITE_MESSAGES_KEY = 'ai_favorite_messages' as const
export const AI_AGENT_TIP_SHOWN_KEY = 'ai_agent_tip_shown' as const
export const AGENT_DIALOGUE_DATA_KEY = 'ihui-agent-dialogue-data' as const
// 模型采样参数(按会话持久化):键名/载荷格式与 RN 端 `ihui-model-config-v1` 同口径
export const MODEL_CONFIG_STORAGE_KEY = 'ihui-model-config-v1' as const

/**
 * **属于某个账号的本地内容缓存**(登出必须整体失效的唯一清单)。
 *
 * 立因:这些键都不含 userId,而 `utils/auth.ts` 的登出出口过去只清 token/userInfo ⇒
 * 同一台手机上 A 退出、B 登录,AI 对话页与生图/成片历史里显示的是 **A 的提问与生成结果**
 * (跨账号内容泄漏)。不在键上拼 userId 来根治,是因为那会把存量数据变成孤儿,而设置页的
 * 缓存清理与 app.tsx 的内存回收都按这份字面清单走,一处改全体漂;真正的不变量是
 * **"换身份 ⇒ 上一身份的内容缓存作废"**,它只需要在登出这一个出口上兑现。
 */
export const ACCOUNT_SCOPED_CONTENT_KEYS = [
  AI_CHAT_HISTORY_KEY,
  AI_FAVORITE_MESSAGES_KEY,
  IMAGE_HISTORY_KEY,
  IMAGE_FAVORITES_KEY,
  VIDEO_HISTORY_KEY,
  AGENT_DIALOGUE_DATA_KEY,
] as const

// 业务相关
// 通知铃声(2026-11-26):本地缓存,后端 user_preferences(group=notifications)为跨端真相源,
// 后端键名分别为 `ringtone` / `soundEnabled`;本地 key 与 shared web/RN 侧保持同值。
export const NOTIFICATION_RINGTONE_KEY = 'ihui-notification-ringtone' as const
export const NOTIFICATION_SOUND_ENABLED_KEY = 'ihui-notification-sound-enabled' as const
export const BUSINESS_CARD_DATA_KEY = 'ihui-business-card-data' as const
export const TOKEN_BALANCE_DATA_KEY = 'ihui-token-balance-data' as const
export const SSO_CODE_LEGACY_KEY = 'ihui_sso_code' as const
export const WEBVIEW_FILE_CACHE_KEY = 'webviewFileCache' as const

/**
 * 清理缓存时保留的 key(不可清除)
 * 用于 setting/cache 页面"清除全部"场景,保留登录态 + 用户偏好
 */
export const KEEP_KEYS_ON_CLEAR: readonly string[] = [
  TOKEN_STORAGE_KEY, // 'ihui_token'
  REFRESH_TOKEN_STORAGE_KEY, // 'ihui_refresh_token'
  USER_INFO_LEGACY_KEY, // 'ihui_user_info'
  LOCALE_KEY, // 'lang'
  THEME_KEY, // 'theme'
  // XUI-006(2026-11-08):退出登录标记必须随"清除全部"保留,
  // 否则清缓存会抹掉"用户已主动退出"的事实,下次冷启重新静默登录。
  SESSION_LOGGED_OUT_STORAGE_KEY, // 'ihui-session-logged-out'
] as const

/**
 * 可清除的 key 分组(按类型)
 * 用于 setting/cache 页面分类清理(图片 / 文件)
 */
export const CLEARABLE_KEY_GROUPS = {
  IMAGE: [IMAGE_HISTORY_KEY, IMAGE_FAVORITES_KEY],
  FILE: [VIDEO_HISTORY_KEY, SSO_CODE_LEGACY_KEY],
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
