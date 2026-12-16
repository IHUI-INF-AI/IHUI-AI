// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n, t as tStatic } from '../i18n'
import BottomPops, { sheetButton } from './BottomPops'

/**
 * ShareSheet 分享面板弹窗(微信好友 / 朋友圈 / 复制链接,底部滑出)
 *
 * 2026-10-15 新增:导航栏「分享」按钮原为跳我的页(对齐 Uniapp share-image →
 * goToMyPage 的历史决策),按产品要求改为弹出微信分享面板。
 *
 * - 平台行为:Android/iOS 走 react-native-wechat-lib 真实分享(shareWebPageToSession /
 *   shareWebPageToTimeline,见 lib/wechat.ts);web 预览端微信 SDK 不可用
 *   (lib/wechat.web.ts stub),微信两项诚实降级为「复制链接 + 提示」,绝不假装成功
 * - 复制链接全平台真实可用(Clipboard)
 * - 取消分享(USER_CANCEL)静默,对齐微信授权登录的静默约定
 * - 形态:底部滑出 action sheet;圆角守门(图标块 lg);按压态「外框拿盒,面层拿 pressed」(守门 131)
 * - 微信系两图标为官方品牌图形(2026-10-16 用户定,替换 lucide 通用图标):微信好友
 *   绿底白色双气泡 + 朋友圈官方七彩光圈,见 WechatBrandIcons.tsx(品牌图形色豁免)
 *
 * 2026-12-12 收编:此前是自绘「AppModal slide + 自写 mask/sheet/居中标题」的第二套底部弹层。
 * 现委托 BottomPops 承载(抓手/遮罩/300ms 滑入/下拉关闭/高度封顶一条出口);
 * 「分享到」由内容区居中标题改为底座统一标题栏;底部取消按钮改走 sheetButton.cancel 唯一档。
 */
