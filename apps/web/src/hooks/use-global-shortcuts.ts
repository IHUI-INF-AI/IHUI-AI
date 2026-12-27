// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { isAppleKeyboardPlatform } from '@/lib/keyboard-shortcut-match'
import { OPEN_KNOWLEDGE_SEARCH_EVENT } from '@/lib/shortcut-events'
import {
  SHORTCUT_OVERRIDES_STORAGE_KEY,
  effectiveCombo,
  findShortcutConflict,
  normalizeCombo,
  readStoredOverrides,
  writeStoredOverrides,
  type ShortcutBinding,
  type ShortcutOverrideMap,
  type ShortcutSetResult,
} from '@/lib/shortcut-overrides'

// ============================================================================
// 类型定义
// ============================================================================

interface ShortcutEntry {
  handler: () => void
  scope: string
  description?: string
  /** 默认快捷键的稳定 id(改键按它存,不按组合键存 —— 否则改键后旧 chord 会落回默认) */
  action?: string
  /** 出厂组合键;生效值由 overrides[action] 覆盖 */
  defaultKey?: string
}

interface ShortcutInfo {
  key: string
  scope: string
  description?: string
  active: boolean
  /** 默认快捷键的稳定 id(改键的存储键);临时注册条目没有 */
  action?: string
  /** 本项当前组合键是否来自用户改键 */
  overridden?: boolean
}

interface UseGlobalShortcutsReturn {
  /** 注册快捷键，返回取消注册函数 */
  registerShortcut: (key: string, handler: () => void, scope?: string) => () => void
  /** 取消注册快捷键 */
  unregisterShortcut: (key: string) => void
  /** 设置当前作用域 */
  setScope: (scope: string) => void
  /** 当前作用域 */
  scope: string
  /** 帮助面板是否展开 */
  showHelpPanel: boolean
  /** 切换帮助面板 */
  toggleHelpPanel: () => void
  /** 所有已注册快捷键（用于帮助面板展示） */
  shortcuts: ShortcutInfo[]
  /** 当前生效的改键表(action → 组合键);空表 = 全部出厂值 */
  overrides: ShortcutOverrideMap
  /** 改键(冲突/非法/未知动作都以返回值告知,不抛错) */
  setShortcutOverride: (action: string, combo: string) => ShortcutSetResult
  /** 恢复某一项出厂键 */
  resetShortcut: (action: string) => void
  /** 恢复全部出厂键(同时清掉 localStorage 里的改键表) */
  resetAllShortcuts: () => void
}

// ============================================================================
// 默认快捷键
// ============================================================================

interface DefaultShortcut {
  key: string
  description: string
  /** 自定义事件名；`__toggle_help__` 为内置帮助面板切换 */
  event: string
  /** 改键的存储键:稳定 id,不随 chord 变化 */
  action: string
}

