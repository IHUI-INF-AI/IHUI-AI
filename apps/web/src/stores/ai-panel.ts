// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { create } from 'zustand'
// 权限档 wire 类型唯一来源(G-164:本文件此前自抄了 3 份三值联合,补第四档时漏改即静默失配)
import type { WorkspacePermissionMode } from '@ihui/api-client/endpoints/workspace'
// 79 号票:权限双轴(sandbox_mode × approval_policy)取值对,真源在 @ihui/types
import type { AxisPair } from '@ihui/types'
import { persist, type PersistStorage } from 'zustand/middleware'

import { createCoalescedPersistStorage, createPersistConfig, ssrStorage } from './persist-helpers'
import { useChatStore } from './chat'
// 形态档唯一真相源(2026-11-11):openPanel 必须按视口能力决定「打开成什么形态」,
// 不能只把 open 置 true —— 停靠位在 640–1279 不存在,只置 open 等于「点了没反应」。
// 2026-11-15:浮窗支持八向拉伸,尺寸收口同样复用这里的纯函数(视口边界/最小档唯一源)。
import {
  AI_FLOAT_DEFAULT_HEIGHT,
  AI_FLOAT_DEFAULT_WIDTH,
  getFloatSize,
  getPanelBucket,
  readViewportSize,
  readViewportWidth,
  type AiFloatSize,
} from '@/lib/ai-panel-bucket'

/** AI 侧边 docked 面板默认宽度(2026-12-22 用户定档:与最小宽度一致 = 400)
 * - 历史:2026-09-30 曾把默认提到 480、MIN 400(底栏 8 个 icon-only 控件单行全量可点)。
 *   本次统一为默认 = 最小 = 400:打开即最小可读宽,想更宽用户自己拖(MAX 720 不变)。
 * - 旧 localStorage 残留由 persist migrate version 6→7 强制覆盖为 400,防旧默认 480 回退。
 */
export const AI_PANEL_MIN_WIDTH = 400
export const AI_PANEL_DEFAULT_WIDTH = AI_PANEL_MIN_WIDTH
export const AI_PANEL_MAX_WIDTH = 720

/** AI 面板当前绑定的本地工作区(遵循统一工程规范)
 *  - 用户在 AI 面板顶部"添加工作区"按钮选择本地文件夹后绑定
 *  - 绑定后标题显示 workspace.name,取代兜底"空工作区"文字
 *  - path 用于后续 AI 工具调用 fs.read/grep 等的根路径上下文
 *  - mode/techStack 来自 LocalFolderPicker 权限配置,供 UI 显示权限模式徽章 */
export interface ActiveWorkspace {
  path: string
  name: string
  /** 权限模式:default(默认需审计)/ accept-edits(自动接受编辑)/ bypass-permissions(完全跳过) */
  mode?: WorkspacePermissionMode
  /** 技术栈标签数组(逗号分隔的 techStack 字符串拆分),用于 UI 显示技术栈 chip */
  techStack?: string[]
}

/** 浮窗位置哨兵:-1 = 未初始化。首次落到 lib/ai-panel-bucket 的 resolveFloatRect 解析成
 *  「工作区左下角、向上展开」;用户手动拖动后会记住落点(2026-12-09 用户要求"深度调整使用方便"),
 *  位置越界一律由 resolveFloatRect 的 8px 边距收口,所以换小屏也不会跑出视野。 */
export const FLOAT_DEFAULT_POSITION = { x: -1, y: -1 }

/** 浮窗默认尺寸(首次打开 / 刷新后回默认;用户拖拽任意边角后持久化偏好)。
 *  高度这一档固定 600 只作"SSR 与服务端首帧"的一致性值:真实默认高度按视口 88% 由
 *  ai-side-panel 挂载时用 isStaleDefaultFloatSize 识别旧默认后重算(2026-12-10)。 */
export const FLOAT_DEFAULT_SIZE: AiFloatSize = {
  width: AI_FLOAT_DEFAULT_WIDTH,
  height: AI_FLOAT_DEFAULT_HEIGHT,
}

