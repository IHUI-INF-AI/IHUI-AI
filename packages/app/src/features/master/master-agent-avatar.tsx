// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体头像（RN，2026-12-16）。
 *
 * 与 Web 的 `AgentAvatar` 共用同一份首字/状态/底色判据（`@ihui/shared`），
 * 只把外观换成 RN 的尺寸与 master 色板；不在这里另写一套名字截取或哈希。
 */
import { Text, View } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { agentAvatarToneIndex, agentInitials, type AgentAvatarStatus } from '@ihui/shared'
import { Avatar } from '@ihui/ui-native'

import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

const SIZES = { sm: 28, md: 36 } as const
const TEXT_SIZE = { sm: 10, md: 12 } as const
/** 状态角标:不用头像描边表达状态(头像框一律无描边,门 344 R36),改画右下角 8px 圆角方点。 */
const STATUS_DOT_PX = 8

export function MasterAgentAvatar({
  name,
  status = 'idle',
  size = 'sm',
  tk,
}: {
  name: string
  status?: AgentAvatarStatus
  size?: keyof typeof SIZES
  tk: AppThemeTokens
}) {
  const t = useMasterT()
  const label = String(name ?? '').trim() || t('master.common.unnamedAgent')
  const tones = [tk.surface.muted, tk.surface.inputBg, tk.surface.chrome]
  const tone = tones[agentAvatarToneIndex(label)] ?? tk.surface.muted
  // 状态角标(2026-12-17 李总定档:头像框不允许任何描边,也不得是圆形/胶囊):
  // 状态不再套在头像边框上,改用右下角小圆角方点回答「在跑金 / 失败红 / 暂停琥珀」;
  // 可用/闲置/停用不画点(与 Web AgentAvatar 同口径)。头像本体取 card(8) < 短边一半。
  const dotColor =
    status === 'running'
      ? tk.vip.goldText
      : status === 'failed'
        ? tk.danger.DEFAULT
        : status === 'paused'
          ? tk.warning.amberText
          : null

  return (
    <View
      testID="master-agent-avatar"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: SIZES[size], height: SIZES[size] }}
    >
      <Avatar
        size={SIZES[size]}
        name={label}
        backgroundColor={tone}
        textColor={tk.text.primary}
        fallback={
          <Text
            style={{
              fontSize: TEXT_SIZE[size],
              lineHeight: TEXT_SIZE[size] + 2,
              fontWeight: FONT_WEIGHTS.semibold,
              color: tk.text.primary,
              textAlign: 'center',
            }}
          >
            {agentInitials(label)}
          </Text>
        }
      />
      {dotColor ? (
        <View
          testID="master-agent-avatar-status-dot"
          style={{
            position: 'absolute',
            right: -rnSpacing['2xs'],
            bottom: -rnSpacing['2xs'],
            width: STATUS_DOT_PX,
            height: STATUS_DOT_PX,
            borderRadius: rnRadiusFor.tiny,
            backgroundColor: dotColor,
          }}
        />
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
