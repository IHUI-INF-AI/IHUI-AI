// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「编辑提示词与模型」共享抽屉的字段区（2026-12-10 O76 第二十四刀）。
 *
 * 五个输入行、接调度开关与错误行从抽屉原样抽出，抽屉只留加载态与底部按钮。
 */
import { Check } from 'lucide-react-native'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { MasterAgentDraft } from './use-master-agents'

import { Input } from '@ihui/ui-native'
type MasterStyles = ReturnType<typeof createMasterStyles>
type MasterTokens = ReturnType<typeof getTokens>

export function MasterAgentEditorFields({
  form,
  patch,
  focusedField,
  setFocusedField,
  styles,
  tk,
  error,
}: {
  form: MasterAgentDraft
  patch: <K extends keyof MasterAgentDraft>(key: K, value: MasterAgentDraft[K]) => void
  focusedField: string | null
  setFocusedField: (value: string | null) => void
  styles: MasterStyles
  tk: MasterTokens
  error: string
}) {
  return (
          <ScrollView
            style={styles.editorScroll}
            contentContainerStyle={styles.editorContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.editorLabel}>显示名</Text>
            <Input
              plain
              style={[
                styles.editorInput,
                focusedField === 'displayName' ? styles.inputFocused : null,
              ]}
              value={form.displayName}
              onChangeText={(text) => patch('displayName', text)}
              onFocus={() => setFocusedField('displayName')}
              onBlur={() => setFocusedField(null)}
              placeholder="这个名字会出现在总管和清单里"
              placeholderTextColor={tk.text.secondary}
              accessibilityLabel="显示名"
            />

            <Text style={styles.editorLabel}>一句话描述</Text>
            <Input
              plain
              style={[
                styles.editorInput,
                focusedField === 'description' ? styles.inputFocused : null,
              ]}
              value={form.description}
              onChangeText={(text) => patch('description', text)}
              onFocus={() => setFocusedField('description')}
              onBlur={() => setFocusedField(null)}
              placeholder="它是干什么的（可留空）"
              placeholderTextColor={tk.text.secondary}
              accessibilityLabel="描述"
            />

            <Text style={styles.editorLabel}>系统提示词</Text>
            <Input
              plain
              style={[
                styles.editorInput,
                styles.editorPromptInput,
                focusedField === 'systemPrompt' ? styles.inputFocused : null,
              ]}
              value={form.systemPrompt}
              onChangeText={(text) => patch('systemPrompt', text)}
              onFocus={() => setFocusedField('systemPrompt')}
              onBlur={() => setFocusedField(null)}
              placeholder="告诉它：你是谁、擅长什么、按什么格式交付"
              placeholderTextColor={tk.text.secondary}
              multiline
              textAlignVertical="top"
              accessibilityLabel="系统提示词"
            />

            <Text style={styles.editorLabel}>模型</Text>
            <Input
              plain
              style={[styles.editorInput, focusedField === 'model' ? styles.inputFocused : null]}
              value={form.model}
              onChangeText={(text) => patch('model', text)}
              onFocus={() => setFocusedField('model')}
              onBlur={() => setFocusedField(null)}
              placeholder="留空用默认模型"
              placeholderTextColor={tk.text.secondary}
              autoCapitalize="none"
              accessibilityLabel="模型"
            />

            <Text style={styles.editorLabel}>温度（0 到 2，越大越发散）</Text>
            <Input
              plain
              style={[
                styles.editorInput,
                focusedField === 'temperature' ? styles.inputFocused : null,
              ]}
              value={form.temperature}
              onChangeText={(text) => patch('temperature', text)}
              onFocus={() => setFocusedField('temperature')}
              onBlur={() => setFocusedField(null)}
              placeholder="留空用默认值"
              placeholderTextColor={tk.text.secondary}
              keyboardType="decimal-pad"
              accessibilityLabel="温度"
            />

            <TouchableOpacity
              activeOpacity={0.6}
              style={styles.editorSwitchRow}
              onPress={() => patch('isDispatchable', !form.isDispatchable)}
              accessibilityRole="button"
              accessibilityLabel={form.isDispatchable ? '关闭接调度' : '打开接调度'}
            >
              <View
                style={[
                  styles.editorSwitchBox,
                  form.isDispatchable ? styles.editorSwitchBoxOn : null,
                ]}
              >
                {form.isDispatchable ? <Check size={12} color={tk.brand.ctaForeground} /> : null}
              </View>
              <View style={styles.sessionBody}>
                <Text style={styles.editorSwitchTitle}>接进总管调度</Text>
                <Text style={styles.agentMeta}>
                  打开后总管能直接派活给它；关掉只是停用派发，提示词都保留。
                </Text>
              </View>
            </TouchableOpacity>

            {error ? <Text style={styles.sheetError}>{error}</Text> : null}
          </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
