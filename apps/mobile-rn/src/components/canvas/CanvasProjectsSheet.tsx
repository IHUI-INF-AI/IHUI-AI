// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 画布项目列表底部面板:新建普通画布 / AI 面板画布、打开、删除、刷新。
 * 项目数据来自共享 CanvasSyncController,与 Web 端同一账号同一批画布。
 */
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Button, Tappable } from '@ihui/ui-native'
import { EmptyState } from '@ihui/rn-app'
import { rnSpacing } from '@ihui/design-tokens'
import type { CanvasSyncState } from '@ihui/shared/canvas'
import { CanvasSheet, useCanvasSheetStyles } from './CanvasSheet'

interface CanvasProjectsSheetProps {
  sync: CanvasSyncState
  currentProjectId: string | null
  onClose: () => void
  onOpenProject: (id: string) => void | Promise<void>
  onCreateProject: () => void | Promise<void>
  onCreateAiBoard: () => void | Promise<void>
  onDeleteProject: (id: string) => void | Promise<void>
  onRefresh: () => void | Promise<void>
}

export function CanvasProjectsSheet({
  sync,
  currentProjectId,
  onClose,
  onOpenProject,
  onCreateProject,
  onCreateAiBoard,
  onDeleteProject,
  onRefresh,
}: CanvasProjectsSheetProps) {
  const { tk, styles: panelStyles, resolvedTheme } = useCanvasSheetStyles()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  return (
    <CanvasSheet title="我的画布" onClose={onClose}>
      <View style={panelStyles.row}>
        <Button variant="default" size="sm" onPress={() => void onCreateProject()}>
          新建画布
        </Button>
        <Button variant="outline" size="sm" onPress={() => void onCreateAiBoard()}>
          AI 面板画布
        </Button>
        <Button variant="outline" size="sm" onPress={() => void onRefresh()}>
          刷新
        </Button>
      </View>
      <Text style={panelStyles.hintText}>
        画布保存在云端,与 Web 端同一账号实时互通;点开项目即载入节点与连线。
      </Text>
      {sync.loading ? <Text style={panelStyles.hintText}>加载中…</Text> : null}
      {sync.projects.length === 0 ? (
        <EmptyState
          title="还没有云端画布"
          desc="新建一张画布,或直接生成包含全部 AI 面板组件的画布。"
          colorScheme={resolvedTheme}
        />
      ) : (
        sync.projects.map((project) => {
          const isCurrent = project.id === currentProjectId
          return (
            <View key={project.id} style={[panelStyles.listCard, styles.projectRow]}>
              <Tappable
                style={styles.projectMain}
                onPress={() => void onOpenProject(project.id)}
                accessibilityLabel={`打开画布 ${project.title}`}
              >
                <Text style={panelStyles.itemTitle} numberOfLines={1}>
                  {isCurrent ? `${project.title}(当前)` : project.title}
                </Text>
                <Text style={panelStyles.itemMeta}>
                  {`${project.nodeCount} 个节点 · ${project.edgeCount} 条连线 · 版本 ${project.version}`}
                </Text>
              </Tappable>
              <Button
                variant={confirmId === project.id ? 'destructive' : 'outline'}
                size="sm"
                onPress={() => {
                  if (confirmId === project.id) {
                    setConfirmId(null)
                    void onDeleteProject(project.id)
                  } else {
                    setConfirmId(project.id)
                  }
                }}
              >
                {confirmId === project.id ? '确认删除' : '删除'}
              </Button>
            </View>
          )
        })
      )}
      {sync.error ? (
        <View style={[panelStyles.banner, { backgroundColor: tk.surface.card }]}>
          <Text style={panelStyles.bannerText}>{sync.error}</Text>
        </View>
      ) : null}
    </CanvasSheet>
  )
}

const styles = StyleSheet.create({
  projectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  projectMain: {
    flex: 1,
    gap: rnSpacing.xs,
    paddingVertical: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
