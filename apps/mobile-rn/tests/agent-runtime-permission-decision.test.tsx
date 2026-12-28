// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D55/G-66 取证用例:mobile-rn 运行时权限决策徽章**不得**直显英文枚举。
//
// 覆盖三层(缺一层就是假绿):
//  ① 渲染层 —— 真组件 AgentRuntimePanel + 真 I18nProvider(端内 messages 由
//     `mergeMessages(shared, mobile-rn)` 生成,词值来自 packages/i18n/messages 的**真实词包**,
//     测试内不写任何字面映射);
//  ② 取值层 —— `allow|ask|deny` 权限矩阵与 15 值步骤决策集**两条都不中时必须原样返回**
//     (审批语境把未知值猜成"已放行"会直接误导用户的授权决定);
//  ③ 回显层 —— 缺键/喷键名(`stepDecision.perm.deny`)一律拦红。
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

// 不在此重写 `vi.mock('react-native')`:vitest.config 已把 react-native alias 到
// tests/__mocks__/react-native.ts(含 Appearance/Platform/Animated/ref)。本文件曾自带
// 一份 6 键 stub,主题层一旦在模块求值期取 Appearance 就整文件加载失败(0 用例、红而不响)。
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

// '@ihui/shared' 与 '@ihui/shared/constants' 在 vitest.config 里 alias 到**同一个** mock 文件,
// 故本 mock 会一并接管常量:用 importOriginal 兜住原有导出,只替换 useAgentRuntime,
// 并用真实源码的 chat barrel(@ihui/shared/chat → packages/shared/src/chat/index.ts)覆盖
// permissionDecisionWord / toolDisplayKey —— 被测函数必须是真身,不能是 stub。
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
      sessionId: 'sess-perm-decision',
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
function renderWithDecision(decision: string): string {
  fixture.permission = {
    mode: 'default',
    toolName: 'mcp__ihui_demo__query_index', // 动态名:不走内置工具映射,不干扰本用例断言
    dangerLevel: 'high',
    decision,
  }
  const { container } = render(<AgentRuntimePanel />, { wrapper })
  return container.textContent ?? ''
}

// 真实词包(只读取,不在测试里重述词值):zh-CN 的 stepDecision.perm.deny
const sharedZhCN = JSON.parse(
  readFileSync(join(__dirname, '../../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
) as { stepDecision: { perm: Record<string, string>; decision: Record<string, string> } }

const DENY_WORD = sharedZhCN.stepDecision.perm.deny
const AUTO_SKIP_WORD = sharedZhCN.stepDecision.decision.autoSkipApproval

describe('AgentRuntimePanel 权限决策徽章(mobile-rn):不直显英文枚举', () => {
  beforeEach(() => {
    fixture.permission = null
  })

  it('词包自检:deny / auto_skip_approval 的中文词值确实来自真实 shared 包', () => {
    expect(DENY_WORD).toBe('已拒绝')
    expect(AUTO_SKIP_WORD).toBe('自动批准(免审批)')
  })

  it('权限矩阵取值 deny → 「已拒绝」,原始枚举不出现', () => {
    const text = renderWithDecision('deny')
    expect(text).toContain(DENY_WORD)
    expect(text).not.toContain('deny')
    expect(text).not.toContain('stepDecision.')
  })

  it('步骤决策取值 auto_skip_approval → 「自动批准(免审批)」,原始枚举不出现', () => {
    const text = renderWithDecision('auto_skip_approval')
    expect(text).toContain(AUTO_SKIP_WORD)
    expect(text).not.toContain('auto_skip_approval')
    expect(text).not.toContain('stepDecision.')
  })

  it('未知取值 maybe_allow → 原样显示,且绝不猜成语义态', () => {
    const text = renderWithDecision('maybe_allow')
    expect(text).toContain('maybe_allow')
    expect(text).not.toContain('已放行') // allow 的词值 —— 猜成放行即误导授权决定
    expect(text).not.toContain('已自动批准')
    expect(text).not.toContain('stepDecision.')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
