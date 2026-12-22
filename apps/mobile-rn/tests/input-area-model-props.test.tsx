// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// InputArea 模型按钮族(票:HomeScreen 已在传 onOpenModelSelect / selectedModelName /
// onClearModel / onOpenModelConfig 四枚 props,而组件没有这四处声明 ⇒ tsc TS2322、CI 必需作业红)。
//
// 本套件钉的是**装车后的行为**,不是类型:
//  ① 四枚 props 全可选 ⇒ 一枚都不传时,渲染结果必须与补这一族之前逐字一致(用 innerHTML 等值证);
//  ② 按钮真的把点击接到调用方回调上(变异自证:把 onPress 换成空函数,② 这一条当场翻红);
//  ③ 排在「+」之前(HomeScreen 定的序:展开钮 → 模型 → 「+」→ 发送);
//  ④ 样式契约走单一源头:圆角取 chip 档、描边取中性档(墨档描边违反 AGENTS §4),图标必须是矢量;
//  ⑤ 组件内文案一律取 t()(chat.modelAuto / selectModel / clearModel / modelConfig),端内零第二份
//     字面量 ⇒ 渲染必须挂 I18nProvider(useI18n 在 Provider 外即抛,同 use-ui-text-field 那条的处置)。
// 下面的 TEXT 是 zh-CN 词表现值(测试文件按 §19 的口径允许写中文用例串;词表改了本套件会红,
// 这是有意的:界面文案变了必须由改文案的人同时更新取证)。
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, within } from '@testing-library/react'

import { InputArea, type InputAreaProps } from '../src/components/InputArea'
import { I18nProvider } from '../src/i18n'
import { tokens } from '../src/theme/active-tokens'
import { rnRadius, rnRadiusFor } from '@ihui/design-tokens'

/** 大输入框态的最小真实调用形参(与 HomeScreen 那段同形:showVoiceMic + 不传折叠) */
const BASE: InputAreaProps = {
  value: '',
  onChangeText: () => {},
  placeholder: '请输入您的问题,或长按说话',
  onSubmit: () => {},
  showVoiceMic: true,
}

const TEXT = { auto: '自动', select: '选择模型', clear: '清除模型', config: '模型配置' } as const

function renderArea(extra: Partial<InputAreaProps>) {
  return render(
    <I18nProvider>
      <InputArea {...BASE} {...extra} />
    </I18nProvider>,
  )
}

/**
 * 共享 RN 替身(`tests/__mocks__/react-native.ts`)把 RN 的 `accessibilityLabel`
 * **映射成 web 的 `aria-label`** —— 不映射的话 React DOM 会把这个未知属性丢掉,
 * RTL 的 getByLabelText 也就检索不到无障碍文案(该替身补这条的立因写在它自己头注里)。
 * ⇒ 本套件的取元素口径必须跟替身同一套:主查 `aria-label`,兼容旧直通属性,
 * 两者都查不到才算"没有这枚钮"。图标钮没有文字,只能按属性取,不能 getByRole。
 */
function buttonByLabel(container: HTMLElement, label: string): HTMLElement | undefined {
  for (const el of container.querySelectorAll('button')) {
    if (el.getAttribute('aria-label') === label) return el as HTMLElement
    if (el.getAttribute('accessibilityLabel') === label) return el as HTMLElement
  }
  return undefined
}

function mustButton(container: HTMLElement, label: string): HTMLElement {
  const el = buttonByLabel(container, label)
  if (!el) throw new Error(`缺 accessibilityLabel="${label}" 的按钮(本用例要求它存在)`)
  return el
}

function mustButtonOf(node: Element | null): HTMLElement {
  if (!node) throw new Error('模型文案没有落在可点控件里(.closest("button") 取到空)')
  return node as HTMLElement
}

/** jsdom 把 style 里的颜色序列化成 rgb(...)。归一化只用浏览器自己那套换算(两边同走一次),
 *  绝不在测试里另抄一份色值表 —— 那就是 §22c 禁的第二份真相。 */
