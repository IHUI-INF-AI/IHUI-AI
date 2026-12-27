// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 操盘手计划宣传页 — 跨端唯一真相源(RN 渲染这一份;小程序端逐元素同形重写)。
 *
 * 版面(段构成、顺序、取词键、图片槽位全部读 `@ihui/shared/constants/trader-plan-promo` 的
 * `TRADER_PLAN_SEGMENTS`,本屏不自己拿主意;小程序端按同一张表出段):
 *   hero     全屏背景图 + 压在背景上的居中标题
 *   founder  底部色块卡片第一行:创始人头像 + 身份行 + 推荐语
 *   intro    扫码进社群的邀请语
 *   qrcode   社群二维码(长按即落相册的在册能力,不是装饰图)
 *   purchase 购买 CTA
 *
 * 可读性靠**显式色块卡片**(surface.card 底 + line.divider 描边 + 随主题翻转的墨色字)达成:不用渐变遮罩、
 * 不用 mask-image 边缘淡出(AGENTS §4 禁用)。标题的浅色字取不随主题翻转的 `gray[50]` ——
 * 底(照片)不翻 ⇒ 前景也不翻,与 FloatBox 那条不变量同一条判序(surface.light 在深色档案翻成
 * #262626,压在照片上就是隐形字)。
 *
 * 平台无关:本屏只渲染,不导航、不取词、不读系统相册。注入点:
 *   - `t` 取词(RN useI18n / 小程序 @/i18n)
 *   - `backgroundSource` / `avatarSource` / `qrcodeSource` 图片句柄(RN 端 require 打进包;
 *     小程序端用本端分包静态路径与在册 CDN 键 —— 同一批官方素材,不同装载形态)
 *   - `onPurchase` 购买落点(RN navigation.navigate('VipEnterprise') / 小程序企业版 WebView)
 *   - `onQrcodeLongPress` 长按二维码保存(RN expo-media-library / 小程序 saveNetworkImageToAlbum)
 *
 * 历史(2026-10-24 收敛):本文件此前躺着一份**没人渲染的招聘列表屏**(FlatList + 分类 tabs +
 * 详情 Modal,props 要 jobs/activeTab/selected/appliedIds),与 `features/ai-career/AiCareerScreen`
 * 同题,还引用了 mobile-rn 词包里根本不存在的 `recruitment.tab_*` 键;而 RN 路由实际渲染的是端内
 * 自带的这份宣传页,小程序端又是第三份(API 驱动的「岗位要求/专属福利/预估收入」页,其
 * `privileges`/`incomeEstimates` 字段与 `POST /recruitment/apply` 后端都不存在)。三处没有一处
 * 是这个语义的真相 ⇒ 以完整实现提升为真相源(AGENTS §0.6)。
 */
import { useMemo } from 'react'
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import {
  TRADER_PLAN_PROMO_KEYS,
  TRADER_PLAN_SEGMENTS,
  type TraderPlanImageSlot,
  type TraderPlanSegment,
} from '@ihui/shared/constants/trader-plan-promo'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { QR_SURFACE_COLOR } from '../_shared/qr-surface'

import { AppImage, Avatar, cardSurface, Button, Tappable } from '@ihui/ui-native'
export type { TraderPlanImageSlot, TraderPlanSegment }

export interface TraderPlanPromoProps {
  readonly t: (key: string) => string
  readonly backgroundSource: ImageSourcePropType
  readonly avatarSource: ImageSourcePropType
  readonly qrcodeSource: ImageSourcePropType
  readonly colorScheme?: 'light' | 'dark'
  readonly onPurchase: () => void
  readonly onQrcodeLongPress: () => void
}

export function RecruitmentScreen({
  t,
  backgroundSource,
  avatarSource,
  qrcodeSource,
  colorScheme = 'light',
  onPurchase,
  onQrcodeLongPress,
}: TraderPlanPromoProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 槽位 → 本端注入的资源句柄(资源本体不住在共享层,与 carte 屏同一分工) */
  const sources = useMemo<Record<TraderPlanImageSlot, ImageSourcePropType>>(
    () => ({
      background: backgroundSource,
      founderAvatar: avatarSource,
      groupQrcode: qrcodeSource,
    }),
    [backgroundSource, avatarSource, qrcodeSource],
  )

  const hero = TRADER_PLAN_SEGMENTS.find((seg) => seg.id === 'hero')
  const cardSegments = TRADER_PLAN_SEGMENTS.filter((seg) => seg.id !== 'hero')

  const renderTexts = (seg: TraderPlanSegment) =>
    seg.textKeys.map((key, row) => (
      <Text key={key} style={textStyleOf(seg.id, row, styles)}>
        {t(key)}
      </Text>
    ))

  return (
    <View style={styles.container}>
      {hero?.imageSlot ? (
        <AppImage source={sources[hero.imageSlot]} style={styles.background} resizeMode="cover" />
      ) : null}

      {hero ? (
        <View style={styles.heroWrap}>
          {hero.textKeys.map((key) => (
            <Text key={key} style={styles.heroTitle}>
              {t(key)}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.card} testID="trader-plan-promo-card">
        {cardSegments.map((seg) => {
          if (seg.id === 'purchase') {
            return (
              <Button variant="default" key={seg.id} style={styles.buyBtn} onPress={onPurchase}>
                <Text style={styles.buyText}>{t(TRADER_PLAN_PROMO_KEYS.purchase)}</Text>
              </Button>
            )
          }
          if (seg.id === 'qrcode') {
            return (
              <View key={seg.id} style={styles.qrBlock}>
                {seg.imageSlot ? (
                  <Tappable
                    style={styles.qrWrap}
                    testID="trader-plan-qrcode"
                    delayLongPress={300}
                    onLongPress={onQrcodeLongPress}
                    accessibilityRole="image"
                    accessibilityLabel={t(TRADER_PLAN_PROMO_KEYS.qrcodeHint)}
                  >
                    <AppImage
                      source={sources[seg.imageSlot]}
                      style={styles.qrcode}
                      resizeMode="contain"
                    />
                  </Tappable>
                ) : null}
                {renderTexts(seg)}
              </View>
            )
          }
          if (seg.id === 'founder') {
            return (
              <View key={seg.id} style={styles.founderRow}>
                {seg.imageSlot ? <Avatar size={'lg'} source={sources[seg.imageSlot]} /> : null}
                <View style={styles.founderText}>{renderTexts(seg)}</View>
              </View>
            )
          }
          return (
            <View key={seg.id} style={styles.segmentBlock}>
              {renderTexts(seg)}
            </View>
          )
        })}
      </View>
    </View>
  )
}

/** 段内文字档:founder 段两行分档(身份行 / 推荐语),其余段一段一档 */
function textStyleOf(
  id: TraderPlanSegment['id'],
  row: number,
  styles: ReturnType<typeof createStyles>,
) {
  if (id === 'founder') return row === 0 ? styles.founder : styles.recommend
  if (id === 'intro') return styles.intro
  return styles.auxText
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    background: {
      position: 'absolute',
      top: rnSpacing.none,
      left: rnSpacing.none,
      right: rnSpacing.none,
      bottom: rnSpacing.none,
      width: '100%',
      height: '100%',
    },
    heroWrap: { position: 'absolute', top: rnSpacing['sm-loose'], left: rnSpacing['2xs'] * 7.5, right: rnSpacing['2xs'] * 7.5},
    heroTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      textAlign: 'center',
      color: tk.gray[50],
    },
    card: {
      ...cardSurface(tk),
      position: 'absolute',
      left: rnSpacing['2xs'] * 7.5,
      right: rnSpacing['2xs'] * 7.5,
      bottom: rnSpacing['2xs'] * 15,
      padding: rnSpacingFor.cardPad,
    },
    segmentBlock: { marginTop: rnSpacing.md },
    founderRow: { flexDirection: 'row', alignItems: 'center' },
    founderText: { flex: 1, marginLeft: rnSpacing.md },
    founder: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    recommend: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
    },
    intro: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      textAlign: 'center',
      color: tk.danger.deepText,
    },
    qrBlock: { marginTop: rnSpacing.md, alignItems: 'center' },
    qrWrap: {
      alignItems: 'center',
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.inputBg,
    },
    qrcode: {
      width: rnSpacing['2xs'] * 88,
      height: rnSpacing['2xs'] * 88,
      backgroundColor: QR_SURFACE_COLOR,
    },
    auxText: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.caption.size,
      textAlign: 'center',
      color: tk.text.secondary,
    },
    buyBtn: {
      marginTop: rnSpacing['md-loose'],
    },
    buyText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
