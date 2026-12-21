// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型 / Agent / 素材选择器共享层（块 5，契约见同目录 CONTRACTS.md）。
 *
 * 零平台 API：不请求模型、Agent、素材数据，不读存储、不弹系统框、不跳路由。
 * 数据由 wrapper 查好后经 props 传入；选择、关闭、打开、删除全部经回调回传。
 *
 * 顺序口径：
 * - models / agents / categories 一律按传入顺序渲染，组件不排序；
 * - materials 仅在给了 activeCategory 时按 category 等值过滤，过滤不改组内顺序。
 */
import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '@ihui/types'

import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { DIALOG_HEIGHT_RATIOS } from '@ihui/ui-native/dialog-geometry'
import { useDialogMaxHeightStyle } from '@ihui/ui-native/use-dialog-height'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { CloseButton, badgeBox, AppImage, AppModal, Button, Radio, Tappable } from '@ihui/ui-native'
export type ChatPickerMode = 'none' | 'model' | 'agent' | 'material'

export interface ChatPickerModel {
  id: string
  name: string
  iconSrc?: string
  badge?: string
}

export interface ChatPickerAgent {
  id: string
  name: string
  description?: string
  iconSrc?: string
}

export interface ChatPickerMaterial {
  id: string
  title: string
  coverSrc?: string
  category: string
  meta?: string
}

export interface ChatPickerCategory {
  key: string
  label: string
}

export interface ChatPickersProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  mode: ChatPickerMode
  models?: readonly ChatPickerModel[]
  activeModelId?: string
  agents?: readonly ChatPickerAgent[]
  activeAgentId?: string
  materials?: readonly ChatPickerMaterial[]
  categories?: readonly ChatPickerCategory[]
  activeCategory?: string

  onClose: () => void
  onModelChange?: (id: string) => void
  onAgentChange?: (id: string) => void
  onCategoryChange?: (key: string) => void
  onMaterialOpen?: (id: string) => void
  onMaterialRemove?: (id: string) => void
}

function titleKeyFor(mode: ChatPickerMode): string {
  switch (mode) {
    case 'model':
      return 'chat.selectModel'
    case 'agent':
      return 'chat.navAgent'
    default:
      return 'common.myCreation'
  }
}

/** 过滤只做等值匹配，保持入参顺序；未给 activeCategory 时不过滤。 */
function filterMaterials(
  materials: readonly ChatPickerMaterial[],
  activeCategory?: string,
): readonly ChatPickerMaterial[] {
  if (!activeCategory) return materials
  return materials.filter((material) => material.category === activeCategory)
}

/** 无图标时的文字占位：取名称首字，不引图标库。 */
function glyphFor(label: string): string {
  return label.trim().slice(0, 1)
}

