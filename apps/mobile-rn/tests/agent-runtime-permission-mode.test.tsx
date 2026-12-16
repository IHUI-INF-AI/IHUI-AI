// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D111/G-159:审批面板(AgentRuntimePanel)档名渲染 —— permission 帧上的 mode
// **不得**裸显后端英文枚举(如 `acceptEdits`),必须走共享词表取档名。
//
// 覆盖三层(口径同 agent-runtime-permission-decision.test.tsx,缺一层就是假绿):
//  ① 渲染层 —— 真组件 AgentRuntimePanel + 真 I18nProvider,词值来自
//     packages/i18n/messages/mobile-rn 的**真实词包**,测试内不写任何字面映射;
//  ② 档名映射 —— 五档 wire 拼写 + camel 别名 + 历史别名(auto/accept-all/read-only/plan-only),
//     取词链路 permissionTierWordKeys → @ihui/types 唯一真源(注册表派生,非第二份清单);
//  ③ 未知档 —— 认不出的值必须落「未知模式」,**绝不**静默显示成「默认模式」(授权误导)。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '../src/i18n'

// vi.hoisted:工厂在模块初始化期执行,fixture 必须先于 vi.mock 工厂存在
const fixture = vi.hoisted(() => ({
  permission: null as {
    mode: string
    toolName?: string
    dangerLevel?: string
    decision: string
  } | null,
}))

vi.mock('@ihui/api-client', () => ({
  executeAgentRuntimeStream: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@ihui/ui-native', () => ({
  // 2026-12-15:徽标单源(badgeBox/badgeTextStyle + 三档几何)同属 ui-native 公共出口。
  // 整包 mock 后缺一枚,徽标一渲染就抛「No "badgeBox" export」。
  badgeBox: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6 },
  badgeTextStyle: { fontSize: 12, fontWeight: '600' },
  BADGE_PADDING_X: 10,
  BADGE_PADDING_Y: 2,
  BADGE_RADIUS: 6,
  Checkbox: () => null,
  Radio: () => null,
  // 2026-12-14:buttonAppearance/buttonForeground 是按钮单一档新增的纯函数出口。
  // 整包 mock 后必须给符号,否则 StyleSheet 里一展开就抛
  // 「No "buttonAppearance" export is defined on the "@ihui/ui-native" mock」。
  buttonAppearance: () => ({
    minHeight: 36,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  }),
  buttonForeground: () => '#000',
  // 2026-12-14:玻璃弹层三件套(弹层遮罩浓度唯一源 modalScrim + Provider/Surface)。
  // 同属 ui-native 公共出口,整包 mock 后缺一枚就在挂载期抛。
  ModalHost: ({ children }: { children?: unknown }) => children,
  ModalPanel: ({ children }: { children?: unknown }) => children,
  modalScrim: () => 'rgba(0,0,0,0.3)',
  // 2026-12-14:按钮基座与同窗弹层宿主同属 ui-native 公共出口。
  // Button 替身保留 children(套件靠文字找按钮)与 onPress(点击要能触发业务),
  // 渲染成带 onClick 的元素;写成 () => null 会把按钮文字一起吞掉。
  Button: (props: { children?: unknown; onPress?: () => void; disabled?: boolean }) =>
    createElement(
      'div',
      { onClick: props.disabled ? undefined : props.onPress },
      props.children as never,
    ),
  SameWindowModalHost: () => null,
  // R18 外链单源:openExternal 是纯函数(真实现可留),setOpenExternalFailureHandler
  // 由 AppConfirmHost 挂载期调用 —— 整包 mock 后必须给符号,否则提示栈一挂就崩。
  openExternal: async () => true,
  setOpenExternalFailureHandler: () => {},
  setOpenAppSettingsFailureHandler: () => {},

  // AppModal:端内 components/common/AppModal.tsx 是 ui-native 的纯 re-export,
  // 整包 mock 后必须在这里补一个能挂载 children 的替身,否则弹层一开就崩
  AppModal: (props: { visible?: boolean; children?: unknown }) =>
    props.visible === false ? null : props.children,
  // 新出口替身(R8 Refreshable / R9 AppImage / R10 KeyboardAware / R11 log):
  // 真实组件依赖原生模块,测试里只需符号存在且 children 能透传
  Refreshable: () => null,
  AppImage: () => null,
  KeyboardAware: (p: { children?: unknown }) => p.children,
  log: { debug() {}, info() {}, warn() {}, error() {} },
  setLogLevel() {},
  Input: (props: { value?: string; placeholder?: string; [k: string]: unknown }) =>
    createElement('input', { value: props.value ?? '', placeholder: props.placeholder }),
  Loading: () => createElement('div', null, 'loading'),
  Tappable: (props: { children?: ReactNode; onPress?: () => void }) =>
    createElement(
      'button',
      { onClick: props.onPress },
      typeof props.children === 'function'
        ? (props.children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false })
        : props.children,
    ),
}))