const DEFAULT_SHORTCUTS: DefaultShortcut[] = [
  // Ctrl+K 区分作用域:编辑器聚焦 → inline-edit;其他 → 命令面板(open-chat)
  { key: 'Ctrl+K', description: '命令面板 / 行内编辑', event: '__cmd_k__', action: 'cmd-k' },
  { key: 'Ctrl+P', description: '搜索', event: 'global-shortcut:search', action: 'search' },
  // 2026-12-23:Ctrl+K 曾同时唤起命令面板与本地知识库快捷检索两套浮层;
  // 现由命令面板独占 Ctrl+K,知识库检索挪到 Ctrl+Shift+K(复核全仓无同键处理器)。
  {
    key: 'Ctrl+Shift+K',
    description: '知识库检索',
    event: OPEN_KNOWLEDGE_SEARCH_EVENT,
    action: 'knowledge-search',
  },
  {
    key: 'Ctrl+Shift+N',
    description: '新建对话',
    event: 'global-shortcut:new-chat',
    action: 'new-chat',
  },

  // 2026-12-04 立:Ctrl+U 唤起 AI 总管(同类产品常驻助手同款位)。
  // 语义 = "随叫随到"而不是"跳转":处理器在 ai-side-panel 里就地展开面板并切总管形态,
  // **不进** providers/global-hooks-provider.tsx 的 SHORTCUT_ROUTES —— 那张表是路由跳转表,
  // 进去会把用户从正在看的页面带走,与"叫个人过来问一句"的心智相反。
  // 冲突复核:全仓无 Ctrl+U 处理器;Ctrl+Shift+U 是 @ 提及文件的键位,matchShortcut 严格区分 shift。
  // 浏览器默认的 Ctrl+U 查看源码由本 hook 统一 preventDefault 拦掉。
  { key: 'Ctrl+U', description: 'AI 总管', event: 'global-shortcut:master', action: 'master' },
  { key: 'Ctrl+/', description: '快捷键帮助', event: '__toggle_help__', action: 'help' },
  // 2026-09-22 让位 IDE 家族:原 Ctrl+Shift+D 与 use-ide-shortcuts 的
  // `Ctrl+Shift+{E,F,G,D,A}` 视图切换族撞键(同一次按下既切 debug 视图又跳 /drama)。
  // IDE 族语义已固化在 activity-bar tooltip(迁移成本最高),故注册表改绑到
  // 本族已有的 Ctrl+Alt+{B,H,V} 语音族的 D 位(复核空闲:全仓无 Ctrl+Alt+D 处理器)。
  {
    key: 'Ctrl+Alt+D',
    description: '短剧编辑器',
    event: 'global-shortcut:open-drama',
    action: 'open-drama',
  },
  // 2026-07-30 用户规则:"可以做快捷键 组合键 你深度思考分析设计去做好"
  // VS Code 标准命令面板快捷键:Ctrl+Shift+P 打开 Plus 命令面板(视图/工具/设置切换)
  // 设计依据:① VS Code 用户最熟悉 ② 不与项目已有 Ctrl+P(搜索)冲突(matchShortcut 修复后严格区分 shift)
  // ③ 用户在面板内输入字符过滤 + ↑↓ 导航 + Enter 确认,完整覆盖 8 项菜单访问(2026-08-14 设置项已提取为顶栏独立按钮)
  {
    key: 'Ctrl+Shift+P',
    description: '命令面板(视图切换)',
    event: 'global-shortcut:open-plus',
    action: 'open-plus',
  },
  // VS Code 标准设置快捷键改绑为 Ctrl+Shift+, (2026-09-22):原 Ctrl+, 与 use-ide-shortcuts
  // 的 `case ','` → setActiveTopTab('settings') 同键双主 —— IDE 页面上焦点不在输入框时,
  // 一次按键同时"切 IDE 设置视图"和"路由跳 /settings"(两个 window 级监听,互不截断)。
  // IDE 族是编辑器内语义(VS Code 习惯),本项是跨页导航且顶栏/命令面板已有同名入口,
  // 故本项让位改绑 Shift 位(复核空闲:全仓无 Ctrl+Shift+, 处理器)。
  {
    key: 'Ctrl+Shift+,',
    description: '打开设置',
    event: 'global-shortcut:open-settings',
    action: 'settings',
  },
  // 2026-11-16 用户定档:ChatMode 手动切换全部移除,模式由发送链固定为全工具开放,
  // 因此原 Ctrl+1~5 模式快捷键一并下线(不再劫持浏览器 tab 切换)。
  // 输入工具栏收敛(2026-09-18 用户规则:"这里这么多按钮都重合了"):
  // - 斜杠命令面板:Ctrl+Shift+/ 触发(避开 Ctrl+/ 帮助,Ctrl+P 搜索,Ctrl+Shift+P 命令面板)
  // - @ 提及文件:Ctrl+Shift+U(原 Ctrl+Shift+A 与 use-ide-shortcuts 的 applications 视图、
  //   use-native-shortcuts 的管理后台三方撞键,一次按下三件事同时发生。IDE 族保持不动,
  //   本项让位改绑 U;Ctrl+@ 字符歧义匹配易失败,故仍走字母位。U 复核空闲:
  //   全仓无 Ctrl+Shift+U 处理器,Chrome 的 Ctrl+U 查看源码不带 Shift)
  // - 截图:Ctrl+Shift+M(避开 Ctrl+Alt+D 短剧、Ctrl+Shift+N 新建、Ctrl+Shift+P 命令面板)
  // 事件由 message-input.tsx 消费(setSlashOpen / setMentionOpen / fileInputRef.click)
  {
    key: 'Ctrl+Shift+/',
    description: '斜杠命令面板',
    event: 'global-shortcut:open-slash',
    action: 'slash',
  },
  {
    key: 'Ctrl+Shift+U',
    description: '提及文件',
    event: 'global-shortcut:mention-file',
    action: 'mention-file',
  },
  {
    key: 'Ctrl+Shift+M',
    description: '截图',
    event: 'global-shortcut:screenshot',
    action: 'screenshot',
  },
  // 2026-09-18 语音三件套快捷键(用户规则:"请为这些组件添加快捷键支持"):
  // Ctrl+Alt+V 录音 / Ctrl+Alt+B 自动朗读 / Ctrl+Alt+H 连续对话
  // 避开 Ctrl+P/Ctrl+K/Ctrl+Shift+* 等已占组合;Ctrl+Alt+P 因浏览器打印预览占用而弃用
  {
    key: 'Ctrl+Alt+V',
    description: '语音:开始/停止录音',
    event: 'global-shortcut:voice-input',
    action: 'voice-input',
  },
  {
    key: 'Ctrl+Alt+B',
    description: '语音:自动朗读开关',
    event: 'global-shortcut:voice-playback',
    action: 'voice-playback',
  },
  {
    key: 'Ctrl+Alt+H',
    description: '语音:连续对话开关',
    event: 'global-shortcut:voice-handsfree',
    action: 'voice-handsfree',
  },
]