interface AiPanelState {
  /** 面板是否展开(全局唯一,任何路由可触发) */
  open: boolean
  /** 用户拖拽后的宽度(持久化) */
  width: number
  /** 拖拽中标记(禁用过渡动画) */
  isResizing: boolean
  /** 当前绑定的本地工作区(持久化,刷新后保留) */
  activeWorkspace: ActiveWorkspace | null
  /**
   * 工作区按对话隔离(2026-09-04 立,响应"工作区没有根据对话隔离"反馈):
   * conversationId → 该对话绑定的工作区。切换会话时由 ai-side-panel 的同步 effect
   * 换装 activeWorkspace;绑定/解绑时 setActiveWorkspace 内部同步写回映射。
   * - key 存在值为 null = 该对话显式解绑过工作区
   * - key 不存在 = 从未绑定(老会话切换时视为解绑)
   * 持久化,刷新后保留绑定关系。
   */
  conversationWorkspaces: Record<string, ActiveWorkspace | null>
  /**
   * 待确认权限的工作区(2026-07-25 立,深度遵循统一工程规范):
   * 用户在 WorkspaceSelector 绑定新工作区但该工作区尚未配置权限(perm=null)时,
   * 写入此字段。由 ai-side-panel 监听并弹 WorkspacePermissionDialog,
   * 用户在弹窗选定模式后:回写 activeWorkspace.mode + 清空 pendingPermissionSetup。
   * 不持久化:刷新页面后若 perm 仍为 null,需用户重新触发绑定流程(避免旧状态误弹)。
   */
  pendingPermissionSetup: { path: string; name: string; techStack?: string[] } | null
  /** 待确认启用完全访问模式(2026-07-25 立,首次启用高风险模式弹确认弹窗) */
  pendingFullAccess: boolean
  /**
   * 未绑定工作区时暂存的权限模式(2026-08-31 立,响应式)。
   * 以前写 sessionStorage,但按钮 currentMode 不读它 → 切换后按钮文字/样式永远停在
   * "请求批准"不变化(P0 UI bug)。改为 store 内响应式状态:
   * - popover/Shift+Tab/斜杠命令在无 activeWorkspace 时写入此字段
   * - 绑定工作区时由 workspace-selector 应用到 activeWorkspace.mode 并清除
   * - 不持久化(会话级,刷新丢失可接受,与原 sessionStorage 行为一致)
   */
  pendingPermissionMode: WorkspacePermissionMode | null
  /**
   * 请求级权限双轴(79 号票,2026-10-23 立):用户在权限弹层里显式选的
   * sandbox_mode × approval_policy。
   * - `null` = 跟随单轴模式(后端按 PERMISSION_MODE_TO_AXIS 派生),这是默认态;
   * - 非 null = 双轴覆盖单轴(后端裁决器里显式双轴的优先级高于 Legacy 单轴);
   * - 与单轴**互斥**:切换单轴档位即清回 null,否则用户点了单轴却仍按旧双轴跑,
   *   是"界面显示 A、实际生效 B"那一型静默失效。
   * - 不持久化:请求级偏好,刷新回到跟随单轴(与 pendingPermissionMode 同档)。
   */
  permissionAxes: AxisPair | null
  /** 浮窗模式:docked(flex 流)→ floating(fixed 可拖拽) */
  floatMode: boolean
  /** 浮窗最小化:只显示 FAB 按钮,点击展开完整面板 */
  floatMinimized: boolean
  /** 浮窗折叠态:只显示输入框,点击展开按钮拉出完整面板(对话历史+header) */
  floatCollapsed: boolean
  /**
   * 浮窗最大化态(2026-12-09,持久化):与桌面窗口一致 —— 最大化后刷新/切页回来看见的
   * 仍是最大化,而不是突然缩回 400×600 再让用户点一次。最大化本身不改 floatSize/Position,
   * 因此还原永远回到用户自己调好的矩形。
   */
  floatMaximized: boolean
  /** 浮窗位置(视口坐标,持久化) */
  floatPosition: { x: number; y: number }
  /**
   * 浮窗尺寸(2026-11-15 八向拉伸,持久化)。
   * 用户拖拽任意边 / 角后写入;写入与渲染都经 getFloatSize 按视口收口,
   * 因此刷新到更小窗口也不会出现「面板比屏幕还大」的死态。
   */
  floatSize: AiFloatSize
  /**
   * 尺寸是否来自用户手动拉伸(2026-12-10,与"默认高度 = 屏高 88%"配套)。
   * false = 从未调过尺寸 ⇒ 高度每次按当前视口 88% 重算(换屏/缩窗口都跟着比例走);
   * true  = 用户自己拉过 ⇒ 死守他调出来的绝对值,不再被默认档覆盖。
   * 「重置窗口」把这两位一起复位(false + 88%)。
   */
  floatSizeCustomized: boolean
  /**
   * FAB(最小化图标)拖拽后的独立位置(2026-11-11 立)。
   * null = 从未拖过 ⇒ 跟随浮窗矩形左下角(与最小化瞬间视觉连续)。
   * 不能复用 floatPosition:那是 360×600 浮窗的钳制范围,会把 48px 圆钮锁在左侧带内。
   * 会话级不持久化;展开/收起都保留(否则「拖到右缘 → 展开 → 最小化」会被浮窗
   * 360 宽度拉回左侧),仅在用户**重新拖动浮窗面板**时作废(面板成为落点真相源)。
   */
  floatFabPosition: { x: number; y: number } | null
  /**
   * 总管模式(2026-11-28 用户定档):不再是独立 `/master` 页面,而是 AI 面板的一种内容形态。
   * true = AI 面板主体渲染总管对话(身份胶囊 + 总管聊天 + 智能体/待确认入口),
   * false = 原来的通用 AI 对话。会话级 UI 态,不持久化。
   */
  masterMode: boolean
  /**
   * 无限画布视图(2026-12-19 李总定档):无限画布只允许在 AI 面板内使用,不再是独立页面/右侧工作区。
   * true = AI 面板主体整块切换为内嵌无限画布(全部 AI 面板组件节点 + 对话节点),
   * 固定输入区收起,输入能力由画布里的 AI 对话节点承载。会话级 UI 态,不持久化;总管模式与画布视图互斥。
   */
  canvasOpen: boolean
  /**
   * 本次总管对话的 sessionId(2026-11-28):
   * 右侧「总管创建的智能体」只按这个 session 拉运行账本,不拉注册表模板。
   * 跨 `/workspace` ↔ `/master` 路由切换要保留;新建任务清空。
   */
  masterSessionId: string | null
  /** 工作展示区折叠态:true = 隐藏右侧 work-area,AI 面板占满(2026-08-17 用户需求) */
  workAreaCollapsed: boolean
  /**
   * 工作面全屏(D182,对齐竞品 chatSession.headerActions enter/exitWorkspaceFullscreen):
   * true = 隐藏 AI 面板,右侧审阅工作面(work-area)占满整行;退出按钮经 portal 渲染在
   * work-area 右上角。会话级 UI 态不持久化(与 floatMode 同理,刷新回到 docked 默认态)。
   */
  workAreaFullscreen: boolean
  openPanel: () => void
  closePanel: () => void
  togglePanel: () => void
  /** 打开 AI 面板并切到总管模式(侧边栏「AI总管」入口唯一出口) */
  openMaster: () => void
  /** 退出总管模式,回到普通 AI 对话(新建任务/关闭面板时调用) */
  exitMaster: () => void
  /** 打开 AI 面板并切到内嵌无限画布(唯一画布入口;不跳路由、不进右侧工作区) */
  openCanvasPanel: () => void
  /** 关闭画布视图,回到普通对话主体 */
  closeCanvas: () => void
  /** 记录/清空当前总管对话的 sessionId,供右侧运行列表拉取使用 */
  setMasterSessionId: (sessionId: string | null) => void
  setWidth: (w: number) => void
  setResizing: (v: boolean) => void
  setActiveWorkspace: (ws: ActiveWorkspace | null) => void
  /** 把当前 activeWorkspace(可为 null)绑定到指定会话(新建会话/分支时调用) */
  bindWorkspaceToConversation: (conversationId: string) => void
  setPendingPermissionSetup: (
    v: { path: string; name: string; techStack?: string[] } | null,
  ) => void
  setPendingFullAccess: (v: boolean) => void
  setPendingPermissionMode: (v: WorkspacePermissionMode | null) => void
  /** 显式双轴写入;传 null = 回到"跟随单轴模式" */
  setPermissionAxes: (v: AxisPair | null) => void
  setFloatMode: (v: boolean) => void
  setFloatMinimized: (v: boolean) => void
  toggleWorkAreaCollapsed: () => void
  setWorkAreaFullscreen: (v: boolean) => void
  setFloatCollapsed: (v: boolean) => void
  setFloatMaximized: (v: boolean) => void
  setFloatPosition: (pos: { x: number; y: number }) => void
  /** 写入浮窗尺寸(调用方已按 resizeFloatRect 算好;此处再按当前视口兜一次底)
   *  customized:用户手动拉伸结束传 true 锁死绝对值;重置窗口传 false 回"跟随屏高 88%"。 */
  setFloatSize: (size: AiFloatSize, opts?: { customized?: boolean }) => void
  setFloatFabPosition: (pos: { x: number; y: number } | null) => void
}