// '@ihui/shared' alias 到 mock 文件,chat barrel 由 vitest.config alias 到真实源码;
// 用 importOriginal 兜住原有导出,只替换 useAgentRuntime,chat 取词函数用真身。
vi.mock('@ihui/shared', async (importOriginal) => {
  const base = await importOriginal<Record<string, unknown>>()
  const chat = await import('@ihui/shared/chat')
  return {
    ...base,
    ...chat,
    useAgentRuntime: () => ({
      status: 'running' as const,
      input: '',
      setInput: () => {},
      sessionId: 'sess-perm-mode',
      plan: null,
      output: '',
      error: null,
      permission: fixture.permission,
      handleSend: async () => {},
      handleStop: () => {},
      handleClear: () => {},
    }),
  }
})

// vi.mock 由 vitest 提升到文件顶部,此处静态 import 真实组件不影响 mock 生效
import { AgentRuntimePanel } from '../src/components/AgentRuntimePanel'

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>

/** 渲染带权限事件的面板,返回整棵树的可见文本 */
function renderWithMode(mode: string): string {
  fixture.permission = {
    mode,
    toolName: 'mcp__ihui_demo__query_index', // 动态名:不走内置工具映射,不干扰本用例断言
    dangerLevel: 'high',
    decision: 'deny', // 审批结果词已有专测覆盖,此处固定不干扰档名断言
  }
  const { container } = render(<AgentRuntimePanel />, { wrapper })
  return container.textContent ?? ''
}

// 真实词包(只读取,不在测试里重述词值):mobile-rn zh-CN 的 permissionTier.mode.*
const zhCN = JSON.parse(
  readFileSync(join(__dirname, '../../../packages/i18n/messages/mobile-rn/zh-CN.json'), 'utf8'),
) as {
  permissionTier: { label: string; mode: Record<string, { title: string; desc: string }> }
  agent: { runtimePermissionMode: string }
}

// 缺键时落空串,由下方"词包自检"用例咬红(不静默放过词包漂移)
const modeWords = zhCN.permissionTier.mode
const TIER_TITLES: Readonly<Record<string, string>> = {
  default: modeWords.default?.title ?? '',
  plan: modeWords.plan?.title ?? '',
  'accept-edits': modeWords['accept-edits']?.title ?? '',
  'bypass-permissions': modeWords['bypass-permissions']?.title ?? '',
  unknown: modeWords.unknown?.title ?? '',
}

describe('AgentRuntimePanel 审批档名(mobile-rn):不直显英文枚举、未知档不落 default', () => {
  beforeEach(() => {
    fixture.permission = null
  })

  it('词包自检:五档 + unknown 的档名互异且非空', () => {
    const titles = Object.values(TIER_TITLES)
    for (const title of titles) {
      expect(title?.length ?? 0).toBeGreaterThan(0)
    }
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('五档 wire 拼写逐一渲染出对应档名,档名行在位', () => {
    for (const [tier, title] of Object.entries(TIER_TITLES)) {
      const text = renderWithMode(tier)
      // 审批面板的行 label 是既有键 agent.runtimePermissionMode(「模式」),档名值走 permissionTier 词表
      expect(text).toContain(zhCN.agent.runtimePermissionMode)
      expect(text).toContain(title)
    }
  })

  it('camel 别名归一:acceptEdits / bypassPermissions 显示档名,裸枚举不出现', () => {
    const acceptText = renderWithMode('acceptEdits')
    expect(acceptText).toContain(TIER_TITLES['accept-edits'])
    expect(acceptText).not.toContain('acceptEdits')

    const bypassText = renderWithMode('bypassPermissions')
    expect(bypassText).toContain(TIER_TITLES['bypass-permissions'])
    expect(bypassText).not.toContain('bypassPermissions')
  })

  it('历史别名归一:auto→接受编辑、accept-all→绕过权限、read-only/plan-only→只读计划', () => {
    expect(renderWithMode('auto')).toContain(TIER_TITLES['accept-edits'])
    expect(renderWithMode('accept-all')).toContain(TIER_TITLES['bypass-permissions'])
    expect(renderWithMode('read-only')).toContain(TIER_TITLES.plan)
    expect(renderWithMode('plan-only')).toContain(TIER_TITLES.plan)
  })

  it('未知档 garbage → 「未知模式」,绝不静默显示成「默认模式」', () => {
    const text = renderWithMode('garbage-mode')
    expect(text).toContain(TIER_TITLES.unknown)
    expect(text).not.toContain(TIER_TITLES.default)
    expect(text).not.toContain('garbage-mode')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
