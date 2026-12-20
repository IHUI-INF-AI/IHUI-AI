// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * SearchInputWeb —— 全项目唯一搜索框组件(packages/app/src/components/SearchInput.tsx)的 Web/扩展适配壳。
 *
 * 视觉/高度/圆角/描边/聚焦描边/清空按钮/语音入口全部由共享 SearchInput 经 react-native-web 渲染,
 * 本文件只负责把原 Web 端 SearchInput 的 DOM props 契约桥接到共享组件,不定义任何第二套样式:
 *   1) onChange(e.target.value 等) ↔ 共享组件的 onChangeText(text);
 *   2) onKeyDown(Enter 提交 / Escape 清空 / 方向键选择)挂到底层 <input> 的原生 keydown;
 *   3) ref 转发到底层 <input> DOM 节点(focus / select 兼容);
 *   4) name / id / autoComplete / spellCheck / aria-invalid / role / data-testid 等 DOM 属性补齐;
 *   5) Enter 提交(中文 IME 组合期保护 + 120ms 去重)与挂载聚焦;
 *   6) 明暗档:观察 <html class="dark">(Web 的 next-themes 与扩展的 useSystemTheme 都写这个 class)。
 *
 * 统一后 size / clearable / className 仅作兼容保留:全项目搜索框一律同一套 40 高输入井样式,
 * 输入框有值即显示清空钮。
 */

import * as React from 'react'
import type { SearchInputProps as RnSearchInputProps, SearchInputRef } from './SearchInput'

// 2026-12-20 首屏提速:RN 共享实现(经 react-native-web 渲染)改为按需加载。
// 此前本文件静态 import './SearchInput',把它连同整条 RN-web 运行时(约 276KB)钉进了
// lucide 图标共享块 —— 所有页面只为一个「搜索」图标就顺带下载整条 RN-web。
// 现在只有真正渲染搜索框时才拉取实现块;未加载前用等高占位,不抖动布局。
type RnSearchInputComponent = React.ComponentType<RnSearchInputProps>
let rnSearchInputComp: RnSearchInputComponent | null = null
let rnSearchInputPromise: Promise<RnSearchInputComponent> | null = null
function loadRnSearchInput(): Promise<RnSearchInputComponent> {
  if (rnSearchInputComp) return Promise.resolve(rnSearchInputComp)
  if (!rnSearchInputPromise) {
    rnSearchInputPromise = import('./SearchInput').then((m) => {
      rnSearchInputComp = m.SearchInput as unknown as RnSearchInputComponent
      return rnSearchInputComp
    })
  }
  return rnSearchInputPromise
}

// 本模块只在搜索面板/顶栏搜索入口按需加载时才会被评估;评估即启动共享实现预取,
// 与调用方渲染并行,避免「面板分包到位后再串行等实现分包」的第二段瀑布。
void loadRnSearchInput()

type LegacySearchInputSize = 'sm' | 'md' | 'lg'

export interface SearchInputProps extends Omit<
  React.ComponentPropsWithoutRef<'input'>,
  | 'size'
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'onChange'
  | 'onKeyDown'
  | 'placeholder'
  | 'className'
> {
  value?: string
  defaultValue?: string
  placeholder?: string
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
  /** 兼容保留:统一后不再分尺寸档(统一 40 高输入井) */
  size?: LegacySearchInputSize
  /** 兼容保留:统一后有值即显示清空钮 */
  clearable?: boolean
  /** 清空按钮无障碍名称(默认「清除」) */
  clearAriaLabel?: string
  /** 清空按钮 data-testid */
  clearTestId?: string
  /** 外层容器宽度/布局类(如 w-full max-w-xs) */
  wrapperClassName?: string
  /** 兼容保留:统一后输入框本体不再接受局部外观覆盖 */
  className?: string
  /** 回车提交(Web SearchBar 等场景;内部已做 IME 组合期保护与去重) */
  onSubmit?: () => void
  /** 挂载后聚焦底层 input(替代 jsx-a11y/no-autofocus 禁止的 autoFocus 属性) */
  focusOnMount?: boolean
  /** 搜索面板开合(受控,可选):不传则点搜索条自己开 */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** 搜索面板井下追加内容(历史 / 热门 / 联想等唯一落点,不再另起下拉层) */
  panelExtra?: React.ReactNode
  /** 面板底部键盘提示;列表无可点词时调用方传「Enter 搜索 · Esc 关闭」 */
  panelHint?: string
  /** 不渲染页面内触发条,只留搜索面板(外部按钮提供入口时用) */
  hideTrigger?: boolean
  /** 输入框测试标识(落到 <input data-testid>) */
  'data-testid'?: string
}