/**
 * 全局 AI docked 面板状态。
 * - open 不持久化:每次刷新按档位定默认 —— 停靠档(≥1280)与浮窗档(640–1279)默认展开,
 *   只有手机全屏抽屉档(<640)默认收起,避免整屏被盖死;merge 里同步按档位覆盖
 * - width 持久化:保留用户拖拽偏好
 */
export const useAiPanelStore = create<AiPanelState>()(
  persist(
    (set, get) => ({
      // 2026-12-20 首帧 0ms 显示根治：初始一律 open=true，与静态 SSR 的 AISidePanel 保持一致，
      // 真实面板 HTML 随文档首帧到达（不再先渲染关闭态+空白预占列，等水合后才显示出面板）。
      // 真实视口档位与持久化偏好在挂载后由 persist.rehydrate() 的 merge 校正：
      // ≥640（停靠/浮窗档）保持展开；globals.css 在 640–1279 预水合阶段就把停靠节点
      // 按浮窗几何直接呈现，第一帧即见于屏幕；<640 手机档保持收起为 FAB，
      // 不触发水合错位，也不会把整页盖死。
      open: true,
      width: AI_PANEL_DEFAULT_WIDTH,
      isResizing: false,
      activeWorkspace: null,
      conversationWorkspaces: {},
      pendingPermissionSetup: null,
      pendingFullAccess: false,
      pendingPermissionMode: null,
      permissionAxes: null,
      floatMode: false,
      floatMinimized: false,
      floatCollapsed: false,
      floatMaximized: false,
      floatPosition: FLOAT_DEFAULT_POSITION,
      floatSize: FLOAT_DEFAULT_SIZE,
      floatSizeCustomized: false,
      floatFabPosition: null,
      masterMode: false,
      canvasOpen: false,
      masterSessionId: null,
      workAreaCollapsed: false,
      workAreaFullscreen: false,

      /**
       * 打开面板(所有外部入口的唯一出口)。
       * 2026-11-11 立:按**调用时**的视口能力落形态,不依赖组件挂载时序 ——
       * - docked(≥1280):只置 open(桌面手动浮窗保留),并复位最小化;
       * - float(640–1279)/ sheet(<640):停靠位不存在,必须强制浮窗 + 复位折叠/最小化,
       *   否则 open=true 也没有任何可见表面(历史 P0「点了没反应」的根因)。
       */
      openPanel: () => {
        const bucket = getPanelBucket(readViewportWidth())
        if (bucket === 'docked') {
          set({ open: true, floatMinimized: false })
          return
        }
        set({ open: true, floatMode: true, floatMinimized: false, floatCollapsed: false })
      },
      // 关闭 = 收起表面;sheet/float 档由组件渲染 FAB(非 closed 必有可见表面的不变量)
      closePanel: () => set({ open: false }),
      togglePanel: () => {
        const state = get()
        if (state.open) state.closePanel()
        else state.openPanel()
      },
      openMaster: () => {
        // 先按视口落形态(复用 openPanel),再切内容形态 —— 顺序反了会让窄屏
        // 先渲染一帧总管再变浮窗,观感闪跳。浮窗折叠态也必须展开,否则只看到输入条。
        get().openPanel()
        set({ masterMode: true, canvasOpen: false, floatCollapsed: false, floatMinimized: false })
      },
      exitMaster: () => set({ masterMode: false }),
      openCanvasPanel: () => {
        // 画布是 AI 面板内的一种主体形态:先按视口落形态,再切到画布并退出总管。
        // 不写 URL、不跳路由、不进右侧工作区,保证全项目只有 AI 面板一个画布宿主。
        get().openPanel()
        set({
          masterMode: false,
          canvasOpen: true,
          floatCollapsed: false,
          floatMinimized: false,
        })
      },
      closeCanvas: () => set({ canvasOpen: false }),
      setMasterSessionId: (sessionId) => set({ masterSessionId: sessionId }),
      setWidth: (w) =>
        set({
          width: Math.min(AI_PANEL_MAX_WIDTH, Math.max(AI_PANEL_MIN_WIDTH, w)),
        }),
      setResizing: (v: boolean) => set({ isResizing: v }),
      setActiveWorkspace: (ws) =>
        set((s) => {
          // 工作区按对话隔离(2026-09-04):当前有会话时,绑定/解绑同步写回映射,
          // 保证切换会话后各对话恢复各自的工作区;无会话(新对话)仅更新当前值,
          // send-message 创建会话后由 bindWorkspaceToConversation 补挂到该会话
          const cid = useChatStore.getState().conversationId
          if (cid) {
            return {
              activeWorkspace: ws,
              conversationWorkspaces: { ...s.conversationWorkspaces, [cid]: ws },
            }
          }
          return { activeWorkspace: ws }
        }),
      bindWorkspaceToConversation: (conversationId) =>
        set((s) => ({
          conversationWorkspaces: {
            ...s.conversationWorkspaces,
            [conversationId]: s.activeWorkspace,
          },
        })),
      setPendingPermissionSetup: (v) => set({ pendingPermissionSetup: v }),
      setPendingFullAccess: (v: boolean) => set({ pendingFullAccess: v }),
      setPendingPermissionMode: (v) => set({ pendingPermissionMode: v }),
      setPermissionAxes: (v) => set({ permissionAxes: v }),
      setFloatMode: (v: boolean) => set({ floatMode: v }),
      setFloatMinimized: (v: boolean) => set({ floatMinimized: v }),
      toggleWorkAreaCollapsed: () => set((s) => ({ workAreaCollapsed: !s.workAreaCollapsed })),
      setWorkAreaFullscreen: (v: boolean) => set({ workAreaFullscreen: v }),
      setFloatCollapsed: (v: boolean) => set({ floatCollapsed: v }),
      setFloatMaximized: (v: boolean) => set({ floatMaximized: v }),
      setFloatPosition: (pos: { x: number; y: number }) => set({ floatPosition: pos }),
      setFloatSize: (size, opts) => {
        const vp = readViewportSize()
        set((prev) => ({
          floatSize: getFloatSize(vp.width, vp.height, size),
          floatSizeCustomized:
            typeof opts?.customized === 'boolean' ? opts.customized : prev.floatSizeCustomized,
        }))
      },
      setFloatFabPosition: (pos) => set({ floatFabPosition: pos }),
    }),
    {
      ...createPersistConfig<AiPanelState>('ihui-ai-panel', (s) => ({
        width: s.width,
        activeWorkspace: s.activeWorkspace,
        // 浮窗缩放偏好持久化(2026-11-15):用户拉大/缩小的尺寸刷新后保留。
        floatSize: s.floatSize,
        // 尺寸来源(2026-12-10):只有"用户真拉过"才锁绝对值;默认档每次按屏高 88% 重算。
        floatSizeCustomized: s.floatSizeCustomized,
        // 浮窗落点也持久化(2026-12-09):用户拖到右侧/中间后刷新还回到原处,
        // 不必每次重拖;-1 哨兵(未拖过)不写入,保持"默认回到工作区左下角"的旧观感。
        floatPosition:
          s.floatPosition && s.floatPosition.x >= 0 && s.floatPosition.y >= 0
            ? s.floatPosition
            : undefined,
        // 最大化态**不进 partialize**(2026-12-09):实测 zustand 的 rehydrate 是异步落定的,
        // 挂载初期若干 effect(viewports/尺寸收口)会先写一次快照,把盘上的 true 冲成 false。
        // 由 ai-side-panel 用独立键 ihui-ai-panel-float-max 读写,避开这条竞态。
        // 会话级工作区映射持久化(2026-09-04):刷新后各对话绑定关系保留
        conversationWorkspaces: s.conversationWorkspaces,
        // 总管会话 ID 持久化(2026-11-30):刷新后能回读同一会话历史与产物，
        // 不在刷新时把用户扔回空白总管。新建任务会 setMasterSessionId(null) 清掉。
        masterSessionId: s.masterSessionId,
      }),
      // 2026-12-17 对标 Chrome（写盘合并）：拖分隔条每帧 setWidth / 拖浮窗每帧 setFloatPosition，
      // zustand persist 每次 set 都会整份 JSON.stringify + localStorage 写盘；合并成 120ms 尾随写。
      createCoalescedPersistStorage<Partial<AiPanelState>>(
        ssrStorage as PersistStorage<Partial<AiPanelState>>,
      )),
      // 2026-12-20 首帧 0ms 显示：跳过模块初始化时的同步恢复，由 AISidePanel 挂载后的
      // 首个 effect 显式调用 persist.rehydrate()。这样 SSR 与客户端水合首帧都是
      // open=true 的真实面板（不再因读盘结果不同而一边有面板、一边是关闭态），
      // 窄屏由响应式 CSS 先隐藏停靠列，挂载后再按真实视口切回浮窗/FAB。
      skipHydration: true,
      // rehydrate 覆盖(2026-11-11 整理,逐条写清「为什么」):
      // - open=true:"AI 对话框默认弹出"规则(2026-07-20 用户确认),旧 localStorage 残留 open=false 也覆盖。
      // - floatMode / floatPosition 不持久化(2026-08-01 用户规则「默认状态在侧边栏与工作区中间」):
      //   刷新一律回停靠默认态;<1280 时由 ai-side-panel 的形态档 effect 立即迁到浮窗,
      //   不依赖持久化值(否则窄屏刷新会先闪一帧停靠位)。
      // - workAreaFullscreen / floatMinimized / floatCollapsed 同为会话级 UI 态:防旧值把面板锁成 FAB
      //   或把工作面锁在全屏。
      // - permissionAxes 是请求级偏好、未进 partialize,此处再钉一次,防手改 localStorage 残留高危双轴。
      // 宽度迁移史:v0→v1 提到 680(当时漏了 >680);v2→v3 强制 460(验证 migrate 生效);
      // 2026-08-02 v3→v4 默认 380(用户规则);2026-09-30 v4→v5 重设 480(旧值下底栏必然溢出);
      // 2026-12-22 v6→v7 默认回归最小宽度 400(用户定档「默认宽度跟最小宽度一致」)。
      version: 7,
      migrate: (persistedState: unknown, version: number) => {
        const s = (persistedState as Partial<AiPanelState>) || {}
        // v6→v7(2026-12-22 用户定档):无论旧盘是默认 480 还是旧拖拽值,统一强制回 400 ——
        // 防旧默认宽度回退;v7 起用户再拖的宽度照常保留。
        if (version < 7 && typeof s.width === 'number') {
          s.width = AI_PANEL_DEFAULT_WIDTH
        }
        // v5→v6(2026-12-10 用户定档「悬浮态默认高度 = 屏高 88%」):老盘上没有"尺寸来源"
        // 这一位。盘上仍是旧的 400×600 原封默认 ⇒ 判定为用户从没调过,标 false 让它跟着
        // 新默认走 88%;盘上是别的高度 ⇒ 那是用户自己拉出来的,标 true 原样保留。
        if (version < 6 && typeof s.floatSizeCustomized !== 'boolean') {
          const size = s.floatSize
          s.floatSizeCustomized = !(
            size &&
            size.width === AI_FLOAT_DEFAULT_WIDTH &&
            size.height === AI_FLOAT_DEFAULT_HEIGHT
          )
        }
        return s as Partial<AiPanelState>
      },
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<AiPanelState>) || {}
        const viewport = readViewportSize()
        // 2026-12-22 防回退:盘上宽度必须过 [MIN, MAX] 收口;脏值/缺省一律回默认 400,
        // 防止手改 localStorage 或旧版本残留把面板宽度带回 480/超界值。
        const persistedWidth = persisted.width
        const width =
          typeof persistedWidth === 'number' && Number.isFinite(persistedWidth)
            ? Math.min(AI_PANEL_MAX_WIDTH, Math.max(AI_PANEL_MIN_WIDTH, persistedWidth))
            : AI_PANEL_DEFAULT_WIDTH
        return {
          ...currentState,
          ...persisted,
          width,
          // 2026-12-20:open 在停靠档(≥1280)与浮窗档(640–1279)默认开 —— 浮窗是覆盖层,
          // 首帧由 globals.css 直接按浮窗几何呈现,不再等水合后才出现;只有手机(<640)的
          // 全屏抽屉默认收成 FAB,避免把整页盖死(实测 /master、/m/master、/master-float)。
          open: getPanelBucket(viewport.width) !== 'sheet',
          floatMode: false,
          // D182 工作面全屏同为会话级:rehydrate 后强制回默认,防旧残留把工作面锁在全屏
          workAreaFullscreen: false,
          // 79 号票:双轴是请求级偏好,未进 partialize;此处再强制一次,
          // 防旧版本/手改的 localStorage 把高危双轴残留到刷新之后
          permissionAxes: null,
          // 强制非最小化/非折叠:防旧版本 localStorage 残留 floatMinimized:true
          // 导致 AI 对话框默认收成 FAB(用户规则:默认展开正常态)
          floatMinimized: false,
          floatCollapsed: false,
          // 最大化态不进 partialize(见上方说明),这里保留内存默认 false;
          // 刷新后由组件从独立键恢复。旧版本盘上残留的 true 也必须在这里挡掉,
          // 否则 `...persisted` 会把它直接带进内存态。
          floatMaximized: false,
          // 落点:只有"用户真拖过"的合法坐标才恢复;哨兵/脏值一律回默认锚点。
          // 实际落点仍经 resolveFloatRect 收口(8px 边距),换小屏也不会把浮窗留在视野外。
          floatPosition:
            persisted.floatPosition &&
            Number.isFinite(persisted.floatPosition.x) &&
            Number.isFinite(persisted.floatPosition.y) &&
            persisted.floatPosition.x >= 0 &&
            persisted.floatPosition.y >= 0
              ? persisted.floatPosition
              : FLOAT_DEFAULT_POSITION,
          // 尺寸偏好持久化,但必须过视口收口:旧值/手改值超出当前窗口时按最小档与
          // 8px 边距夹住,否则刷新后浮窗会比视口还大(位置收口也救不回来)。
          // 2026-12-10:只有"用户真拉过"才把盘上的绝对值当偏好;否则传 null 走屏高 88%,
          // 换屏/缩窗口都跟着比例走,而不是把 600 这种旧默认档带回来。
          floatSize: getFloatSize(
            viewport.width,
            viewport.height,
            persisted.floatSizeCustomized ? persisted.floatSize : null,
          ),
          floatSizeCustomized: !!persisted.floatSizeCustomized,
          // FAB 独立位置同为会话级:刷新回「跟随浮窗矩形」的默认锚点
          floatFabPosition: null,
        }
      },
    },
  ),
)

