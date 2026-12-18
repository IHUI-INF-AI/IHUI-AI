// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D117:斜杠命令面板。容器/视觉走 common/ListDialog(遮罩 + 居中卡 + 标题栏 + 关闭),
// 纯受控渲染:候选由 props 传入,选中只回调,零副作用。

import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ListDialog } from '../common/ListDialog'
import {
  BookOpen,
  CircleHelp,
  Code,
  Cpu,
  Eraser,
  FileText,
  Info,
  Languages,
  MessageSquarePlus,
  Mic,
  Minimize2,
  Newspaper,
  PenLine,
  Target,
} from 'lucide-react-native'
import { tokens, currentRnTheme } from '../../theme/active-tokens'
import { STROKE_WIDTH, ICON_SIZES, rnType, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import type { SlashCommand } from '../../lib/slash-commands'
import { Tappable } from '@ihui/ui-native'
import { EmptyState } from '@ihui/rn-app'

/** 图标名 → 组件(与 SlashCommand.icon 字符串一一对应;未登记的名字不渲染图标) */
const SLASH_ICONS: Record<string, typeof Cpu> = {
  MessageSquarePlus,
  Eraser,
  Cpu,
  CircleHelp,
  Minimize2,
  Info,
  FileText,
  Languages,
  BookOpen,
  Code,
  PenLine,
  Newspaper,
  Mic,
  Target,
}

const styles = StyleSheet.create({
  // ── D117 命令面板内容(遮罩/卡片/标题栏/关闭钮由 common/ListDialog 唯一提供) ──
  queryRow: {
    paddingHorizontal: rnSpacing.lg,
    paddingBottom: rnSpacing.xs,
  },
  queryText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.medium,
  },
  list: {
    flexGrow: 0,
  },
  itemSlot: {
    marginHorizontal: rnSpacing.lg,
    marginBottom: rnSpacing.xs,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.surface.muted,
  },
  itemHighlighted: {
    backgroundColor: tokens.surface.muted,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.selected,
  },
  itemPressed: {
    opacity: 0.6,
  },
  itemTextCol: {
    flex: 1,
    gap: rnSpacing['2xs'],
  },
  itemTitle: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    color: tokens.text.primary,
  },
  itemDesc: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  itemTrigger: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
})

interface SlashCommandPaletteProps {
  /** 弹窗可见性(对齐 AgentSelector visible) */
  visible: boolean
  /** 当前过滤词(输入框文本,面板副标题展示用) */
  query: string
  /** 候选命令(调用方按 matchSlashCommands / resolveSlashCommands 结果给出) */
  commands: readonly SlashCommand[]
  /** i18n 取词(标题与空态走词包,端内零硬编码中文) */
  t: (key: string, params?: Record<string, string | number>) => string
  /** 选中命令回调(对齐 AgentSelector onSelect) */
  onSelect: (cmd: SlashCommand) => void
  /** 关闭弹窗(对齐 AgentSelector onClose) */
  onClose: () => void
}

/**
 * 斜杠命令面板:候选列表(title + description + trigger),第一项高亮,空态「无匹配命令」。
 */
export function SlashCommandPalette({
  visible,
  query,
  commands,
  t,
  onSelect,
  onClose,
}: SlashCommandPaletteProps) {
  if (!visible) return null
  return (
    <ListDialog
      visible={visible}
      onClose={onClose}
      title={t('slashCmd.paletteTitle')}
      closeLabel={t('common.close')}
    >
      {query !== '' ? (
        <View style={styles.queryRow}>
          <Text style={styles.queryText} numberOfLines={1}>
            {query}
          </Text>
        </View>
      ) : null}
      <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
        {commands.length === 0 ? (
          <EmptyState
            colorScheme={currentRnTheme()}
            title={t('slashCmd.paletteEmpty')}
            bare
            bareSize="body"
            bareTone="secondary"
            barePadding="6xl"
          />
        ) : (
          commands.map((cmd, index) => {
            const Icon = cmd.icon === undefined ? undefined : SLASH_ICONS[cmd.icon]
            return (
              // 按压态不写成函数形态的 style(Pressable 被 cssInterop 注册过,函数声明
              // 会被展开成空对象)—— 外层裸 Pressable 只承接点击与无障碍语义,可视盒落子 View。
              <Tappable
                key={cmd.id}
                onPress={() => onSelect(cmd)}
                style={styles.itemSlot}
                accessibilityRole="button"
                accessibilityLabel={cmd.title}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      styles.item,
                      index === 0 ? styles.itemHighlighted : null,
                      pressed ? styles.itemPressed : null,
                    ]}
                  >
                    {Icon === undefined ? null : (
                      <Icon size={ICON_SIZES.lg} color={tokens.text.secondary} />
                    )}
                    <View style={styles.itemTextCol}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {cmd.title}
                      </Text>
                      {cmd.description === undefined ? null : (
                        <Text style={styles.itemDesc} numberOfLines={2}>
                          {cmd.description}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.itemTrigger}>{cmd.trigger}</Text>
                  </View>
                )}
              </Tappable>
            )
          })
        )}
      </ScrollView>
    </ListDialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