/** 观察 <html class="dark"> 得到当前明暗档(SSR/首帧统一按 light,挂载后同步) */
function useHtmlColorScheme(): 'light' | 'dark' {
  const [dark, setDark] = React.useState(false)
  React.useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    const root = document.documentElement
    const sync = () => setDark(root.classList.contains('dark'))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return dark ? 'dark' : 'light'
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(props, ref) {
    const {
      value,
      defaultValue,
      placeholder,
      onChange,
      onKeyDown,
      onClick,
      onSubmit,
      onFocus,
      onBlur,
      focusOnMount = false,
      wrapperClassName,
      clearAriaLabel,
      clearTestId,
      disabled = false,
      autoFocus = false,
      open,
      onOpenChange,
      panelExtra,
      panelHint,
      hideTrigger,
      name,
      id,
      autoComplete,
      spellCheck,
      maxLength,
      role,
      'aria-label': ariaLabel,
      'aria-invalid': ariaInvalid,
      'data-testid': dataTestId,
    } = props

    const colorScheme = useHtmlColorScheme()

    // 受控 / 非受控统一:非受控时组件内部镜像当前值,否则共享组件始终收到空串、清空按钮永不渲染。
    const isControlled = value !== undefined
    const [innerValue, setInnerValue] = React.useState<string>(
      typeof defaultValue === 'string' ? defaultValue : '',
    )
    const currentValue = isControlled ? String(value ?? '') : innerValue

    const wrapperRef = React.useRef<HTMLDivElement | null>(null)
    const [inputEl, setInputEl] = React.useState<HTMLInputElement | null>(null)
    const [RnSearchInput, setRnSearchInput] = React.useState<RnSearchInputComponent | null>(
      () => rnSearchInputComp,
    )
    React.useEffect(() => {
      if (RnSearchInput) return
      let alive = true
      void loadRnSearchInput().then((Comp) => {
        if (alive) setRnSearchInput(() => Comp)
      })
      return () => {
        alive = false
      }
    }, [RnSearchInput])
    const composingRef = React.useRef(false)
    const lastCompositionEndAtRef = React.useRef(0)
    const lastSubmitAtRef = React.useRef(0)
    const onKeyDownRef = React.useRef(onKeyDown)
    onKeyDownRef.current = onKeyDown
    const onClickRef = React.useRef(onClick)
    onClickRef.current = onClick
    const onFocusRef = React.useRef(onFocus)
    onFocusRef.current = onFocus
    const onBlurRef = React.useRef(onBlur)
    onBlurRef.current = onBlur

    // 搜索面板开合:默认壳自管,外部传 open 走受控
    const [innerOpen, setInnerOpen] = React.useState(false)
    const panelOpen = open ?? innerOpen
    const setPanelOpen = React.useCallback(
      (next: boolean) => {
        if (open === undefined) setInnerOpen(next)
        onOpenChange?.(next)
      },
      [open, onOpenChange],
    )

    // 输入本体只在搜索面板里,而面板经 RN Modal 渲染到 body(不在本壳子树内),
    // 所以节点只能由共享组件经 inputRef 交回来 —— 不能再靠 wrapperRef.querySelector。
    const bindNativeInput = React.useCallback((node: SearchInputRef | null) => {
      setInputEl((node as unknown as HTMLInputElement | null) ?? null)
    }, [])

    // 转发 ref 到底层 input 元素(callback ref / object ref 都支持)
    React.useEffect(() => {
      if (!inputEl) return
      if (typeof ref === 'function') ref(inputEl)
      else if (ref) (ref as { current: HTMLInputElement | null }).current = inputEl
      return () => {
        if (typeof ref === 'function') ref(null)
        else if (ref) (ref as { current: HTMLInputElement | null }).current = null
      }
    }, [inputEl, ref])

    // DOM 属性补齐:RNW TextInput 不透传的 input 属性在这里落到底层节点
    React.useEffect(() => {
      if (!inputEl) return
      inputEl.setAttribute('data-search-input', 'true')
      if (id) inputEl.setAttribute('id', id)
      else inputEl.removeAttribute('id')
      if (name) inputEl.setAttribute('name', name)
      else inputEl.removeAttribute('name')
      if (dataTestId) inputEl.setAttribute('data-testid', dataTestId)
      else inputEl.removeAttribute('data-testid')
      if (autoComplete) inputEl.setAttribute('autocomplete', autoComplete)
      if (spellCheck !== undefined) inputEl.setAttribute('spellcheck', String(spellCheck))
      if (maxLength !== undefined) inputEl.setAttribute('maxlength', String(maxLength))
      else inputEl.removeAttribute('maxlength')
      if (ariaInvalid !== undefined) {
        inputEl.setAttribute('aria-invalid', String(Boolean(ariaInvalid)))
      }
      inputEl.setAttribute('role', role ?? 'searchbox')
    }, [inputEl, id, name, dataTestId, autoComplete, spellCheck, maxLength, ariaInvalid, role])

    // onKeyDown:消费方按原生 KeyboardEvent 语义处理(key / preventDefault / stopPropagation / shiftKey)
    React.useEffect(() => {
      if (!inputEl) return
      const handler = (event: KeyboardEvent) => {
        onKeyDownRef.current?.(event as unknown as React.KeyboardEvent<HTMLInputElement>)
      }
      inputEl.addEventListener('keydown', handler)
      return () => inputEl.removeEventListener('keydown', handler)
    }, [inputEl])

    // Esc 关闭:必须挂在 input 本身上 —— RNW 的 TextInput 会自己吃掉 keydown,
    // 只挂 document 的话,焦点在输入框里按 Esc 收不到(2026-12-18 实测)。
    React.useEffect(() => {
      if (!inputEl || !panelOpen) return
      const handler = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        setPanelOpen(false)
      }
      inputEl.addEventListener('keydown', handler)
      return () => inputEl.removeEventListener('keydown', handler)
    }, [inputEl, panelOpen, setPanelOpen])

    // onClick:消费方按原生 MouseEvent 语义处理(如表格列过滤框 stopPropagation 防触发排序)
    React.useEffect(() => {
      if (!inputEl) return
      const handler = (event: MouseEvent) => {
        onClickRef.current?.(event as unknown as React.MouseEvent<HTMLInputElement>)
      }
      inputEl.addEventListener('click', handler)
      return () => inputEl.removeEventListener('click', handler)
    }, [inputEl])

    // 外部 onFocus / onBlur 以原生事件桥接,消费方拿到的事件语义与原 <input> 一致
    React.useEffect(() => {
      if (!inputEl) return
      const handleFocus = (event: FocusEvent) => {
        onFocusRef.current?.(event as unknown as React.FocusEvent<HTMLInputElement>)
      }
      const handleBlur = (event: FocusEvent) => {
        onBlurRef.current?.(event as unknown as React.FocusEvent<HTMLInputElement>)
      }
      inputEl.addEventListener('focus', handleFocus)
      inputEl.addEventListener('blur', handleBlur)
      return () => {
        inputEl.removeEventListener('focus', handleFocus)
        inputEl.removeEventListener('blur', handleBlur)
      }
    }, [inputEl])

    // 中文输入法选词阶段按 Enter 是"确认候选词",不是"提交搜索"
    React.useEffect(() => {
      if (!inputEl) return
      const handleCompositionStart = () => {
        composingRef.current = true
      }
      const handleCompositionEnd = () => {
        composingRef.current = false
        lastCompositionEndAtRef.current = Date.now()
      }
      inputEl.addEventListener('compositionstart', handleCompositionStart)
      inputEl.addEventListener('compositionend', handleCompositionEnd)
      return () => {
        inputEl.removeEventListener('compositionstart', handleCompositionStart)
        inputEl.removeEventListener('compositionend', handleCompositionEnd)
      }
    }, [inputEl])

    // 挂载即聚焦:面板形态下「聚焦」= 先开搜索面板,等输入本体挂上再 focus
    React.useEffect(() => {
      if (!focusOnMount) return
      setPanelOpen(true)
    }, [focusOnMount, setPanelOpen])

    React.useEffect(() => {
      if (!focusOnMount || !inputEl) return
      const timer = window.setTimeout(() => inputEl.focus(), 0)
      return () => window.clearTimeout(timer)
    }, [focusOnMount, inputEl])

    const emitChange = React.useCallback(
      (text: string) => {
        if (!isControlled) setInnerValue(text)
        if (!onChange) return
        const target = { value: text, name } as unknown as HTMLInputElement
        // 伪造的 ChangeEvent 必须补齐 currentTarget(与 target 同指),否则消费方读
        // e.currentTarget.value 会抛 undefined;type/nativeEvent 供 react-hook-form 等库读取。
        const event = {
          type: 'change',
          target,
          currentTarget: target,
          nativeEvent: { text, target },
          preventDefault: () => {},
          stopPropagation: () => {},
          persist: () => {},
        } as unknown as React.ChangeEvent<HTMLInputElement>
        onChange(event)
      },
      [isControlled, name, onChange],
    )

    const handleSubmit = React.useCallback(() => {
      if (!onSubmit) return
      if (composingRef.current) return
      // 选词确认那一下 Enter 的 keydown 早于 compositionend,按"刚结束组合"再挡 150ms
      if (Date.now() - lastCompositionEndAtRef.current < 150) return
      const now = Date.now()
      if (now - lastSubmitAtRef.current < 120) return
      lastSubmitAtRef.current = now
      onSubmit()
    }, [onSubmit])

    return (
      <div
        ref={wrapperRef}
        className={wrapperClassName ? `relative ${wrapperClassName}` : 'relative'}
      >
        {RnSearchInput ? (
          <RnSearchInput
            value={currentValue}
            onChangeText={emitChange}
            placeholder={placeholder}
            maxLength={maxLength}
            accessibilityLabel={ariaLabel}
            onSubmit={onSubmit ? handleSubmit : undefined}
            autoFocus={autoFocus}
            voiceEnabled={false}
            disabled={disabled}
            colorScheme={colorScheme}
            testID={dataTestId}
            clearAriaLabel={clearAriaLabel}
            clearTestID={clearTestId}
            inputRef={bindNativeInput}
            open={panelOpen}
            onOpenChange={setPanelOpen}
            panelExtra={panelExtra}
            panelHint={panelHint}
            hideTrigger={hideTrigger}
          />
        ) : (
          <div
            aria-hidden="true"
            style={{
              height: 40,
              width: '100%',
              borderRadius: 8,
              background: 'var(--color-muted, rgba(0,0,0,0.05))',
            }}
          />
        )}
      </div>
    )
  },
)

SearchInput.displayName = 'SearchInput'