let aiPanelHydrationInFlight: Promise<void> | null = null

/**
 * 挂载后恢复 AI 面板持久化偏好（2026-12-20 首屏 0ms 显示配套）。
 *
 * 本 store 配置了 skipHydration：模块初始化不读盘，保证 SSR 与客户端首次水合的
 * open/width 完全一致（真实面板随 HTML 首帧在场）。全局 Provider 与 AISidePanel
 * 挂载后都会调用这里的幂等入口完成恢复；独立浮窗路由（/master-float、/m/master）
 * 也因此能拿到 hasHydrated / onFinishHydration 回调。
 */
export function hydrateAiPanelStore(): Promise<void> {
  if (typeof window === 'undefined' || useAiPanelStore.persist.hasHydrated()) {
    return Promise.resolve()
  }
  if (!aiPanelHydrationInFlight) {
    aiPanelHydrationInFlight = Promise.resolve(useAiPanelStore.persist.rehydrate()).finally(() => {
      aiPanelHydrationInFlight = null
    })
  }
  return aiPanelHydrationInFlight
}

/**
 * 跨窗口会话同源（2026-12-11）。
 *
 * 桌面端有两个同时活着的面：主窗口里的全局面板、托盘悬浮窗 `/master-float`。它们是两个
 * 独立的内存 store 实例，只靠 localStorage 落盘共享——于是 A 窗口新建/切换对话，B 窗口
 * 要等刷新才看得见，用户会以为"悬浮窗记不住刚聊的那场"。
 *
 * 这里只同步 `masterSessionId` 这一个字段，不做整份 rehydrate：整份回灌会把本窗口的
 * `open`/`masterMode`/浮窗位置一起改掉（那些是会话级、不该被另一窗口的点击带跑）。
 * `storage` 事件只在**其他**窗口写入时触发，本窗口不会自我回环。
 */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== 'ihui-ai-panel' || !event.newValue) return
    try {
      const parsed = JSON.parse(event.newValue) as { state?: { masterSessionId?: unknown } }
      const nextSessionId = parsed?.state?.masterSessionId
      if (typeof nextSessionId !== 'string' && nextSessionId !== null) return
      if (nextSessionId === useAiPanelStore.getState().masterSessionId) return
      useAiPanelStore.setState({ masterSessionId: nextSessionId })
    } catch {
      // 坏 JSON（手改 localStorage 残留）不阻断：留着本窗口的原会话，下次正常写入会覆盖。
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