// ============================================================================
// 快捷键匹配
// ============================================================================

/** 判断键盘事件是否匹配快捷键组合（格式如 "Ctrl+K"、"Ctrl+Shift+N"）
 *
 * 2026-07-30 严格匹配修复(用户规则:"可以做快捷键 组合键 你深度思考分析设计去做好"):
 * - 修复前:wantShift=false 时不检查 shiftKey,导致 Ctrl+P 会匹配 Ctrl+Shift+P 按键事件
 *   → 注册 Ctrl+Shift+P 永远不触发(被 Ctrl+P 先 break)
 * - 修复后:未指定的 modifier 必须为 false(严格匹配),让 Ctrl+P 与 Ctrl+Shift+P 严格区分
 * - 影响审计:现有快捷键全部 wantShift=true 或 wantShift=false 的纯 Ctrl 组合,
 *   修复后行为更精确(用户按 Ctrl+Shift+K 不再误触 Ctrl+K),无回归风险
 *
 * 2026-07-30 Mac 兼容性优化(用户规则:"继续按你的建议去做执行 完美细致完整毫无遗漏"):
 * - 优化前:wantCtrl 严格匹配 ctrlKey,Mac 用户按 Cmd+X 不触发 Ctrl+X 注册的快捷键
 *   (Tooltip 显示 ⌘⇧P 但实际监听只支持 Ctrl,UI 与行为不一致)
 * - 优化后:Mac 上 wantCtrl 接受 ctrlKey || metaKey(Cmd),与 VS Code 标准行为一致
 *   (VS Code 在 Mac 上 Cmd+P = 搜索,Cmd+Shift+P = 命令面板,跟 Win/Linux Ctrl+P 等价)
 * - 严格匹配仍保留:Mac 上 wantCtrl=true 时,"未声明 cmd 但按了 metaKey"不返回 false
 *   (因为 wantCtrl 在 Mac 上接受 metaKey,这是合法行为)
 * - 无回归风险:Windows/Linux 上 wantCtrl 仍只接受 ctrlKey,行为不变
 */
function matchShortcut(event: KeyboardEvent, keyCombo: string): boolean {
  // 2026-09-22 补:输入法组合态一律不匹配。中文输入法用 Ctrl+1..9 选候选词时
  // keydown 同样带 ctrlKey 且 key='1',此前会被 Ctrl+1 这类应用级快捷键整条抢走
  // (候选选择被吞)。只在组合中判,不影响非组合态下正常的 Ctrl+数字切标签页。
  if (event.isComposing) return false
  const isMac = isAppleKeyboardPlatform()

  const parts = keyCombo.toLowerCase().split('+')
  const targetKey = parts.pop()
  if (!targetKey) return false

  const wantCtrl = parts.includes('ctrl')
  const wantCmd = parts.includes('cmd') || parts.includes('meta')
  const wantShift = parts.includes('shift')
  const wantAlt = parts.includes('alt')
  const wantMod = parts.includes('mod')

  if (wantMod) {
    if (isMac ? !event.metaKey : !event.ctrlKey) return false
  }
  // Mac 兼容性(2026-07-30):Mac 上 wantCtrl 接受 ctrlKey || metaKey(Cmd),
  // 让 Mac 用户用 Cmd+X 触发 Ctrl+X 注册的快捷键(VS Code 标准行为)
  // Windows/Linux 上 wantCtrl 仍只接受 ctrlKey
  if (wantCtrl && !wantMod) {
    if (isMac) {
      if (!event.metaKey && !event.ctrlKey) return false
    } else {
      if (!event.ctrlKey) return false
    }
  }
  if (wantCmd && !event.metaKey) return false
  if (wantShift && !event.shiftKey) return false
  if (wantAlt && !event.altKey) return false

  // 严格匹配:未在组合中声明的 modifier 必须为 false
  // (修复前缺失此约束,导致 Ctrl+P 误匹配 Ctrl+Shift+P,Ctrl+Shift+P 永不触发)
  // Mac 兼容性(2026-07-30):wantCtrl=true 时,metaKey 是合法的,不返回 false
  if (!wantCtrl && !wantMod && event.ctrlKey && !event.metaKey) return false
  if (!wantCmd && !wantMod && event.metaKey && !event.ctrlKey) {
    // Mac 上 wantCtrl=true 时,metaKey 是合法的(wantCtrl 接受 metaKey),不返回 false
    if (!(isMac && wantCtrl)) return false
  }
  if (!wantShift && event.shiftKey) return false
  if (!wantAlt && event.altKey) return false

  return (event.key ?? '').toLowerCase() === targetKey // WebView2 偶发 key 为 undefined(IME/合成事件)
}