import { Platform, StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { Link2 } from 'lucide-react-native'
import { ICON_SIZES, OAUTH_BRAND_COLORS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { shareWebPageToSession, shareWebPageToTimeline } from '../lib/wechat'
import { tokens } from '../theme/active-tokens'
import { WechatFriendIcon, WechatMomentsIcon } from './WechatBrandIcons'
import { Tappable } from '@ihui/ui-native'

import { copyText } from '../lib/clipboard-copy'
/** 图标块边长 */
const ICON_TILE = 56
const LABEL_FONT_SIZE = rnType.label.size

export interface ShareSheetProps {
  /** 显隐(受控) */
  visible: boolean
  /** 关闭(遮罩 / 取消 / Android 返回键) */
  onClose: () => void
  /** 分享落地页(缺省官网首页) */
  shareUrl?: string
  /** 分享卡片标题 */
  shareTitle?: string
  /** 分享卡片描述 */
  shareDescription?: string
  /** 轻提示通道(由宿主屏接 showToast;type 直接透传) */
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void
}

export function ShareSheet(props: ShareSheetProps): React.JSX.Element | null {
  const { t } = useI18n()
  const { visible, onClose, shareUrl, shareTitle, shareDescription, onNotify } = props

  const url = shareUrl ?? 'https://aizhs.top'
  const title = shareTitle ?? t('share.brandCommunity')
  const description = shareDescription ?? t('share.defaultDesc')

  /** 动作收口:通知 + 关面板(选完即收,微信系 action sheet 惯例) */
  const finishWith = (type: 'success' | 'error' | 'info', message: string): void => {
    onNotify?.(type, message)
    onClose()
  }

  /** 写剪贴板:主路径走 lib/clipboard-copy 的唯一出口;
   *  被安全策略拦(NotAllowedError)时降级 execCommand(临时 textarea 兜底) */
  const writeClipboard = async (): Promise<boolean> => {
    try {
      copyText(url)
      return true
    } catch {
      // fallthrough 到 web 兜底
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea')
        ta.value = url
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        return ok
      } catch {
        return false
      }
    }
    return false
  }

  /** 复制链接(可选携带降级原因,如"微信 SDK 不支持 web 平台") */
  const copyLink = async (reason?: string): Promise<void> => {
    const ok = await writeClipboard()
    if (ok)
      finishWith(
        'success',
        reason ? `${t('share.copiedWx').replace('{reason}', reason)}` : t('share.linkCopied'),
      )
    else finishWith('error', t('share.copyFailManual', { url }))
  }

  /** 微信分享统一入口:SDK 不可用或分享失败时诚实降级为复制链接;取消静默收口 */
  const shareToWechat = async (target: 'session' | 'timeline'): Promise<void> => {
    try {
      if (target === 'session') {
        await shareWebPageToSession({ title, description, webpageUrl: url })
      } else {
        await shareWebPageToTimeline({ title, description, webpageUrl: url })
      }
      finishWith('success', target === 'session' ? t('share.sentFriend') : t('share.sentMoments'))
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (message === 'USER_CANCEL') {
        onClose()
        return
      }
      await copyLink(message)
    }
  }

  return (
    <BottomPops visible={visible} onClose={onClose} title={tStatic('uiText.shareTo')}>
      <View style={styles.row}>
        {/* 微信好友 */}
        <Tappable
          style={styles.option}
          onPress={() => void shareToWechat('session')}
          accessibilityRole="button"
          accessibilityLabel={t('share.toFriendA11y')}
        >
          {({ pressed }) => (
            <View style={[styles.optionFace, pressed ? styles.pressed : null]}>
              <View style={[styles.iconTile, styles.iconTileWechat]}>
                <WechatFriendIcon size={ICON_SIZES['2xl']} />
              </View>
              <Text style={styles.optionLabel}>{tStatic('businesscard.shareWechat')}</Text>
            </View>
          )}
        </Tappable>
        {/* 朋友圈 */}
        <Tappable
          style={styles.option}
          onPress={() => void shareToWechat('timeline')}
          accessibilityRole="button"
          accessibilityLabel={t('share.toMomentsA11y')}
        >
          {({ pressed }) => (
            <View style={[styles.optionFace, pressed ? styles.pressed : null]}>
              <View style={styles.iconTile}>
                <WechatMomentsIcon size={ICON_SIZES['2xl']} />
              </View>
              <Text style={styles.optionLabel}>{tStatic('businesscard.shareMoments')}</Text>
            </View>
          )}
        </Tappable>
        {/* 复制链接 */}
        <Tappable
          style={styles.option}
          onPress={() => void copyLink()}
          accessibilityRole="button"
          accessibilityLabel={t('share.copyLinkA11y')}
        >
          {({ pressed }) => (
            <View style={[styles.optionFace, pressed ? styles.pressed : null]}>
              <View style={styles.iconTile}>
                <Link2 size={ICON_SIZES['2xl']} color={tokens.text.primary} />
              </View>
              <Text style={styles.optionLabel}>{tStatic('promote.copyLink')}</Text>
            </View>
          )}
        </Tappable>
      </View>
      {/* 取消:走 sheetButton.cancel 唯一档(原自搓 muted 按钮档已删) */}
      <View style={sheetButton.row}>
        <Tappable
          style={[sheetButton.base, sheetButton.cancel]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('share.cancelA11y')}
        >
          {({ pressed }) => (
            <View style={pressed ? sheetButton.pressDim : null}>
              <Text style={sheetButton.cancelText}>{tStatic('auth.twoFactorCancel')}</Text>
            </View>
          )}
        </Tappable>
      </View>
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
    borderColor: OAUTH_BRAND_COLORS.wechat,
  } as ViewStyle,
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  optionLabel: {
    fontSize: LABEL_FONT_SIZE,
    lineHeight: LABEL_FONT_SIZE + 4,
    color: tokens.text.secondary,
  } as TextStyle,
})

export default ShareSheet
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