function cssColor(value: string): string {
  const probe = document.createElement('div')
  probe.style.color = value
  return probe.style.color
}

describe('InputArea 模型按钮族', () => {
  it('四枚 props 一枚都不传时:整族不渲染,且 DOM 与"显式传 undefined"逐字节相同', () => {
    const absent = renderArea({})
    const undef = renderArea({
      onOpenModelSelect: undefined,
      selectedModelName: undefined,
      onClearModel: undefined,
      onOpenModelConfig: undefined,
    })
    expect(undef.container.innerHTML).toBe(absent.container.innerHTML)
    // 本族三枚控件一律不存在(旧行为零回归)。查询必须锁在自己的 container 上 ——
    // RTL 的 queryByText 默认打 document.body,同一条里两次 render 会互相串台。
    expect(within(absent.container).queryByText(TEXT.auto)).toBeNull()
    expect(buttonByLabel(absent.container, TEXT.select)).toBeUndefined()
    expect(buttonByLabel(absent.container, TEXT.clear)).toBeUndefined()
    expect(buttonByLabel(absent.container, TEXT.config)).toBeUndefined()
  })

  it('只传 selectedModelName 而不传任何回调时仍然不渲染(新能力必须显式开启)', () => {
    const { container } = renderArea({ selectedModelName: 'GLM-5.2' })
    expect(within(container).queryByText('GLM-5.2')).toBeNull()
    expect(buttonByLabel(container, TEXT.select)).toBeUndefined()
  })

  it('传 onOpenModelSelect:未选模型显示「自动」,点击把它交给调用方(点击必须有回调证据)', () => {
    const onOpenModelSelect = vi.fn()
    const { container } = renderArea({ onOpenModelSelect })
    const label = within(container).getByText(TEXT.auto)
    fireEvent.click(mustButtonOf(label.closest('button')))
    expect(onOpenModelSelect).toHaveBeenCalledTimes(1)
  })

  it('selectedModelName 非空:显示模型名而非「自动」,并给出"已选"的可见状态档', () => {
    const { container } = renderArea({
      onOpenModelSelect: () => {},
      selectedModelName: 'GLM-5.2',
    })
    expect(within(container).queryByText(TEXT.auto)).toBeNull()
    const name = within(container).getByText('GLM-5.2')
    expect(mustButtonOf(name.closest('button'))).toBeDefined()
    // 已选 = 主文字档,未选(下一条)= 次要文字档:两态必须看得出区别
    expect(name.style.color).toBe(cssColor(tokens.text.primary))
  })

  it('未选态与已选同取主文字档(2026-11-23 对齐 web 触发钮,不再靠颜色区分自动/已选)', () => {
    const { container } = renderArea({ onOpenModelSelect: () => {} })
    const auto = within(container).getByText(TEXT.auto)
    expect(auto.style.color).toBe(cssColor(tokens.text.primary))
  })

  it('清除钮:onClearModel 且"已有所选"才出现,点击调 onClearModel;「自动」态没有可清除对象', () => {
    const onClearModel = vi.fn()
    const auto = renderArea({ onOpenModelSelect: () => {}, onClearModel })
    expect(buttonByLabel(auto.container, TEXT.clear)).toBeUndefined()

    const picked = renderArea({
      onOpenModelSelect: () => {},
      onClearModel,
      selectedModelName: 'Kimi-K3',
    })
    fireEvent.click(mustButton(picked.container, TEXT.clear))
    expect(onClearModel).toHaveBeenCalledTimes(1)
    // 「自动」那一版里没有这枚钮:存在性由"已有所选"决定,不是常驻
    expect(within(auto.container).queryByText('Kimi-K3')).toBeNull()
  })

  it('自动路由名归一:后端「智能路由 (智汇AI)」在卡上也必须显示「自动」,且没有可清除对象', () => {
    const { container } = renderArea({
      onOpenModelSelect: () => {},
      onClearModel: () => {},
      selectedModelName: '智能路由 (智汇AI)',
    })
    expect(within(container).getByText(TEXT.auto)).toBeDefined()
    expect(within(container).queryByText('智能路由')).toBeNull()
    expect(buttonByLabel(container, TEXT.clear)).toBeUndefined()
  })

  it('配置入口不再占工具条:长按模型钮才触发 onOpenModelConfig,点击仍开模型列表', () => {
    const onOpenModelConfig = vi.fn()
    const onOpenModelSelect = vi.fn()
    const { container } = renderArea({
      onOpenModelSelect,
      onOpenModelConfig,
      selectedModelName: 'GLM-5.2',
    })
    // 2026-12-07:滑杆钮从卡面工具条收进模型选择弹层,卡上不再有「模型配置」按钮
    expect(buttonByLabel(container, TEXT.config)).toBeUndefined()
    const chip = mustButton(container, 'GLM-5.2')
    fireEvent.contextMenu(chip)
    expect(onOpenModelConfig).toHaveBeenCalledTimes(1)
    fireEvent.click(chip)
    expect(onOpenModelSelect).toHaveBeenCalledTimes(1)
  })

  it('顺序契约:对齐 web 工具条「+ 在左、模型钮/语音/发送在右」', () => {
    const { container } = renderArea({ onPlusToggle: () => {}, onOpenModelSelect: () => {} })
    const chip = mustButtonOf(within(container).getByText(TEXT.auto).closest('button'))
    const plus = mustButton(container, '展开面板')
    // plus 跟随 chip 的文档位置在前 ⇒「+」排在模型钮之前，与 web .ai-input-toolbar 同序
    expect(chip.compareDocumentPosition(plus) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })

  it('样式契约:圆角取 control 档、ghost 无边框无底色、图标是矢量 SVG', () => {
    const { container } = renderArea({ onOpenModelSelect: () => {} })
    const chip = mustButtonOf(within(container).getByText(TEXT.auto).closest('button'))
    // RN 替身把 style 摊平成 DOM style;React 给非 unitless 数值补 px
    //
    // 圆角取 **control** 档,不是 chip 档:这一档的权威侧是 web 端 model-selector 触发钮
    // (`h-8 … rounded-md`),RN 侧镜像它 ⇒ 跨端同值(改这一档必须先改 web 那个 rounded-md,
    // 否则门 128 跨端几何会分叉)。下面三句是连锁锁:组件取值 → 角色档 → 档位表,
    // 任一侧被改成字面量或换了角色,都会在这里断。
    expect(chip.style.borderRadius).toBe(`${rnRadiusFor.control}px`)
    expect(rnRadiusFor.control).toBe(rnRadius.md)
    // 2026-11-26 机主定档:4px 档已删除,控件/导航/chip 统一 6px;
    // 这里锁住的是「取 control 角色档」这一结构,不是某个历史字面量。
    expect(rnRadius.md).toBe(6)
    // 2026-11-23 用户定档:模型钮与 web 触发钮一样 ghost 化 —— 无描边、无底色,
    // 不再用旧灰框;「有边框」在这一格等于跨端不同形。
    expect(chip.style.borderColor).toBe('')
    expect(chip.style.borderWidth || '').toBe('')
    // 共享 Button ghost 变体显式写 backgroundColor:'transparent'(透明 = 无底色),旧手写 Pressable 省略该键。
    expect(['', 'transparent']).toContain(chip.style.backgroundColor)
    expect(chip.style.height).toBe('32px')
    // 2026-12-07:自动路由统一显示「自动」,具体模型名按 128 截断;原 200 会把
    // 加号/语音笔记/发送挤出 360dp 工具条。128 的取值依据见 InputArea.catChip 注释。
    expect(chip.style.maxWidth).toBe('128px')
    // 墨档禁入描边(AGENTS §4「描边不得取墨档」)
    for (const ink of [tokens.brand.DEFAULT, tokens.brand.foreground, tokens.text.primary]) {
      expect(chip.style.borderColor).not.toBe(cssColor(ink))
    }
    // 图标必须是 lucide 矢量组件,不得 emoji / 字符当图标
    expect(chip.querySelector('svg')).not.toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
