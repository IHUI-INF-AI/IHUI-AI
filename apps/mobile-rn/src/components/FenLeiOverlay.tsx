// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FenLeiOverlay 赛道分类弹层 (mobile-rn 端)
 *
 * 对齐历史项目 Uniapp tools/index.vue tagWrapShow 弹层(s_t_b):
 * - NavBar"分类"按钮触发,弹层紧贴顶部(nav-click → handleFenLeiClick → tagWrapShow = true)。
 * - 结构:顶部标题"分类"(tag-head:紫色居中加粗) + 赛道横向按钮行(ScrollTitle informationList=agentCategory,
 *   首项"全公司" id='') + 分类网格(fenlei_btn_list_overlay:agentMainCategory,首项"全部" id='') + 确定按钮。
 * - 两层均为单选(对齐 fenlei_active 单选数组 / agentCategory_active 单值),确定后回调刷新智能体列表。
 * - 半透明遮罩(对齐 .mask rgba(0,0,0,0.5)),点击遮罩关闭。
 * - 类型零 any;颜色走 theme/active-tokens 的主题 token。
 */
import { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { AgentCategoryItem } from '@ihui/api-client'
import { CategoryInlineBar, type CategoryItem } from '@ihui/rn-app'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnCssLight } from '@ihui/design-tokens'
import { useI18n } from '../i18n'

/** 面板自身留白(与状态栏避让无关,单列以免和 `insets.top` 混成一个数) */
const PANEL_PADDING_TOP = 12

export interface FenLeiOverlayProps {
  visible: boolean
  onClose: () => void
  /** 赛道列表(agentCategory,首项"全公司" id='';对应接口参数 agentCategory) */
  trackCategories: ReadonlyArray<AgentCategoryItem>
  /** 分类列表(agentMainCategory,首项"全部" id='';对应接口参数 agentMainCategory) */
  mainCategories: ReadonlyArray<AgentCategoryItem>
  /** 当前选中赛道 id(空串 = 全公司) */
  selectedTrackId: string
  /** 当前选中分类 id(空串 = 全部) */
  selectedMainId: string
  /** 确定回调:携带两层选中 id,由调用方刷新智能体列表(对齐 uniapp home() 重载) */
  onConfirm: (trackId: string, mainId: string) => void
}

export function FenLeiOverlay({
  visible,
  onClose,
  trackCategories,
  mainCategories,
  selectedTrackId,
  selectedMainId,
  onConfirm,
}: FenLeiOverlayProps): React.JSX.Element {
  const { t } = useI18n()
  // 弹层内临时选中态(对齐 uniapp fenlei_active / agentCategory_active,确定时才提交)
  const [tempTrackId, setTempTrackId] = useState(selectedTrackId)
  const [tempMainId, setTempMainId] = useState(selectedMainId)
  const insets = useSafeAreaInsets()

  // 每次打开时同步外部已生效的选中态(对齐 uniapp 重复打开保留上次选择)
  useEffect(() => {
    if (visible) {
      setTempTrackId(selectedTrackId)
      setTempMainId(selectedMainId)
    }
  }, [visible, selectedTrackId, selectedMainId])

  const { resolvedTheme } = useTheme()
  const trackItems = useMemo<CategoryItem[]>(
    () => trackCategories.map((item) => ({ id: item.id, label: item.name })),
    [trackCategories],
  )
  const mainItems = useMemo<CategoryItem[]>(
    () => mainCategories.map((item) => ({ id: item.id, label: item.name })),
    [mainCategories],
  )

  const handleConfirm = (): void => {
    onConfirm(tempTrackId, tempMainId)
    onClose()
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        {/* 遮罩(对齐 uniapp .mask rgba(0,0,0,0.5),点击关闭) */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t('fenlei.closeOverlay')}
        />
        {/* 弹层面板:顶部对齐(对齐 uniapp s_t_b 紧贴导航栏下方下拉)。
         *  顶距必须自己加 `insets.top`:`statusBarTranslucent` 让本 Modal 的窗口铺满整屏,
         *  而 Modal 渲染在 App.tsx `<SafeAreaView edges={['top']}>` 那一单点之外(守门 97),
         *  不自己避让就会把首行选项压进状态栏带(真机实测 68px = 34dp,芯片曾落在 y=10..74)。 */}
        <View style={[styles.panel, { paddingTop: insets.top + PANEL_PADDING_TOP }]}>
          {/* 顶部标题(对齐 uniapp tag-head:紫色居中加粗) */}
          <Text style={styles.headTitle}>{t('helpDetail.category')}</Text>
          {/* 赛道横向单选条(统一分类栏;原 ScrollTitle informationList=agentCategory) */}
          <CategoryInlineBar
            items={trackItems}
            selectedId={tempTrackId}
            onSelect={setTempTrackId}
            colorScheme={resolvedTheme}
            contentPaddingHorizontal={0}
            testID="fenlei-track-bar"
          />
          {/* 分类横向单选条(统一分类栏;原 fenlei_btn_list_overlay 换行网格) */}
          <CategoryInlineBar
            items={mainItems}
            selectedId={tempMainId}
            onSelect={setTempMainId}
            colorScheme={resolvedTheme}
            contentPaddingHorizontal={0}
            testID="fenlei-main-bar"
          />
          {/* 确定按钮(任务要求:选中后确定提交并刷新列表) */}
          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={handleConfirm}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('common.confirm')}
          >
            <Text style={styles.confirmText}>{t('aigcCover.confirmBtn')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: rnCssLight.black50,
    justifyContent: 'flex-start',
  },
  // 面板:顶部下拉全宽(对齐 uniapp s_t_b fixed top + 白底 + 底部边框)
  panel: {
    width: '100%',
    backgroundColor: tokens.surface.card,
    borderBottomLeftRadius: rnRadius.xl,
    borderBottomRightRadius: rnRadius.xl,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: rnSpacing.md,
    // paddingTop 由组件内联注入 `insets.top + PANEL_PADDING_TOP`(见 Modal 处注释),此处不留常量档
    paddingBottom: rnSpacing['md-loose'],
    gap: rnSpacing['sm-loose'],
  },
  // 标题(对齐 uniapp tag-head:36rpx≈18sp 紫色 #865EFF 加粗居中)
  headTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.brandAccent.deep,
    textAlign: 'center',
    marginBottom: rnSpacing['sm-loose'],
  },
  // 确定按钮(品牌色胶囊)
  confirmBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rnSpacing['sm-loose'],
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
  },
  confirmText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
