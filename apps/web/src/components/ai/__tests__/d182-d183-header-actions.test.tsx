// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
// D182「AI 面板头部 a11y 组名+工作面全屏+门槛态」/ D183「会话头部一键创建 Draft PR」
// 合围证明(2026-09-29 立,对齐竞品 chatSession.headerActions)。
// AISidePanel 体量为仓内之最,仓内惯例(d73-side-panel-pane-mount.test.tsx)不整体挂载,
// 本文件三层合围:
//   行为层:真跑 ai-panel store —— 全屏为会话级开关;persist merge 强制复位:
//           localStorage 旧残留 workAreaFullscreen:true ⇒ rehydrate 后回 false
//           (open/floatMinimized 同被强制,width 用户拖拽偏好仍保留);
//   锚点层:宿主 ai-side-panel.tsx 消费点(头部动作组 role=group+组名 / 全屏按钮双态 aria /
//           门槛隐藏(无会话不渲染,能用才显示) / display:none 让位工作面 + createPortal 退出键 /
//           draft:true 请求体) + API 侧 draft 透传链(schema 可选布尔 + GitHubClient POST body);
//   词包层:aiChat.headerActions 五语言直锁。
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { useAiPanelStore } from '@/stores/ai-panel'
import { cancelCoalescedPersistWrites } from '@/stores/persist-helpers'

function readRepo(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf-8')
}

const host = readRepo('src/components/ai/ai-side-panel.tsx')
const apiRoute = readRepo('../api/src/routes/workspace-ai.ts')
const apiService = readRepo('../api/src/services/workspace-ai-service.ts')

const MESSAGES_ROOT = resolve(process.cwd(), '../../packages/i18n/messages/web')
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

type HeaderActions = Record<string, string>

function readLocale(locale: (typeof LOCALES)[number]): {
  aiChat: { headerActions: HeaderActions }
} {
  return JSON.parse(readFileSync(resolve(MESSAGES_ROOT, `${locale}.json`), 'utf-8')) as {
    aiChat: { headerActions: HeaderActions }
  }
}

describe('D182 行为层:ai-panel store 会话级全屏状态', () => {
  it('初始 workAreaFullscreen=false;setWorkAreaFullscreen(true/false) 真实翻转', () => {
    expect(useAiPanelStore.getState().workAreaFullscreen).toBe(false)
    useAiPanelStore.getState().setWorkAreaFullscreen(true)
    expect(useAiPanelStore.getState().workAreaFullscreen).toBe(true)
    useAiPanelStore.getState().setWorkAreaFullscreen(false)
    expect(useAiPanelStore.getState().workAreaFullscreen).toBe(false)
  })

  it('persist merge 强制会话级复位:localStorage 旧残留 workAreaFullscreen:true ⇒ rehydrate 后回 false', async () => {
    // 清掉前序用例写盘合并队列里的待落盘快照，确保本次 rehydrate 读的是夹具
    cancelCoalescedPersistWrites()
    window.localStorage.setItem(
      'ihui-ai-panel',
      JSON.stringify({
        state: { workAreaFullscreen: true, open: false, floatMinimized: true, width: 401 },
        version: 5,
      }),
    )
    // 2026-12-20 起 open 按当前视口档位收敛：停靠档(≥1280)与浮窗档(640–1279)
    // 默认展开；只有手机全屏抽屉档(<640)默认收起为 FAB，避免整页被盖死。
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
    await useAiPanelStore.persist.rehydrate()
    let s = useAiPanelStore.getState()
    expect(s.workAreaFullscreen).toBe(false)
    expect(s.open).toBe(true)
    expect(s.floatMinimized).toBe(false)
    // merge 只强制会话级键:用户拖拽宽度偏好仍被保留
    expect(s.width).toBe(401)

    // 浮窗档（平板/小窗）刷新后同样保持展开，预水合由 globals.css 首帧直接呈现
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1087 })
    await useAiPanelStore.persist.rehydrate()
    s = useAiPanelStore.getState()
    expect(s.open).toBe(true)
    expect(s.floatMinimized).toBe(false)

    // 手机全屏抽屉档仍默认收起，防止整屏被盖死
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
    await useAiPanelStore.persist.rehydrate()
    s = useAiPanelStore.getState()
    expect(s.open).toBe(false)

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
  })
})

