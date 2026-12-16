// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnType, FONT_WEIGHTS, rnSpacing, rnRadiusFor } from '@ihui/design-tokens'
import { scaleText } from '@ihui/rn-app'
import Empty from './common/Empty'
import BottomPops, { sheetButton } from './BottomPops'

/**
 * BottomPopup 支付弹窗(VIP 档位选择,mobile-rn 端)
 *
 * 1:1 复刻历史 Uniapp vip_info/index.vue 行 6/127 BottomPopup 组件:
 * 每档:名称 + 价格 + 时长 + 选中态(单选) + 底部确认按钮。
 * 无分割线(gap 间距),圆角走 rnRadius 档。
 *
 * 2026-12-12 收编:此前是自绘「AppModal slide + 遮罩 + sheet + 自写标题栏 + × 字符关闭钮」的
 * 第二套底部弹层。现委托 BottomPops 承载(抓手/遮罩/300ms 滑入/下拉关闭/高度封顶一条出口),
 * 关闭钮用底座 lucide X(原 × 字符已删),确认按钮改走 sheetButton 唯一档。
 * 视觉差异:标题/副标题由件内 20px padding 改为底座统一标题栏 + 内容区,与其余弹层同脸。
 */
import { useState } from 'react'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { tokens } from '../theme/active-tokens'
import type { VipLevelItem2 } from '@ihui/rn-app'
import { useI18n, t as tStatic } from '../i18n'
import { Tappable } from '@ihui/ui-native'
import { formatPrice } from '@ihui/shared/utils/format'

export interface BottomPopupProps {
  visible: boolean
  onClose: () => void
  levels: VipLevelItem2[]
  onConfirm: (levelId: string) => void
}

const SUBTITLE_FONT_SIZE = rnType.bodySm.size

const LEVEL_ITEM_PADDING = rnSpacing['md-loose']
const LEVEL_ITEM_GAP = rnSpacing['sm-loose']
const LEVEL_NAME_FONT_SIZE = rnType.strong.size
const LEVEL_META_FONT_SIZE = rnType.label.size
const LEVEL_PRICE_FONT_SIZE = rnType.subtitle.size

const ACTION_MARGIN_TOP = rnSpacing.md

export function BottomPopup({ visible, onClose, levels, onConfirm }: BottomPopupProps) {
  const { t } = useI18n()
  const [selectedId, setSelectedId] = useState<string>('')

  const handleConfirm = () => {
    if (!selectedId) return
    onConfirm(selectedId)
    setSelectedId('')
  }

  const handleClose = () => {
    setSelectedId('')
    onClose()
  }

  return (
    <BottomPops
      visible={visible}
      onClose={handleClose}
      title={tStatic('uiText.selectMembershipTier')}
    >
      <Text style={styles.subtitle}>{tStatic('uiText.selectTierThenActivate')}</Text>

      <View style={styles.levelsContent}>
        {levels.length === 0 ? (
          <Empty
            bare
            bareSize="bodySm"
            bareTone="medium"
            barePadding="xl"
            text={tStatic('uiText.noTiersAvailable')}
          />
        ) : (
          levels.map((level) => {
            const selected = selectedId === level.id
            const isPermanent = level.durationDays >= 3650
            const meta = isPermanent
              ? t('vip.permanentOnce')
              : `${level.durationDays} ${tStatic('uiText.daysAndLevel')}${level.levelValue}`
            return (
              // 档位行带底色/圆角/描边 —— 属"整盒下移"那一档:外层裸 Pressable 只承接点击与
              // 无障碍语义,盒子(含选中态与按压态)整体下移到子 View 的数组形态上,再用撑满档
              // 把原来由父级 stretch 给出的整行宽还给盒子。留外层会把描边挤到 padding 内圈。
              <Tappable
                key={level.id}
                onPress={() => setSelectedId(level.id)}
                accessibilityRole="button"
                accessibilityLabel={t('bottomPopup.selectLevel', { name: level.levelName })}
                accessibilityState={{ selected }}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.levelItemFace,
                      styles.levelItem,
                      selected ? styles.levelItemSelected : null,
                      pressed ? styles.levelItemPressed : null,
                    ]}
                  >
                    <View style={styles.levelInfo}>
                      <Text style={styles.levelName} numberOfLines={1}>
                        {level.levelName}
                      </Text>
                      <Text
                        style={[styles.levelMeta, scaleText(styles.levelMeta)]}
                        allowFontScaling={false}
                      >
                        {meta}
                      </Text>
                    </View>
                    <Text
                      style={[styles.levelPrice, scaleText(styles.levelPrice)]}
                      allowFontScaling={false}
                    >
                      ¥{formatPrice(level.price)}
                    </Text>
                  </View>
                )}
              </Tappable>
            )
          })
        )}
      </View>

      {/* 确认按钮:盒子(含禁用态)落在静态 style 数组上,按压态只把透明度落到子 View。 */}
      <View style={[sheetButton.row, styles.actionRow]}>
        <Tappable
          style={[
            sheetButton.base,
            sheetButton.primary,
            !selectedId ? styles.confirmDisabled : null,
          ]}
          onPress={handleConfirm}
          disabled={!selectedId}
          accessibilityRole="button"
          accessibilityLabel={t('vipScreen.subscribe')}
        >
          {({ pressed }) => (
            <View style={pressed ? sheetButton.pressDim : null}>
              <Text style={sheetButton.primaryText}>{t('vipScreen.subscribe')}</Text>
            </View>
          )}
        </Tappable>
      </View>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  subtitle: {
    marginTop: rnSpacing.xs,
    fontSize: SUBTITLE_FONT_SIZE,
    lineHeight: SUBTITLE_FONT_SIZE + 4,
    color: tokens.text.secondary,
  } as TextStyle,
  levelsContent: {
    marginTop: rnSpacing['md-loose'],
    gap: LEVEL_ITEM_GAP,
  } as ViewStyle,
  // 下移到子 View 的盒子用这两档取回原来由父级 stretch 给出的整行宽;不是新的尺寸档。
  levelItemFace: { width: '100%' } as ViewStyle,
  levelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    padding: LEVEL_ITEM_PADDING,
    borderWidth: 1,
    borderColor: 'transparent',
  } as ViewStyle,
  levelItemSelected: {
    backgroundColor: tokens.surface.muted,
    borderColor: tokens.brandAccent.deep,
  } as ViewStyle,
  levelItemPressed: {
    opacity: 0.6,
  } as ViewStyle,
  levelInfo: {
    flex: 1,
    marginRight: rnSpacing.md,
  } as ViewStyle,
  levelName: {
    fontSize: LEVEL_NAME_FONT_SIZE,
    lineHeight: LEVEL_NAME_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  levelMeta: {
    marginTop: rnSpacing.xs,
    fontSize: LEVEL_META_FONT_SIZE,
    lineHeight: LEVEL_META_FONT_SIZE + 2,
    color: tokens.text.secondary,
  } as TextStyle,
  levelPrice: {
    fontSize: LEVEL_PRICE_FONT_SIZE,
    lineHeight: LEVEL_PRICE_FONT_SIZE + 2,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.brandAccent.deep,
  } as TextStyle,
  actionRow: {
    marginTop: ACTION_MARGIN_TOP,
  } as ViewStyle,
  confirmDisabled: {
    opacity: 0.4,
  } as ViewStyle,
})

export default BottomPopup
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
