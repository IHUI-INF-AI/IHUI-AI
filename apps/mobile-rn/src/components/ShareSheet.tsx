// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n, t as tStatic } from '../i18n'
import BottomPops from './BottomPops'
/**
 * RN 端统一分享面板(2026-12-20 重做)。
 *
 * 只负责呈现与渠道选择,不再自己执行分享:
 * - 面板显示哪些渠道由 `@ihui/shared/share` 的 resolveShareChannels 决定(唯一真相源)
 * - 点某个渠道后回调 `onSelect(channel),由 ShareHost 统一调用分享服务并提示结果
 * - 原 ShareSheet 的 props(shareUrl/shareTitle/shareDescription/onNotify)已收口到 SharePayload,
 *   页面不许再各自维护一份分享面板状态
 */
import { StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { Copy, Link2 } from 'lucide-react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  OAUTH_BRAND_COLORS,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import {
  copyActionKind,
  resolveShareChannels,
  type ShareChannel,
  type SharePayload,
} from '@ihui/shared/share'
import { tokens } from '../theme/active-tokens'
import { WechatFriendIcon, WechatMomentsIcon } from './WechatBrandIcons'
import { Button, ShareGlyph, Tappable } from '@ihui/ui-native'

/** 图标块边长 */
const ICON_TILE = 56
const LABEL_FONT_SIZE = rnType.label.size

export interface ShareSheetProps {
  /** 显隐(受控) */
  visible: boolean
  /** 关闭(遮罩 / 取消 / Android 返回键) */
  onClose: () => void
  /** 本次要分享的载荷 */
  payload: SharePayload
  /** 微信原生 SDK 是否就绪(web 预览 / 未注册时为 false,诚实隐藏微信项) */
  wechatAvailable: boolean
  /** 用户选了某个渠道 */
  onSelect: (channel: ShareChannel) => void
}

export function ShareSheet({
  visible,
  onClose,
  payload,
  wechatAvailable,
  onSelect,
}: ShareSheetProps): React.JSX.Element | null {
  const { t } = useI18n()
  const channels = resolveShareChannels(payload, { wechatAvailable })
  const copyKind = copyActionKind(payload)

  const optionLabelOf = (channel: ShareChannel): string => {
    if (channel === 'wechat-session') return tStatic('businesscard.shareWechat')
    if (channel === 'wechat-timeline') return tStatic('businesscard.shareMoments')
    if (channel === 'copy') {
      return copyKind === 'link' ? tStatic('promote.copyLink') : tStatic('share.copyText')
    }
    return tStatic('share.systemShare')
  }

  const optionA11yOf = (channel: ShareChannel): string => {
    if (channel === 'wechat-session') return t('share.toFriendA11y')
    if (channel === 'wechat-timeline') return t('share.toMomentsA11y')
    if (channel === 'copy') {
      return copyKind === 'link' ? t('share.copyLinkA11y') : t('share.copyTextA11y')
    }
    return tStatic('share.systemShareA11y')
  }

  const renderIcon = (channel: ShareChannel): React.JSX.Element => {
    if (channel === 'wechat-session') {
      return (
        <View style={[styles.iconTile, styles.iconTileWechat]}>
          <WechatFriendIcon size={ICON_SIZES['2xl']} />
        </View>
      )
    }
    if (channel === 'wechat-timeline') {
      return (
        <View style={styles.iconTile}>
          <WechatMomentsIcon size={ICON_SIZES['2xl']} />
        </View>
      )
    }
    return (
      <View style={styles.iconTile}>
        {channel === 'copy' ? (
          copyKind === 'link' ? (
            <Link2 size={ICON_SIZES['2xl']} color={tokens.text.primary} />
          ) : (
            <Copy size={ICON_SIZES['2xl']} color={tokens.text.primary} />
          )
        ) : (
          <ShareGlyph size={ICON_SIZES['2xl']} color={tokens.text.primary} />
        )}
      </View>
    )
  }

  return (
    <BottomPops visible={visible} onClose={onClose} title={tStatic('uiText.shareTo')}>
      <View style={styles.row}>
        {channels.map((channel) => (
          <Tappable
            key={channel}
            testID={`share-option-${channel}`}
            style={styles.option}
            onPress={() => onSelect(channel)}
            accessibilityRole="button"
            accessibilityLabel={optionA11yOf(channel)}
          >
            {({ pressed }) => (
              <View style={[styles.optionFace, pressed ? styles.pressed : null]}>
                {renderIcon(channel)}
                <Text style={styles.optionLabel}>{optionLabelOf(channel)}</Text>
              </View>
            )}
          </Tappable>
        ))}
      </View>
      {/* 取消:走共享 Button 唯一档 */}
      <Button
        variant="tertiary"
        size="touch"
        onPress={onClose}
        accessibilityLabel={t('share.cancelA11y')}
      >
        {tStatic('auth.twoFactorCancel')}
      </Button>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: rnSpacing.lg,
    marginBottom: rnSpacing.lg,
  } as ViewStyle,
  option: {
    flex: 1,
    alignItems: 'center',
  } as ViewStyle,
  /** 面层(守门 131:外框拿盒,面层拿 pressed) */
  optionFace: {
    alignItems: 'center',
    gap: rnSpacing.sm,
  } as ViewStyle,
  pressed: { opacity: 0.6 } as ViewStyle,
  /** 微信好友位:官方绿实底(品牌身份色豁免,同 oauth-colors.ts;盖在通用 iconTile 之上) */
  iconTileWechat: {
    backgroundColor: OAUTH_BRAND_COLORS.wechat,
    borderColor: 'transparent',
  } as ViewStyle,
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
    borderWidth: STROKE_WIDTH.hairline,
    borderColor: tokens.line.container,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  optionLabel: {
    fontSize: LABEL_FONT_SIZE,
    lineHeight: LABEL_FONT_SIZE + 4,
    color: tokens.text.secondary,
  } as TextStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