describe('D182 锚点层:头部动作组/全屏按钮/门槛态/portal 退出键都在宿主里', () => {
  it('头部动作组:role=group + 组名(panelGroupButtons)+ data-testid(读屏可报"面板组按钮")', () => {
    expect(host).toContain('role="group"')
    expect(host).toContain("aria-label={tc('headerActions.panelGroupButtons')}")
    expect(host).toContain('data-testid="ai-panel-header-actions-group"')
  })

  it('全屏按钮:进入/退出双态 aria-label + 门槛隐藏(无活动会话=任务未开始时整钮不渲染)', () => {
    expect(host).toContain('data-testid="ai-panel-workspace-fullscreen"')
    expect(host).toContain("tc('headerActions.enterWorkspaceFullscreen')")
    expect(host).toContain("tc('headerActions.exitWorkspaceFullscreen')")
    expect(host).toContain('{!floatMode && !workspaceUnavailable && (')
    expect(host).not.toContain('disabled={workspaceUnavailable}')
    expect(host).toContain('const workspaceUnavailable = !storeConversationId')
  })

  it('全屏态:面板 inline display:none 让位工作面(优先级高于 min-[640px]:block)+ portal 退出按钮挂 #work-area-portal-root', () => {
    expect(host).toContain("{ display: 'none' }")
    expect(host).toContain("import { createPortal } from 'react-dom'")
    expect(host).toContain('createPortal(')
    expect(host).toContain("document.getElementById('work-area-portal-root') ?? document.body")
    expect(host).toContain('data-testid="work-area-fullscreen-exit"')
  })

  it('浮窗窗口三键常驻头部(2026-12-09):收起 / 最大化(还原)/ 最小化 都是直属图标键,不只活在 ⋯ 菜单里', () => {
    expect(host).toContain('data-testid="ai-panel-collapse-button"')
    expect(host).toContain('data-testid="ai-panel-float-maximize"')
    expect(host).toContain('data-testid="ai-panel-minimize-button"')
    expect(host).toContain('aria-pressed={floatMaximized}')
    expect(host).toContain('onClick={handleToggleFloatMaximize}')
  })

  it('浮窗最小高度不再允许矮到 360(实报"这个高度就不合理"):常量 ≥ 520 且与空态完整内容对齐', () => {
    const bucket = readRepo('src/lib/ai-panel-bucket.ts')
    const m = bucket.match(/AI_FLOAT_MIN_HEIGHT = (\d+)/)
    expect(m).not.toBeNull()
    expect(Number(m![1])).toBeGreaterThanOrEqual(520)
  })

  it('浮窗焦点接力:FAB ⇄ 对话框切换不把焦点丢给 body(role=dialog 必须有可聚焦落点)', () => {
    // FAB 展开:先记账再开面板;最小化/关闭统一走 handleMinimize / handleClosePanel
    expect(host).toContain("pendingFocusRef.current = 'panel'")
    expect(host).toContain('onSelect={handleMinimize}')
    expect(host).toContain('onSelect={handleClosePanel}')
    // 对话框容器在浮窗态可程序化聚焦,且不画外圈 focus ring
    // (ref 在停靠态也挂:关闭面板同样卸载子树,滚动位置保持需要在收起前读到容器)
    expect(host).toMatch(/ref=\{panelRootRef\}/)
    expect(host).toMatch(/tabIndex=\{floatMode \? -1 : undefined\}/)
    // 焦点只在目标分支真正渲染出来后才搬(否则下次 effect 再试,避免 focus 落空)
    expect(host).toMatch(
      /pendingFocusRef\.current = null\n\s*el\.focus\(\{ preventScroll: true \}\)/,
    )
  })

  it('浮窗手势:桌面拖拽松手吸边 + 手机下拉收起(只挂 header,不抢消息区滚动)', () => {
    // 吸边:落点统一过纯函数,避免组件内出现第二套边界算法
    // (2026-12-10 起先算 landed 再落库:同一份结果还要用来记"吸附边",不能只写位置)
    expect(host).toMatch(/const landed = snapFloatPosition\(/)
    expect(host).toMatch(/setFloatPosition\(landed\)/)
    // 吸附边记忆:松手后按落点判边并持久化,换窗口宽度仍贴同一条边
    expect(host).toContain('stickyEdgeOfFloat(')
    expect(host).toContain('AI_FLOAT_EDGE_STORAGE_KEY')
    // 左右都是"工作内容区边界"(2026-12-10):左缘不压导航栏、右缘不压右侧内容,
    // 吸附带宽度随屏宽自适应(窄屏不会一碰就吸);FAB 同样走这两个边界
    expect(host).toContain('floatRightBound')
    expect(host).toContain('snapDistanceFor(')
    expect(host).toMatch(
      /clampFabPosition\([\s\S]{0,120}?floatLeftBound,[\s\S]{0,40}?floatRightBound,/,
    )
    // 键盘可达:浮窗标题栏可聚焦,Alt+方向键挪窗(不用鼠标也能摆位置)
    expect(host).toContain('handleFloatKeyDown')
    expect(host).toContain('tabIndex={floatMode && !isMobileSmall ? 0 : undefined}')
    // 下拉手势:move/up/cancel 三路都收(丢失 capture 也不会把面板留在半途)
    expect(host).toContain('handleSheetSwipeStart')
    expect(host).toContain('handleSheetSwipeMove')
    expect(host).toContain(
      'onPointerCancel={isMobileSmall && floatMode ? handleSheetSwipeEnd : undefined}',
    )
    // 手势期间直接写 DOM transform,不得走 state 每帧重渲染(流式消息会一起掉帧)
    expect(host).toContain('el.style.transform = `translate3d(0, ${dy}px, 0)`')
  })

  it('Portal 事件守卫:菜单项按下不得被 header 手势抢指针(setPointerCapture 会让点击失效)', () => {
    // Radix 菜单 Portal 到 body,但 React 事件仍沿 React 树冒泡到 header。
    // 若 header 在 pointerdown 时 setPointerCapture,pointerup/click 会被重定向到 header,
    // 菜单项 onSelect 永不触发(2026-11-11 实测「点最小化没反应」)。
    // 三个 header 手势入口都必须先确认按下目标是自身 DOM 内的节点。
    const guards =
      host.match(/if \(!e\.currentTarget\.contains\(e\.target as Node\)\) return/g) ?? []
    expect(guards.length).toBeGreaterThanOrEqual(3) // 窗口拖拽 / 浮窗拖拽 / 手机下拉
    // 浮窗拖拽的空白区判定统一走共享词表(菜单项是 div,[role=menuitem] 必须被排除)
    expect(host).toContain('isDraggableBlankArea(target, \'[role="separator"]\')')
  })

  it('FAB 拖拽:最小化图标可拖动(独立坐标 + 松手吸边 + 拖后不误触展开)', () => {
    // 用户反馈「最小化后的图标拖不动」:FAB 必须挂 pointerdown 拖拽入口
    expect(host).toContain('onPointerDown={handleFabDragStart}')
    // 位置独立记账:复用 floatPosition 会被浮窗 360 宽度钳死,拖到右半屏「拖不动」
    expect(host).toContain('setFloatFabPosition(')
    // 收尾统一吸边,且松手补发的 click 不能把面板弹开
    expect(host).toMatch(/snapFabPosition\(/)
    expect(host).toContain('fabClickSinkRef.current')
    // 图标独立坐标跨「展开/最小化」保留:清掉会在下次最小化时回落到面板左下角,
    // 被浮窗 360 宽度拉回左侧(拖到右缘再展开了又弹回来)。作废点只有两处:
    // 重新拖面板(handleFloatDragStart)与 ⋯ 菜单的「重置窗口大小」(2026-12-09 新增)。
    expect((host.match(/setFloatFabPosition\(null\)/g) ?? []).length).toBe(2)
    // 窗口从 3000 放宽到 6000:2026-12-10 起手处多了"左界现测 + 回写"约 10 行,
    // setFloatFabPosition(null) 仍在本函数内、仍在越过阈值的那一刻被执行。
    expect(host).toMatch(/handleFloatDragStart[\s\S]{0,6000}?setFloatFabPosition\(null\)/)
    expect(host).toMatch(/handleResetFloatWindow[\s\S]{0,600}?setFloatFabPosition\(null\)/)
  })

  it('窗口交互 2.0:双击标题栏最大化/还原 + 重置窗口入口', () => {
    // header 有稳定 testid,双击空白区切换最大化(桌面窗口惯例)
    expect(host).toContain('data-testid="ai-panel-header"')
    expect(host).toContain('onDoubleClick={handleHeaderDoubleClick}')
    // 双击只认可拖拽空白区,标题按钮/徽章上的双击不接管
    expect(host).toMatch(/handleHeaderDoubleClick[\s\S]{0,900}?isDraggableBlankArea/)
    // 最大化是渲染期派生(floatRect 直接铺满),禁止再写回 store 尺寸/位置 ——
    // 早先那版把 1184×984 写进持久化偏好,刷新后浮窗顶满整屏
    expect(host).toMatch(/if \(floatMaximized\)[\s\S]{0,400}?AI_FLOAT_MARGIN/)
    // ⋯ 菜单补「收起成输入条」「重置窗口大小」两个兜底入口
    expect(host).toContain('data-testid="ai-panel-collapse-menu-item"')
    expect(host).toContain('data-testid="ai-panel-reset-float-window"')
    // 收起成输入条前必须退出最大化,否则收起条按满屏宽度渲染
    expect(host).toMatch(/setFloatMaximized\(false\)[\s\S]{0,80}?setFloatCollapsed\(true\)/)
  })

  it('滚动位置保持:捕获阶段持续记账,重开后还原始会话的位置', () => {
    // 持续记账(而不是只在某个按钮上抓一次)⇒ 全局快捷键/手机下拉等入口同样不丢
    expect(host).toContain("root.addEventListener('scroll', onScroll, true)")
    expect(host).toContain('findPanelScrollContainer(')
    expect(host).toContain(
      'saved.conversationId !== (useChatStore.getState().conversationId ?? null)',
    )
    expect(host).toContain('el.scrollTop = saved.top')
  })
})

describe('D183 锚点层:一键 Draft PR(前端头部按钮 + 后端 draft 透传链)', () => {
  it('前端:创建按钮 + handler + draft:true 请求体 + 成功/失败 toast 都在宿主', () => {
    expect(host).toContain('data-testid="ai-panel-create-draft-pr"')
    expect(host).toContain('handleCreateDraftPR')
    expect(host).toContain('draft: true,')
    expect(host).toContain("tc('headerActions.createDraftPullRequest')")
    expect(host).toContain("tc('headerActions.createDraftPullRequestOk')")
    expect(host).toContain("tc('headerActions.createDraftPullRequestFailed')")
    // 门槛隐藏:无活动会话时整钮不渲染(创建中例外保留转圈反馈)
    expect(host).toContain('{!floatMode && (!workspaceUnavailable || creatingDraftPR) && (')
  })

  it('后端路由:createPRSchema 接受可选 draft 布尔(缺省不破坏既有调用方)', () => {
    expect(apiRoute).toContain('draft: z.boolean().optional(),')
  })

  it('后端服务:GitHubClient.createPR POST body 透传 draft(缺省 false)', () => {
    expect(apiService).toContain('draft?: boolean')
    expect(apiService).toContain('draft: params.draft ?? false,')
  })
})

describe('D182/D183 词包五语言直锁(aiChat.headerActions)', () => {
  const EXPECTED: Record<(typeof LOCALES)[number], HeaderActions> = {
    'zh-CN': {
      panelGroupButtons: '面板组按钮',
      overflowMenu: '面板菜单',
      groupPanel: '面板',
      groupTools: '工具',
      groupSession: '会话',
      enterWorkspaceFullscreen: '全屏显示工作面',
      exitWorkspaceFullscreen: '退出工作面全屏',
      createDraftPullRequest: '创建 Draft PR',
      createDraftPullRequestOk: 'Draft PR 已创建',
      createDraftPullRequestFailed: '创建 Draft PR 失败',
      openInCanvas: '在无限画布中打开',
    },
    'zh-TW': {
      panelGroupButtons: '面板組按鈕',
      overflowMenu: '面板選單',
      groupPanel: '面板',
      groupTools: '工具',
      groupSession: '工作階段',
      enterWorkspaceFullscreen: '全螢幕顯示工作面',
      exitWorkspaceFullscreen: '退出工作面全螢幕',
      createDraftPullRequest: '建立 Draft PR',
      createDraftPullRequestOk: 'Draft PR 已建立',
      createDraftPullRequestFailed: '建立 Draft PR 失敗',
      openInCanvas: '在無限畫布中開啟',
    },
    en: {
      panelGroupButtons: 'Panel action buttons',
      overflowMenu: 'Panel menu',
      groupPanel: 'Panel',
      groupTools: 'Tools',
      groupSession: 'Session',
      enterWorkspaceFullscreen: 'Enter workspace fullscreen',
      exitWorkspaceFullscreen: 'Exit workspace fullscreen',
      createDraftPullRequest: 'Create Draft PR',
      createDraftPullRequestOk: 'Draft PR created',
      createDraftPullRequestFailed: 'Failed to create Draft PR',
      openInCanvas: 'Open in infinite canvas',
    },
    ja: {
      panelGroupButtons: 'パネルアクションボタン',
      overflowMenu: 'パネルメニュー',
      groupPanel: 'パネル',
      groupTools: 'ツール',
      groupSession: 'セッション',
      enterWorkspaceFullscreen: 'ワークスペースを全画面表示',
      exitWorkspaceFullscreen: 'ワークスペースの全画面を終了',
      createDraftPullRequest: 'Draft PR を作成',
      createDraftPullRequestOk: 'Draft PR を作成しました',
      createDraftPullRequestFailed: 'Draft PR の作成に失敗しました',
      openInCanvas: '無限キャンバスで開く',
    },
    ko: {
      panelGroupButtons: '패널 작업 버튼',
      overflowMenu: '패널 메뉴',
      groupPanel: '패널',
      groupTools: '도구',
      groupSession: '세션',
      enterWorkspaceFullscreen: '작업 공간 전체 화면 표시',
      exitWorkspaceFullscreen: '작업 공간 전체 화면 종료',
      createDraftPullRequest: 'Draft PR 만들기',
      createDraftPullRequestOk: 'Draft PR가 생성되었습니다',
      createDraftPullRequestFailed: 'Draft PR 생성 실패',
      openInCanvas: '무한 캔버스에서 열기',
    },
  }

  it('五语言十一键逐一逐字一致(防某包漏插/翻译机踩键)', () => {
    for (const locale of LOCALES) {
      expect(readLocale(locale).aiChat.headerActions, locale).toEqual(EXPECTED[locale])
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
