// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」工作台抽屉（2026-12-31 Q4-01）。
 *
 * 七个页签收拢此前只能通过对话调用的能力：工作台智能体、自定义角色、项目与运维、
 * 公司待办、运行、定义注册表、工具包（list/search/schema/call）。数据与动作都在各页签自己的 hook 内，壳子只负责切页与关闭。
 */
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button, CloseButton, Tappable } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import type { MasterRequest } from './master-chat-types'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { MasterOpsAgentsTab } from './master-ops-agents-tab'
import { MasterOpsRolesTab } from './master-ops-roles-tab'
import { MasterOpsProjectsTab } from './master-ops-projects-tab'
import { MasterOpsTodosTab } from './master-ops-todos-tab'
import { MasterOpsRunsTab } from './master-ops-runs-tab'
import { MasterOpsRegistryTab } from './master-ops-registry-tab'
import { MasterOpsToolsTab } from './master-ops-tools-tab'

type Styles = ReturnType<typeof createMasterStyles>
type TabKey = 'agents' | 'roles' | 'projects' | 'todos' | 'runs' | 'registry' | 'tools'

export function MasterOpsHubSheet({
  visible,
  onClose,
  request,
  styles,
}: {
  visible: boolean
  onClose: () => void
  request: MasterRequest
  tk: AppThemeTokens
  mode: 'light' | 'dark'
  styles: Styles
}) {
  const t = useMasterT()
  const [tab, setTab] = useState<TabKey>('agents')
  if (!visible) return null
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'agents', label: t('master.opsHub.tabs.agents') },
    { key: 'roles', label: t('master.opsHub.tabs.roles') },
    { key: 'projects', label: t('master.opsHub.tabs.projects') },
    { key: 'todos', label: t('master.opsHub.tabs.todos') },
    { key: 'runs', label: t('master.opsHub.tabs.runs') },
    { key: 'registry', label: t('master.opsHub.tabs.registry') },
    { key: 'tools', label: t('master.opsHub.tabs.tools') },
  ]
  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.opsHub.closeA11y')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{t('master.opsHub.title')}</Text>
          <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: rnSpacing.xs,
            paddingHorizontal: rnSpacing.md,
            paddingBottom: rnSpacing.sm,
          }}
        >
          {tabs.map((item) => (
            <Button
              key={item.key}
              variant={tab === item.key ? 'secondary' : 'ghost'}
              size="xs"
              onPress={() => setTab(item.key)}
              accessibilityLabel={item.label}
              accessibilityState={{ selected: tab === item.key }}
            >
              <Text style={styles.headerActionText}>{item.label}</Text>
            </Button>
          ))}
        </View>
        <View style={{ flex: 1, minHeight: 0 }}>
          {tab === 'agents' ? <MasterOpsAgentsTab request={request} styles={styles} /> : null}
          {tab === 'roles' ? <MasterOpsRolesTab request={request} styles={styles} /> : null}
          {tab === 'projects' ? <MasterOpsProjectsTab request={request} styles={styles} /> : null}
          {tab === 'todos' ? <MasterOpsTodosTab request={request} styles={styles} /> : null}
          {tab === 'runs' ? <MasterOpsRunsTab request={request} styles={styles} /> : null}
          {tab === 'registry' ? <MasterOpsRegistryTab request={request} styles={styles} /> : null}
          {tab === 'tools' ? <MasterOpsToolsTab request={request} styles={styles} /> : null}
        </View>
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
