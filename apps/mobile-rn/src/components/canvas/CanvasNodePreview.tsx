// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { getTokens } from '@ihui/rn-app'
import { rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { aiPanelPreviewKindOf } from '@ihui/shared/canvas'
import type { CanvasAiPanelPreviewKind } from '@ihui/shared/canvas'

type AppTokens = ReturnType<typeof getTokens>

function PreviewRow({
  tk,
  toneHex,
  checked,
}: {
  tk: AppTokens
  toneHex: string
  checked: boolean
}) {
  return (
    <View style={styles.row}>
      <View style={[styles.marker, { backgroundColor: checked ? toneHex : tk.line.divider }]} />
      <View
        style={[
          styles.line,
          { backgroundColor: checked ? tk.line.containerStrong : tk.line.divider },
        ]}
      />
    </View>
  )
}

/**
 * RN 节点卡片总览轻量示意:与 Web 共用 aiPanelPreviewKindOf 映射,
 * 只用基础 View 画抽象骨架,不挂载真实业务组件。
 */
export function CanvasNodePreview({
  type,
  toneHex,
  tk,
}: {
  type: string
  toneHex: string
  tk: AppTokens
}) {
  const kind: CanvasAiPanelPreviewKind = aiPanelPreviewKindOf(
    type.startsWith('ai-panel:') ? type.slice('ai-panel:'.length) : '',
  )
  return (
    <View style={[styles.previewStage, { backgroundColor: tk.surface.muted }]}>
      {kind === 'chat' ? (
        <View style={[styles.chatPanel, { backgroundColor: tk.surface.card }]}>
          <View style={styles.chatRow}>
            <View style={[styles.chatAvatar, { backgroundColor: `${toneHex}26` }]} />
            <View style={styles.chatLines}>
              <View style={[styles.chatLineWide, { backgroundColor: tk.line.divider }]} />
              <View style={[styles.chatLineMid, { backgroundColor: tk.line.divider }]} />
            </View>
          </View>
          <View style={styles.chatUserRow}>
            <View style={[styles.chatUserBubble, { backgroundColor: `${toneHex}26` }]}>
              <View style={[styles.line, { backgroundColor: `${toneHex}73` }]} />
              <View style={[styles.lineShort, { backgroundColor: `${toneHex}4D` }]} />
            </View>
          </View>
          <View style={styles.chatRow}>
            <View style={[styles.chatAvatar, { backgroundColor: `${toneHex}26` }]} />
            <View style={styles.chatLines}>
              <View style={[styles.chatLineWide, { backgroundColor: tk.line.divider }]} />
              <View style={[styles.chatLineShort, { backgroundColor: tk.line.divider }]} />
            </View>
          </View>
          <View style={[styles.chatInput, { backgroundColor: tk.surface.muted }]}>
            <View style={[styles.chatInputBox, { backgroundColor: tk.surface.card }]} />
            <View style={[styles.chatSend, { backgroundColor: toneHex }]} />
          </View>
        </View>
      ) : kind === 'goal' ? (
        <View style={[styles.goal, { backgroundColor: tk.surface.card }]}>
          <Svg width={56} height={56} viewBox="0 0 56 56">
            <Circle cx="28" cy="28" r="22" fill={toneHex} fillOpacity={0.15} />
            <Circle cx="28" cy="28" r="14" fill={toneHex} fillOpacity={0.28} />
            <Circle cx="28" cy="28" r="6" fill={toneHex} />
          </Svg>
          <View style={styles.goalLines}>
            <View style={[styles.line, { backgroundColor: tk.line.divider }]} />
            <View style={[styles.lineShort, { backgroundColor: tk.line.divider }]} />
          </View>
        </View>
      ) : kind === 'team' ? (
        <View style={styles.grid}>
          {[0, 1, 2, 3].map((item) => (
            <View key={item} style={[styles.tile, { backgroundColor: tk.surface.card }]}>
              <View style={[styles.tileDot, { backgroundColor: toneHex }]} />
              <View style={[styles.tileLine, { backgroundColor: tk.line.divider }]} />
            </View>
          ))}
        </View>
      ) : kind === 'bars' ? (
        <View style={styles.bars}>
          {[14, 9, 18, 12, 22, 10, 16].map((height, index) => (
            <View
              key={height}
              style={[
                styles.bar,
                { height, backgroundColor: index === 4 ? toneHex : tk.line.divider },
              ]}
            />
          ))}
        </View>
      ) : kind === 'graph' ? (
        <Svg width="100%" height="100%" viewBox="0 0 100 44" style={styles.graph}>
          <Path
            d="M12 24 L34 12 L58 20 L78 32 L92 16"
            stroke={tk.line.divider}
            strokeWidth={1.5}
            fill="none"
          />
          <Circle cx={12} cy={24} r={5} fill={toneHex} fillOpacity={0.85} />
          <Circle cx={34} cy={12} r={6} fill={toneHex} fillOpacity={0.22} />
          <Circle cx={58} cy={20} r={5} fill={toneHex} fillOpacity={0.7} />
          <Circle cx={78} cy={32} r={4} fill={toneHex} fillOpacity={0.45} />
          <Circle cx={92} cy={16} r={5} fill={toneHex} fillOpacity={0.22} />
        </Svg>
      ) : kind === 'docs' ? (
        <View style={styles.docs}>
          <View style={[styles.docCard, { backgroundColor: tk.surface.card }]}>
            <View style={styles.docHeadRow}>
              <View style={[styles.docHead, { backgroundColor: `${toneHex}26` }]} />
              <View style={[styles.lineShort, { backgroundColor: tk.line.divider }]} />
            </View>
            <View style={[styles.line, { backgroundColor: tk.line.divider }]} />
            <View style={[styles.lineShort, { backgroundColor: tk.line.divider }]} />
          </View>
          <View style={styles.docPills}>
            {[48, 36, 28].map((width) => (
              <View
                key={width}
                style={[styles.docPill, { width, backgroundColor: tk.surface.card }]}
              />
            ))}
          </View>
        </View>
      ) : kind === 'board' ? (
        <View style={styles.board}>
          {[2, 3, 2].map((cardCount, column) => (
            <View key={column} style={[styles.boardCol, { backgroundColor: tk.surface.card }]}>
              <View style={styles.boardHeadRow}>
                <View
                  style={[
                    styles.boardDot,
                    { backgroundColor: column === 1 ? toneHex : tk.line.divider },
                  ]}
                />
                <View style={[styles.boardHead, { backgroundColor: tk.line.divider }]} />
              </View>
              <View style={styles.boardCards}>
                {Array.from({ length: cardCount }).map((_, card) => {
                  const highlight = column === 1 && card === 0
                  return (
                    <View
                      key={card}
                      style={[
                        styles.boardCard,
                        {
                          backgroundColor: highlight ? `${toneHex}26` : tk.surface.muted,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.boardCardLine,
                          {
                            backgroundColor: highlight ? `${toneHex}8C` : tk.line.divider,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.boardCardLineShort,
                          {
                            backgroundColor: highlight ? `${toneHex}59` : tk.line.divider,
                          },
                        ]}
                      />
                    </View>
                  )
                })}
              </View>
            </View>
          ))}
        </View>
      ) : kind === 'progress' ? (
        <View style={[styles.progressPanel, { backgroundColor: tk.surface.card }]}>
          <View style={styles.progressHead}>
            <View style={[styles.lineShort, { backgroundColor: tk.line.divider }]} />
            <View style={[styles.progressBadge, { backgroundColor: toneHex }]} />
          </View>
          <View style={styles.progressSegments}>
            {[0, 1, 2, 3, 4].map((segment) => (
              <View
                key={segment}
                style={[
                  styles.progressSegment,
                  { backgroundColor: segment < 3 ? toneHex : tk.surface.muted },
                ]}
              />
            ))}
          </View>
          <View style={[styles.line, { backgroundColor: tk.line.divider }]} />
          <View style={[styles.lineShort, { backgroundColor: tk.line.divider }]} />
        </View>
      ) : kind === 'timeline' ? (
        <View style={[styles.timeline, { backgroundColor: tk.surface.card }]}>
          <View style={[styles.timelineRail, {}]} />
          {[0, 1, 2].map((item) => (
            <View key={item} style={styles.timelineRow}>
              <View
                style={[
                  styles.timelineDot,
                  { backgroundColor: item === 0 ? toneHex : tk.line.divider },
                ]}
              />
              <View
                style={[
                  item === 1 ? styles.lineShort : styles.timelineLine,
                  { backgroundColor: item === 0 ? tk.line.containerStrong : tk.line.divider },
                ]}
              />
              <View style={[styles.timelineTag, { backgroundColor: toneHex, opacity: 0.16 }]} />
            </View>
          ))}
        </View>
      ) : kind === 'stack' ? (
        <View style={styles.stack}>
          {[0, 1, 2].map((item) => (
            <View
              key={item}
              style={[
                styles.stackCard,
                { backgroundColor: tk.surface.card },
                item === 0 ? styles.stackCardBack : item === 1 ? styles.stackCardMid : null,
              ]}
            >
              <View
                style={[
                  styles.stackIcon,
                  { backgroundColor: item === 2 ? toneHex : tk.surface.muted, opacity: 0.3 },
                ]}
              />
              <View style={styles.stackLines}>
                <View style={[styles.lineShort, { backgroundColor: tk.line.divider }]} />
                <View style={[styles.line, { backgroundColor: tk.line.divider }]} />
              </View>
            </View>
          ))}
        </View>
      ) : kind === 'steps' ? (
        <View style={styles.stepsWrap}>
          <View style={[styles.panel, { backgroundColor: tk.surface.card }]}>
            <PreviewRow tk={tk} toneHex={toneHex} checked />
            <PreviewRow tk={tk} toneHex={toneHex} checked />
            <PreviewRow tk={tk} toneHex={toneHex} checked={false} />
          </View>
          <View style={styles.stepsProgress}>
            <View style={[styles.stepsBar, { backgroundColor: tk.surface.card }]}>
              <View style={[styles.stepsBarFill, { width: '64%', backgroundColor: toneHex }]} />
            </View>
            <View style={[styles.stepsBarTail, { backgroundColor: tk.surface.card }]} />
          </View>
        </View>
      ) : (
        <View style={[styles.panel, { backgroundColor: tk.surface.card }]}>
          <PreviewRow tk={tk} toneHex={toneHex} checked />
          <PreviewRow tk={tk} toneHex={toneHex} checked={false} />
          <PreviewRow tk={tk} toneHex={toneHex} checked={false} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  previewStage: {
    flex: 1,
    minHeight: rnSpacing['2xs'] * 36,
    borderRadius: rnRadiusFor.control,
    padding: rnSpacing.sm,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  panel: {
    gap: rnSpacing.xs,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  chatPanel: {
    flex: 1,
    gap: rnSpacing.sm,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing.sm,
  },
  chatAvatar: {
    width: rnSpacing.xl,
    height: rnSpacing.xl,
    borderRadius: rnRadiusFor.control,
  },
  chatLines: {
    flex: 1,
    gap: rnSpacing.xs,
    paddingTop: rnSpacing.xs,
  },
  chatLineWide: {
    width: '80%',
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  chatLineMid: {
    width: '56%',
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  chatLineShort: {
    width: '44%',
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  chatUserRow: {
    alignItems: 'flex-end',
  },
  chatUserBubble: {
    width: '62%',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
  },
  chatInput: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    padding: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
  },
  chatInputBox: {
    flex: 1,
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.tiny,
  },
  chatSend: {
    width: rnSpacing.lg,
    height: rnSpacing.lg,
    borderRadius: rnRadiusFor.tiny,
  },
  stepsWrap: {
    flex: 1,
    justifyContent: 'center',
    gap: rnSpacing.sm,
  },
  stepsProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.xs,
  },
  stepsBar: {
    flex: 1,
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
    overflow: 'hidden',
  },
  stepsBarFill: {
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  stepsBarTail: {
    width: rnSpacing['2xl'],
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  marker: {
    width: rnSpacing.sm,
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.tiny,
  },
  line: {
    flex: 1,
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  lineShort: {
    width: '65%',
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  grid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
  },
  goal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  goalLines: {
    flex: 1,
    gap: rnSpacing.sm,
  },
  tile: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    padding: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
  },
  tileDot: {
    width: rnSpacing.sm,
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.tiny,
  },
  tileLine: {
    flex: 1,
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: rnSpacing.xs,
  },
  bar: {
    flex: 1,
    borderRadius: rnRadiusFor.tiny,
  },
  graph: {
    flex: 1,
    minHeight: rnSpacing['2xs'] * 22,
    width: '100%',
  },
  docs: {
    flex: 1,
    justifyContent: 'center',
    gap: rnSpacing.sm,
  },
  docHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  docPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  docPill: {
    height: rnSpacing['md-loose'],
    borderRadius: rnRadiusFor.control,
  },
  board: {
    flex: 1,
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
  boardCol: {
    flex: 1,
    gap: rnSpacing.xs,
    padding: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
  },
  boardHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  boardDot: {
    width: rnSpacing['xs-loose'],
    height: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.tiny,
  },
  boardHead: {
    flex: 1,
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  boardCards: {
    flex: 1,
    gap: rnSpacing.xs,
  },
  boardCard: {
    flex: 1,
    minHeight: rnSpacing.sm,
    justifyContent: 'center',
    gap: rnSpacing['2xs'] + rnSpacing['2xs'] / 2, // spacing-role-exempt: 画布节点迷你预览线距 3dp，由 2xs 档令牌组合，非页面布局间距
    paddingHorizontal: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.tiny,
  },
  boardCardLine: {
    width: '75%',
    height: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.tiny,
  },
  boardCardLineShort: {
    width: '50%',
    height: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.tiny,
  },
  progressPanel: {
    gap: rnSpacing.sm,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  progressBadge: {
    width: rnSpacing['2xl'],
    height: rnSpacing.xs,
    opacity: 0.3,
    borderRadius: rnRadiusFor.tiny,
  },
  progressSegments: {
    flexDirection: 'row',
    gap: rnSpacing['xs-loose'],
  },
  progressSegment: {
    flex: 1,
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.tiny,
  },
  timeline: {
    flex: 1,
    justifyContent: 'center',
    gap: rnSpacing.sm,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  timelineRail: {
    position: 'absolute',
    left: rnSpacing.md,
    top: rnSpacing.md,
    bottom: rnSpacing.md,
    width: rnSpacing['2xs'] / 2,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  timelineDot: {
    width: rnSpacing.sm,
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.full,
  },
  timelineLine: {
    flex: 1,
    height: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
  },
  timelineTag: {
    width: rnSpacing['2xl'],
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.tiny,
  },
  stack: {
    flex: 1,
    justifyContent: 'center',
    gap: rnSpacing.xs,
  },
  stackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  stackCardBack: {
    marginLeft: rnSpacing.lg,
    opacity: 0.6,
  },
  stackCardMid: {
    marginLeft: rnSpacing.sm,
    opacity: 0.8,
  },
  stackIcon: {
    width: rnSpacing['md-loose'],
    height: rnSpacing['md-loose'],
    borderRadius: rnRadiusFor.tiny,
  },
  stackLines: {
    flex: 1,
    gap: rnSpacing.xs,
  },
  docCard: {
    flex: 1,
    justifyContent: 'center',
    gap: rnSpacing.xs,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  docHead: {
    width: rnSpacing.lg,
    height: rnSpacing.lg,
    borderRadius: rnRadiusFor.control,
  },
})