// ============================================================================
// Hook
// ============================================================================

/**
 * 全局快捷键管理器
 *
 * - 支持作用域过滤（global 作用域始终生效）
 * - 内置 5 个默认快捷键
 * - 帮助面板状态管理
 *
 * 用法：
 *   const { registerShortcut, setScope, showHelpPanel, toggleHelpPanel } = useGlobalShortcuts()
 */
export function useGlobalShortcuts(): UseGlobalShortcutsReturn {
  const [scope, setScopeState] = React.useState('global')
  const [showHelpPanel, setHelpPanel] = React.useState(false)
  // 改键表:首帧为空(SSR 无 localStorage),挂载后从本地读;跨标签页 storage 事件同步。
  const [overrides, setOverrides] = React.useState<ShortcutOverrideMap>({})

  React.useEffect(() => {
    setOverrides(readStoredOverrides())
    if (typeof window === 'undefined') return
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SHORTCUT_OVERRIDES_STORAGE_KEY) return
      setOverrides(readStoredOverrides())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const overridesRef = React.useRef(overrides)
  overridesRef.current = overrides

  const shortcutsRef = React.useRef<Map<string, ShortcutEntry>>(new Map())
  const toggleHelpPanelRef = React.useRef<() => void>(() => {})
  const listenersRef = React.useRef(new Set<() => void>())
  const versionRef = React.useRef(0)

  const subscribe = React.useCallback((cb: () => void) => {
    listenersRef.current.add(cb)
    return () => {
      listenersRef.current.delete(cb)
    }
  }, [])

  const emitChange = React.useCallback(() => {
    versionRef.current++
    listenersRef.current.forEach((l) => l())
  }, [])

  // 版本号必须"被读出来并当作 useMemo 依赖":此前只 useSyncExternalStore 触发重渲染,
  // 而 shortcuts 的依赖是 [scope] —— 注册发生在 effect 里(首帧 ref 还是空 Map),
  // scope 又几乎不变,导致 memo 永不重算,Ctrl+/ 帮助面板永远渲染 0 行(真机取证)。
  const shortcutsVersion = React.useSyncExternalStore(
    subscribe,
    () => versionRef.current,
    () => versionRef.current,
  )

  const toggleHelpPanel = React.useCallback(() => {
    setHelpPanel((v) => !v)
  }, [])
  toggleHelpPanelRef.current = toggleHelpPanel

  const setScope = React.useCallback((s: string) => {
    setScopeState(s)
  }, [])

  const registerShortcut = React.useCallback(
    (key: string, handler: () => void, sc?: string): (() => void) => {
      shortcutsRef.current.set(key, { handler, scope: sc ?? 'global' })
      emitChange()
      return () => {
        shortcutsRef.current.delete(key)
        emitChange()
      }
    },
    [emitChange],
  )

  const unregisterShortcut = React.useCallback(
    (key: string) => {
      shortcutsRef.current.delete(key)
      emitChange()
    },
    [emitChange],
  )

  // 注册默认快捷键
  React.useEffect(() => {
    const registered = new Set<string>()
    for (const def of DEFAULT_SHORTCUTS) {
      const handler = () => {
        if (def.event === '__toggle_help__') {
          toggleHelpPanelRef.current()
        } else if (def.event === '__cmd_k__') {
          // Ctrl+K 作用域判断:
          // - Monaco 编辑器聚焦 → 不派发(由 use-ide-shortcuts 直接派发 inline-edit)
          // - 其他场景 → 派发 open-chat(命令面板,向后兼容)
          if (typeof window === 'undefined') return
          const active = document.activeElement
          const inMonaco = !!active?.closest('.monaco-editor')
          if (inMonaco) return // 交给 use-ide-shortcuts
          window.dispatchEvent(new CustomEvent('global-shortcut:open-chat'))
        } else if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(def.event))
        }
      }
      shortcutsRef.current.set(def.action, {
        handler,
        scope: 'global',
        description: def.description,
        action: def.action,
        defaultKey: def.key,
      })
      registered.add(def.action)
    }
    emitChange()
    // 2026-08-02 修复:effect 重跑/卸载时移除本批注册的默认快捷键,
    // 避免 shortcutsRef.current 持续持有旧 handler 引用(GC 不会回收)
    return () => {
      for (const key of registered) {
        shortcutsRef.current.delete(key)
      }
      emitChange()
    }
  }, [emitChange])

  // 全局 keydown 监听
  React.useEffect(() => {
    if (typeof window === 'undefined') return

    const onKeyDown = (event: KeyboardEvent) => {
      const current = overridesRef.current
      for (const [, entry] of shortcutsRef.current) {
        // 作用域过滤：global 始终生效，其余需匹配当前作用域
        if (entry.scope !== 'global' && entry.scope !== scope) continue
        // 生效组合键 = 用户改键值(若有) else 出厂键
        const combo =
          entry.action && entry.defaultKey
            ? effectiveCombo(entry.defaultKey, entry.action, current)
            : entry.defaultKey
        if (!combo) continue
        if (matchShortcut(event, combo)) {
          event.preventDefault()
          entry.handler()
          break
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [scope])

  const shortcuts = React.useMemo<ShortcutInfo[]>(() => {
    const current = overridesRef.current
    return Array.from(shortcutsRef.current.entries()).map(([key, entry]) => {
      const action = entry.action
      const defaultKey = entry.defaultKey ?? key
      const overridden = !!action && current[action] !== undefined
      return {
        key: action ? effectiveCombo(defaultKey, action, current) : defaultKey,
        scope: entry.scope,
        description: entry.description,
        active: entry.scope === 'global' || entry.scope === scope,
        action,
        overridden,
      }
    })
  }, [scope, shortcutsVersion, overrides])

  const applyOverrides = React.useCallback((next: ShortcutOverrideMap) => {
    setOverrides(next)
    writeStoredOverrides(next)
  }, [])

  const setShortcutOverride = React.useCallback(
    (action: string, combo: string): ShortcutSetResult => {
      const def = DEFAULT_SHORTCUTS.find((d) => d.action === action)
      if (!def) return { ok: false, reason: 'unknown-action' }
      const normalized = normalizeCombo(combo)
      if (!normalized) return { ok: false, reason: 'invalid-combo' }

      // 冲突检测的输入是"此刻全部生效组合键"(含其它项的改键结果)
      const current = overridesRef.current
      const bindings: ShortcutBinding[] = DEFAULT_SHORTCUTS.map((d) => ({
        action: d.action,
        key: effectiveCombo(d.key, d.action, current),
      }))
      const conflict = findShortcutConflict({ action, combo: normalized, bindings })
      if (conflict) {
        return {
          ok: false,
          reason: 'conflict',
          conflictKey: conflict.key,
          conflictAction: conflict.action,
        }
      }

      const next: ShortcutOverrideMap = { ...current }
      // 改回出厂键 = 删掉这条覆盖(不留一条与出厂值相同的冗余记录)
      if (normalized === normalizeCombo(def.key)) delete next[action]
      else next[action] = normalized
      applyOverrides(next)
      return { ok: true, combo: normalized }
    },
    [applyOverrides],
  )

  const resetShortcut = React.useCallback(
    (action: string) => {
      const next: ShortcutOverrideMap = { ...overridesRef.current }
      delete next[action]
      applyOverrides(next)
    },
    [applyOverrides],
  )

  const resetAllShortcuts = React.useCallback(() => {
    applyOverrides({})
  }, [applyOverrides])

  return {
    registerShortcut,
    unregisterShortcut,
    setScope,
    scope,
    showHelpPanel,
    toggleHelpPanel,
    shortcuts,
    overrides,
    setShortcutOverride,
    resetShortcut,
    resetAllShortcuts,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
