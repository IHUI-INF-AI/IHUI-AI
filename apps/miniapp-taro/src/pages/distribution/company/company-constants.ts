// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { TEAM_TABS, type TeamTab } from '@ihui/types';


import type { IconName } from '@/components/LineIcon';


/** 与共享屏 features/team/TeamScreen.tsx 的 TAB_KEYS / STATUS_LABELS 同键同序,端内不造第二份语义 */
export type { TeamTab }

export const TAB_KEYS: TeamTab[] = [...TEAM_TABS]


/** 共享屏 STATUS_LABELS 有 active/inactive 两档,而本端 API 的类型收窄到 active:
 *  按 string 键存表 + 显式兜底,不为了类型去砍共享屏已有的档。 */
export const STATUS_FALLBACK: [string, string] = ['team.status_active', '活跃']
export const STATUS_TEXT: Record<string, [string, string]> = {
  active: STATUS_FALLBACK,
  inactive: ['team.status_inactive', '不活跃'],
}
export const statusLabel = (s: string): [string, string] => STATUS_TEXT[s] ?? STATUS_FALLBACK

/** 统计四格:次序与取值口径 = 共享屏 statsRow 的四枚 statItem */


type MenuEntry = { url: string; icon: IconName; k: string; fb: string }
/** 本端特有导航入口(共享屏无对应段;保留为不砍端内既有出口),取词前缀 distribution.company. */
export const MENU: ReadonlyArray<MenuEntry> = [
  { url: '/pages/distribution/team', icon: 'users', k: 'menuTeam', fb: '团队' },
  { url: '/pkg-shop/wallet/commission/index', icon: 'wallet', k: 'menuCommission', fb: '佣金' },
  { url: '/pages/distribution/withdraw', icon: 'wallet', k: 'menuWithdraw', fb: '提现' },
]

/** 共享屏档位 → 端内类名(rpx = 共享屏 px × 2;圆角只走标准档) */
export const CENTER = 'flex flex-col items-center justify-center py-[64rpx]'
export const TITLE = 'block text-display leading-[normal] font-bold text-foreground'








const AVATAR_IMG = 'w-[88rpx] h-[88rpx] rounded-2xl flex-shrink-0'
export const AVATAR_BOX = `${AVATAR_IMG} bg-[var(--color-muted)] items-center justify-center`
export const BADGE =
  'px-[12rpx] py-[2rpx] rounded-md text-badge leading-[normal] text-muted-foreground'
export const badgeCls = (on: boolean): string =>
  `${BADGE} ${on ? 'bg-[var(--color-success-light)]' : 'bg-card'}`

/** 与共享屏 initials() 同判据:空名回 '?' */
export const initials = (name: string): string => (name ? name.slice(0, 1).toUpperCase() : '?')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