export function ChatPickers({
  t,
  colorScheme = 'light',
  mode,
  models = [],
  activeModelId,
  agents = [],
  activeAgentId,
  materials = [],
  categories = [],
  activeCategory,
  onClose,
  onModelChange,
  onAgentChange,
  onCategoryChange,
  onMaterialOpen,
  onMaterialRemove,
}: ChatPickersProps) {
  // 弹层高度单一出口(R12):不在样式表里写 Dimensions.get
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall)
  const tokens = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tokens), [tokens])

  if (mode === 'none') return null

  const visibleMaterials = filterMaterials(materials, activeCategory)

  return (
    <AppModal visible variant="fade" onRequestClose={onClose}>
      <Tappable
        feedback={false}
        accessibilityRole="button"
        style={styles.overlay}
        onPress={onClose}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <Tappable
          feedback={false}
          accessibilityRole="button"
          style={[styles.sheet, sheetMaxStyle]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.header}>
            <Text style={styles.title}>{t(titleKeyFor(mode))}</Text>
            <CloseButton
              tone="primary"
              hitSlop={8}
              onPress={onClose}
              accessibilityLabel={t('common.close')}
            />
          </View>

          {mode === 'model' ? (
            <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
              {models.map((model) => {
                const active = model.id === activeModelId
                return (
                  <Tappable
                    key={model.id}
                    style={[styles.row, active ? styles.rowActive : null]}
                    onPress={onModelChange ? () => onModelChange(model.id) : undefined}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    {model.iconSrc ? (
                      <AppImage
                        source={{ uri: model.iconSrc }}
                        style={[styles.icon, active ? styles.iconActive : null]}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.icon,
                          styles.iconFallback,
                          active ? styles.iconActive : null,
                        ]}
                      >
                        <Text style={styles.iconGlyph}>{glyphFor(model.name || model.id)}</Text>
                      </View>
                    )}
                    <View style={styles.rowBody}>
                      <Text
                        style={[styles.rowTitle, active ? styles.rowTitleActive : null]}
                        numberOfLines={1}
                      >
                        {model.name || model.id}
                      </Text>
                      {model.badge ? (
                        <Text style={[styles.badge, active ? styles.badgeActive : null]}>
                          {model.badge}
                        </Text>
                      ) : null}
                    </View>
                  </Tappable>
                )
              })}
            </ScrollView>
          ) : null}

          {mode === 'agent' ? (
            <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
              {agents.map((agent) => {
                const active = agent.id === activeAgentId
                return (
                  <Tappable
                    key={agent.id}
                    style={[styles.row, active ? styles.rowActive : null]}
                    onPress={onAgentChange ? () => onAgentChange(agent.id) : undefined}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    {agent.iconSrc ? (
                      <AppImage
                        source={{ uri: agent.iconSrc }}
                        style={[styles.icon, active ? styles.iconActive : null]}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.icon,
                          styles.iconFallback,
                          active ? styles.iconActive : null,
                        ]}
                      >
                        <Text style={styles.iconGlyph}>{glyphFor(agent.name)}</Text>
                      </View>
                    )}
                    <View style={styles.rowBody}>
                      <Text
                        style={[styles.rowTitle, active ? styles.rowTitleActive : null]}
                        numberOfLines={1}
                      >
                        {agent.name}
                      </Text>
                      {agent.description ? (
                        <Text style={styles.rowDescription} numberOfLines={1}>
                          {agent.description}
                        </Text>
                      ) : null}
                    </View>
                    <Radio checked={active} />
                  </Tappable>
                )
              })}
            </ScrollView>
          ) : null}

          {mode === 'material' ? (
            <View style={styles.materialWrap}>
              {categories.length > 0 ? (
                /* 素材分类菜单统一走 CategoryMenu,顺序仍按传入顺序,不再手搓 chip */
                <CategoryMenu
                  items={categories.map((c) => ({ id: c.key, label: c.label }))}
                  selectedId={activeCategory ?? null}
                  onSelect={onCategoryChange ?? (() => {})}
                  colorScheme={colorScheme}

                  testID="chat-material-category-bar"
                />
              ) : null}

              <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
                {visibleMaterials.map((material) => (
                  <Tappable
                    key={material.id}
                    style={styles.row}
                    onPress={onMaterialOpen ? () => onMaterialOpen(material.id) : undefined}
                    accessibilityRole="button"
                  >
                    {material.coverSrc ? (
                      <AppImage
                        source={{ uri: material.coverSrc }}
                        style={styles.cover}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={[styles.cover, styles.iconFallback]}>
                        <Text style={styles.iconGlyph}>{glyphFor(material.title)}</Text>
                      </View>
                    )}
                    <View style={styles.rowBody}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {material.title}
                      </Text>
                      {material.meta ? (
                        <Text style={styles.rowDescription} numberOfLines={1}>
                          {material.meta}
                        </Text>
                      ) : null}
                    </View>
                    {onMaterialRemove ? (
                      <Button
                        variant="tertiary"
                        size="mini"
                        style={styles.removeButton}
                        onPress={(event) => {
                          event.stopPropagation()
                          onMaterialRemove(material.id)
                        }}
                        accessibilityLabel={t('common.delete')}
                      >
                        <Text style={styles.removeText}>{t('common.delete')}</Text>
                      </Button>
                    ) : null}
                  </Tappable>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </Tappable>
      </Tappable>
    </AppModal>
  )
}

function createStyles(tokens: AppThemeTokens) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: tokens.overlay.modal,
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: undefined, // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall) 叠加
      backgroundColor: tokens.surface.card,
      borderTopLeftRadius: rnRadius.xl,
      borderTopRightRadius: rnRadius.xl,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
    },
    title: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    body: {
      flexGrow: 0,
    },
    bodyContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.lg,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      gap: rnSpacing.sm,
    },
    rowActive: {
      backgroundColor: tokens.surface.muted,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tokens.surface.muted,
    },
    iconFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconActive: {
      backgroundColor: tokens.surface.card,
    },
    iconGlyph: {
      fontSize: ICON_SIZES.sm,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.secondary,
    },
    cover: {
      width: 50,
      height: 50,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tokens.surface.muted,
    },
    rowBody: {
      flex: 1,
      gap: rnSpacing['2xs'],
    },
    rowTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tokens.text.medium,
    },
    rowTitleActive: {
      color: tokens.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    rowDescription: {
      fontSize: rnType.label.size,
      color: tokens.text.medium,
    },
    badge: {
      ...badgeBox,
      alignSelf: 'flex-start',
      backgroundColor: tokens.surface.muted,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tokens.text.medium,
    },
    badgeActive: {
      backgroundColor: tokens.surface.card,
    },
    materialWrap: {
      flexGrow: 0,
    },
    removeButton: {
      paddingHorizontal: rnSpacing.sm,
    },
    removeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tokens.danger.deepText,
    },
  })
}
