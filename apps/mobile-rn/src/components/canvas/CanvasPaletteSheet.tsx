// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 画布物料库底部面板:节点规格全部来自共享注册表(与 Web 端物料栏同源),
 * 包含 5 类创作节点 + 对话 + 27 个 AI 面板组件,新增组件只改共享注册表即可两端同时出现。
 */
import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Button, Input } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import {
  CANVAS_CAPABILITY_KIND_LABELS,
  groupCanvasNodeSpecs,
  searchCanvasCapabilities,
} from '@ihui/shared/canvas'
import { CanvasSheet, useCanvasSheetStyles } from './CanvasSheet'

interface CanvasPaletteSheetProps {
  onClose: () => void
  onAddNode: (type: string) => void
  /** 从全域能力目录(功能界面/样式/功能动作/AI 面板/物料)一键落节点,与 Web 侧栏同口径 */
  onAddCapability?: (capabilityId: string) => void
  onImportAiPanel: () => void
}

export function CanvasPaletteSheet({
  onClose,
  onAddNode,
  onAddCapability,
  onImportAiPanel,
}: CanvasPaletteSheetProps) {
  const { styles: panelStyles } = useCanvasSheetStyles()
  const groups = useMemo(() => groupCanvasNodeSpecs(), [])
  const [query, setQuery] = useState('')
  const capabilities = useMemo(() => {
    if (!query.trim()) return []
    return searchCanvasCapabilities(query, { limit: 24 })
  }, [query])
  return (
    <CanvasSheet title="添加节点" onClose={onClose}>
      <View style={panelStyles.row}>
        <Button variant="default" size="sm" onPress={onImportAiPanel}>
          导入全部 AI 面板组件
        </Button>
      </View>
      <Text style={panelStyles.hintText}>
        点选节点会添加到当前视野中央;搜索框可按关键词找本项目全部功能界面、画布样式与功能动作。
      </Text>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="搜功能界面/样式/动作,如:课表、紧凑、排版"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {capabilities.length > 0 ? (
        <View style={styles.groupBlock}>
          <Text style={panelStyles.groupTitle}>{`全部能力 · ${capabilities.length}`}</Text>
          <View style={panelStyles.row}>
            {capabilities.map((capability) => (
              <Button
                key={capability.id}
                variant="outline"
                size="sm"
                onPress={() => onAddCapability?.(capability.id)}
              >
                {`${CANVAS_CAPABILITY_KIND_LABELS[capability.kind]}·${capability.label}`}
              </Button>
            ))}
          </View>
        </View>
      ) : null}
      {groups.map((group) => (
        <View key={group.group} style={styles.groupBlock}>
          <Text style={panelStyles.groupTitle}>{`${group.group} · ${group.specs.length}`}</Text>
          <View style={panelStyles.row}>
            {group.specs.map((spec) => (
              <Button
                key={spec.type}
                variant="outline"
                size="sm"
                onPress={() => onAddNode(spec.type)}
              >
                {spec.label}
              </Button>
            ))}
          </View>
        </View>
      ))}
    </CanvasSheet>
  )
}

const styles = StyleSheet.create({
  groupBlock: {
    gap: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
