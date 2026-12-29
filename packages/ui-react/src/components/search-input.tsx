// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * SearchInput — Web / 扩展端的搜索框唯一实现(2026-12-20 李总 Web 原生红线)。
 *
 * 为什么 Web 必须自己实现:
 *   此前的 Web 版 SearchInput 只是把 @ihui/rn-app/components/SearchInputWeb 转出,
 *   底层是 RN 的 View/TextInput 经 react-native-web 转成 DOM;所有使用 SearchInput 的
 *   Web 页面因此都带上了 RN 移动端样式,也绕过了 check-web-native-screen-policy 的扫描面。
 *   现在 Web 端用纯 DOM + Tailwind + @ihui/ui-react 的 Radix Dialog 基座重写,RN 端仍用
 *   packages/app/src/components/SearchInput.tsx(原生 RN 组件),两端各自原生、只共享契约。
 *
 * 视觉与交互契约(与 RN 端保持同一份规格,不引入第二套搜索框语言):
 *   - 默认是页内即时输入框:40 高 / control 圆角 / 1px line.container 描边 / surface.inputBg 底,
 *     放大镜 + 输入框 + 清空钮 + trailingSlot,输入直接回写 onChange(筛选条/下拉菜单等内嵌场景);
 *   - 仅当传入面板专属属性(panelExtra / panelHint / open / onOpenChange / hideTrigger / focusOnMount)
 *     时才走「常驻搜索条 → 顶部搜索面板」形态(全站搜索等需要二次展开的场景);
 *   - 顶部搜索面板:居中小卡片(宽 520 / 距顶 8vh / 面板圆角 / card 底 / 阴影),
 *     面板内是无框、无填充的 44 高输入行(20 放大镜 + 17 号大字),下方挂 panelExtra,
 *     底部是 keyboard 提示;遮罩压暗,点击面板外 / Esc / 取消关闭;
 *   - 受控 value / 非受控 defaultValue 统一;onChange 事件语义与原生 <input> 一致;
 *   - Enter 提交(IME 组合期保护 + 120ms 去重),Esc 关闭,关闭后焦点回到打开前元素;
 *   - 打开时给 body 挂 data-search-panel-open,页面内所有触发条(自带 data-search-trigger)让位。
 */

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Search, X } from 'lucide-react'
import { guardEscKeyDown, mergeEscStackRef, useEscStackId } from '../lib/use-esc-stack'
import { useWorkspacePortalContainer } from '../lib/workspace-portal'
import { cn } from '../lib/utils'
import { Button } from './button'
import { Input } from './input'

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
  /** 兼容保留:统一后不再分尺寸档(统一 40 高搜索条) */
  size?: LegacySearchInputSize
  /** 兼容保留:统一后有值即显示清空钮 */
  clearable?: boolean
  /** 清空按钮无障碍名称(默认「清空搜索」) */
  clearAriaLabel?: string
  /** 清空按钮 data-testid */
  clearTestId?: string
  /** 外层容器宽度/布局类(如 w-full max-w-xs) */
  wrapperClassName?: string
  /**
   * 外观形态:
   * - default:独立搜索框,自带 40 高、描边与卡片底色(页面筛选条用);
   * - bare:无边框、透明底,嵌进已有浮层/面板容器时使用,避免在面板里再叠一层输入框底色与描边。
   */
  variant?: 'default' | 'bare'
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
  /** 放大镜点击回调(默认放大镜是纯图标;传了即成为「立即重查」入口) */
  onSearchIconPress?: () => void
  /** 尾随入口槽:语音/图片等业务按钮,渲染在清除之后 */
  trailingSlot?: React.ReactNode
  /** 输入框测试标识(落到 <input data-testid>) */
  'data-testid'?: string
}

const SEARCH_PANEL_OPEN_ATTR = 'data-search-panel-open'
const DEFAULT_PANEL_HINT = '↑↓ 选择 · Enter 搜索 · Esc 关闭'
const PANEL_HINT_SEPARATOR = ' · '

interface PanelHintSegment {
  key: string
  label: string
}

/** 把「↑↓ 选择 · Enter 搜索 · Esc 关闭」拆成键帽 + 说明;拆不出来原样显示。 */
function parsePanelHint(hint: string): PanelHintSegment[] | null {
  const segments: PanelHintSegment[] = []
  for (const part of hint.split(PANEL_HINT_SEPARATOR)) {
    const match = /^(\S+)\s+(.+)$/.exec(part.trim())
    if (!match) return null
    const key = match[1]
    const label = match[2]
    if (!key || !label) return null
    segments.push({ key, label })
  }
  return segments.length > 0 ? segments : null
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(props, ref) {
    const {
      value,
      placeholder,
      onChange,
      onKeyDown,
      onSubmit,
      focusOnMount = false,
      wrapperClassName,
      variant = 'default',
      clearAriaLabel = '清空搜索',
      clearTestId,
      disabled = false,
      autoFocus = false,
      open,
      onOpenChange,
      panelExtra,
      panelHint,
      hideTrigger = false,
      onSearchIconPress,
      trailingSlot,
      name,
      id,
      maxLength,
      role,
      'aria-label': ariaLabel,
      'aria-invalid': ariaInvalid,
      'data-testid': dataTestId,
      className: _className,
      size: _size,
      clearable: _clearable,
      defaultValue: defaultVal,
      ...rest
    } = props

    // 受控 / 非受控统一:非受控时内部镜像当前值,否则共享组件始终收到空串、清空按钮永不渲染。
    const isControlled = value !== undefined
    const [innerValue, setInnerValue] = React.useState<string>(
      typeof defaultVal === 'string' ? defaultVal : '',
    )
    const currentValue = isControlled ? String(value ?? '') : innerValue

    // 面板开合:默认自管,外部传 open 走受控
    const [innerOpen, setInnerOpen] = React.useState(false)
    const panelOpen = open ?? innerOpen
    const setPanelOpen = React.useCallback(
      (next: boolean) => {
        if (open === undefined) setInnerOpen(next)
        onOpenChange?.(next)
      },
      [open, onOpenChange],
    )

    const inputElRef = React.useRef<HTMLInputElement | null>(null)
    const bindInputRef = React.useCallback(
      (node: HTMLInputElement | null) => {
        inputElRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node
      },
      [ref],
    )

    // 打开前记住焦点元素,关闭后还给它(Radix 无 Trigger 时它自己找不到触发钮)。
    const returnFocusRef = React.useRef<HTMLElement | null>(null)
    React.useEffect(() => {
      if (!panelOpen || typeof document === 'undefined') return
      const active = document.activeElement
      if (active instanceof HTMLElement && active !== document.body) {
        returnFocusRef.current = active
      }
    }, [panelOpen])

    // 全站唯一顶部搜索浮层:打开时让页面里所有搜索触发条让位。
    React.useEffect(() => {
      if (!panelOpen || typeof document === 'undefined') return
      document.body.setAttribute(SEARCH_PANEL_OPEN_ATTR, '')
      return () => document.body.removeAttribute(SEARCH_PANEL_OPEN_ATTR)
    }, [panelOpen])

    // 挂载即聚焦:面板形态下「聚焦」= 先开搜索面板,等输入本体挂上再 focus
    const openedOnMountRef = React.useRef(false)
    React.useEffect(() => {
      if (!focusOnMount || openedOnMountRef.current) return
      openedOnMountRef.current = true
      setPanelOpen(true)
    }, [focusOnMount, setPanelOpen])

    React.useEffect(() => {
      if (!panelOpen) return
      const timer = window.setTimeout(() => inputElRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }, [panelOpen, autoFocus])

    const composingRef = React.useRef(false)
    const lastCompositionEndAtRef = React.useRef(0)
    const lastSubmitAtRef = React.useRef(0)
    const handleCompositionStart = React.useCallback(() => {
      composingRef.current = true
    }, [])
    const handleCompositionEnd = React.useCallback(() => {
      composingRef.current = false
      lastCompositionEndAtRef.current = Date.now()
    }, [])

    const emitChange = React.useCallback(
      (text: string) => {
        if (!isControlled) setInnerValue(text)
        if (!onChange) return
        const target = { value: text, name } as unknown as HTMLInputElement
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

    const handleInputChange = React.useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!isControlled) setInnerValue(event.target.value)
        onChange?.(event)
      },
      [isControlled, onChange],
    )

    const handleSubmit = React.useCallback(() => {
      if (!onSubmit) return
      if (composingRef.current) return
      // 选词确认那一下 Enter 的 keydown 早于 compositionend,按「刚结束组合」再挡 150ms
      if (Date.now() - lastCompositionEndAtRef.current < 150) return
      const now = Date.now()
      if (now - lastSubmitAtRef.current < 120) return
      lastSubmitAtRef.current = now
      onSubmit()
    }, [onSubmit])

    const handleInputKeyDown = React.useCallback(
      (event: React.KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event)
        if (event.defaultPrevented) return
        const native = event.nativeEvent as KeyboardEvent & { isComposing?: boolean }
        if (event.key !== 'Enter' || event.shiftKey) return
        if (native?.isComposing || composingRef.current) return
        handleSubmit()
      },
      [handleSubmit, onKeyDown],
    )

    // 只有显式配置了面板专属属性才渲染顶部搜索面板;其余内嵌筛选条一律页内直接输入。
    const panelMode =
      hideTrigger ||
      open !== undefined ||
      onOpenChange !== undefined ||
      panelExtra !== undefined ||
      panelHint !== undefined ||
      focusOnMount

    // 页内输入框模式:原生 autoFocus 语义(面板模式由上面的 focusOnMount/打开效果负责)
    React.useEffect(() => {
      if (autoFocus && !panelMode) inputElRef.current?.focus()
    }, [autoFocus, panelMode])

    const escStackId = useEscStackId()
    // 2026-12-28:工作区页面内的搜索面板走工作区卡片宿主(见 workspace-portal.tsx),全局搜索仍挂 body。
    const workspaceContainer = useWorkspacePortalContainer()
    const escStackRef = React.useMemo(
      () => mergeEscStackRef<HTMLDivElement>(escStackId, undefined),
      [escStackId],
    )

    const handleOpenAutoFocus = React.useCallback((event: Event) => {
      event.preventDefault()
      window.setTimeout(() => inputElRef.current?.focus(), 0)
    }, [])
    const handleCloseAutoFocus = React.useCallback((event: Event) => {
      event.preventDefault()
      const target = returnFocusRef.current
      returnFocusRef.current = null
      if (target && target.isConnected) target.focus()
    }, [])

    const handleClear = React.useCallback(() => {
      emitChange('')
    }, [emitChange])

    const showClear = currentValue.length > 0
    const hintSegments = parsePanelHint(panelHint ?? DEFAULT_PANEL_HINT)
    const triggerLabel = ariaLabel ?? placeholder ?? '搜索'

    // 输入容器不是可悬停浮起的卡片:全站卡片浮起规则凭 bg-card 自动接管,
    // data-no-hover-lift 显式退出,避免搜索框 hover/focus 时被放大投影、压住相邻控件。
    if (!panelMode) {
      return (
        <div
          className={cn('relative', wrapperClassName)}
          data-search-inline="true"
          data-search-variant={variant}
        >
          <div
            data-search-surface={variant}
            data-no-hover-lift="true"
            className={cn(
              'flex w-full items-center gap-2 text-sm transition-colors',
              variant === 'bare'
                ? 'h-9 bg-transparent px-1'
                : 'h-10 rounded-md border border-line-container bg-card px-3 focus-within:border-line-focus dark:bg-muted',
              disabled && 'opacity-50',
            )}
          >
            {onSearchIconPress ? (
              <Button
                type="button"
                variant="icon-muted"
                size="icon-xs"
                aria-label={triggerLabel}
                disabled={disabled}
                onClick={onSearchIconPress}
                className="hover:bg-muted hover:text-foreground disabled:pointer-events-none"
              >
                <Search size={16} aria-hidden="true" />
              </Button>
            ) : (
              <Search size={16} aria-hidden="true" className="text-muted-foreground shrink-0" />
            )}

            <Input
              {...rest}
              ref={bindInputRef}
              data-search-input="true"
              id={id}
              name={name}
              role={role ?? 'searchbox'}
              aria-label={ariaLabel}
              aria-invalid={ariaInvalid}
              data-testid={dataTestId}
              value={currentValue}
              onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              onCompositionStart={handleCompositionStart}
              onCompositionEnd={handleCompositionEnd}
              placeholder={placeholder}
              maxLength={maxLength}
              disabled={disabled}
              className="text-foreground placeholder:text-muted-foreground h-auto w-auto min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 px-0 py-0 text-sm shadow-none outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />

            {showClear ? (
              <Button
                type="button"
                variant="icon-muted"
                size="icon-xs"
                aria-label={clearAriaLabel}
                data-testid={clearTestId}
                disabled={disabled}
                onClick={handleClear}
                className="hover:bg-muted hover:text-foreground"
              >
                <X size={14} aria-hidden="true" />
              </Button>
            ) : null}

            {trailingSlot}
          </div>
        </div>
      )
    }

    return (
      <div className={cn('relative', wrapperClassName)}>
        {hideTrigger ? null : (
          <div
            data-search-trigger=""
            data-search-surface={variant}
            data-no-hover-lift="true"
            className={cn(
              'flex w-full items-center gap-2 text-sm transition-colors',
              variant === 'bare'
                ? 'h-9 bg-transparent px-1'
                : 'h-10 rounded-md border border-line-container bg-card px-3 dark:bg-muted',
              disabled && 'opacity-50',
              panelOpen && 'pointer-events-none opacity-0',
            )}
          >
            {onSearchIconPress ? (
              <Button
                type="button"
                variant="icon-muted"
                size="icon-xs"
                aria-label={triggerLabel}
                disabled={disabled}
                onClick={onSearchIconPress}
                className="hover:bg-muted hover:text-foreground disabled:pointer-events-none"
              >
                <Search size={16} aria-hidden="true" />
              </Button>
            ) : null}

            <Button
              type="button"
              variant="bare"
              disabled={disabled}
              aria-label={triggerLabel}
              onClick={() => setPanelOpen(true)}
              className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md bg-transparent p-0 text-left text-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed"
            >
              {onSearchIconPress ? null : (
                <Search size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
              )}
              <span
                className={cn(
                  'min-w-0 flex-1 truncate',
                  currentValue ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {currentValue || placeholder || ''}
              </span>
            </Button>

            {showClear ? (
              <Button
                type="button"
                variant="icon-muted"
                size="icon-xs"
                aria-label={clearAriaLabel}
                data-testid={panelOpen ? undefined : clearTestId}
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation()
                  handleClear()
                }}
                className="hover:bg-muted hover:text-foreground disabled:pointer-events-none"
              >
                <X size={14} aria-hidden="true" />
              </Button>
            ) : null}

            {trailingSlot}
          </div>
        )}

        <DialogPrimitive.Root open={panelOpen} onOpenChange={setPanelOpen}>
          <DialogPrimitive.Portal
            container={
              workspaceContainer ?? (typeof document !== 'undefined' ? document.body : undefined)
            }
          >
            <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-black/25 dark:bg-black/50" />
            <DialogPrimitive.Content
              ref={escStackRef}
              data-workspace-modal={workspaceContainer ? 'true' : undefined}
              onEscapeKeyDown={guardEscKeyDown(escStackId)}
              onOpenAutoFocus={handleOpenAutoFocus}
              onCloseAutoFocus={handleCloseAutoFocus}
              className="fixed left-1/2 top-[8%] z-modal max-h-[calc(92%-2rem)] w-[min(520px,calc(100%-2rem))] -translate-x-1/2 overflow-y-auto rounded-lg bg-card px-4 py-2 text-foreground shadow-elevation-lg outline-none"
            >
              <DialogPrimitive.Title className="sr-only">{triggerLabel}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                输入关键词后按回车搜索，或从列表中选择
              </DialogPrimitive.Description>
              <div className="flex w-full flex-col">
                <div className="flex items-center gap-2 px-1">
                  <div className="flex h-11 min-w-0 flex-1 items-center gap-2">
                    {onSearchIconPress ? (
                      <Button
                        type="button"
                        variant="icon-muted"
                        size="icon"
                        aria-label={triggerLabel}
                        disabled={disabled}
                        onClick={onSearchIconPress}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-5 disabled:pointer-events-none"
                      >
                        <Search size={20} aria-hidden="true" />
                      </Button>
                    ) : (
                      <Search
                        size={20}
                        aria-hidden="true"
                        className="shrink-0 text-muted-foreground"
                      />
                    )}

                    <Input
                      {...rest}
                      ref={bindInputRef}
                      data-search-input="true"
                      id={id}
                      name={name}
                      role={role ?? 'searchbox'}
                      aria-label={ariaLabel}
                      aria-invalid={ariaInvalid}
                      data-testid={dataTestId}
                      value={currentValue}
                      onChange={handleInputChange}
                      onKeyDown={handleInputKeyDown}
                      onCompositionStart={handleCompositionStart}
                      onCompositionEnd={handleCompositionEnd}
                      placeholder={placeholder}
                      maxLength={maxLength}
                      disabled={disabled}
                      className="h-auto w-auto min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 px-0 py-0 text-size-title-lg leading-normal text-foreground shadow-none outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    />

                    {showClear ? (
                      <Button
                        type="button"
                        variant="icon-muted"
                        size="icon"
                        aria-label={clearAriaLabel}
                        data-testid={panelOpen ? clearTestId : undefined}
                        disabled={disabled}
                        onClick={() => {
                          handleClear()
                          inputElRef.current?.focus()
                        }}
                        className="hover:bg-muted hover:text-foreground"
                      >
                        <X size={16} aria-hidden="true" />
                      </Button>
                    ) : null}

                    {trailingSlot}
                  </div>

                  <Button
                    type="button"
                    variant="bare"
                    size="sm"
                    onClick={() => setPanelOpen(false)}
                    className="min-w-8 shrink-0 px-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    取消
                  </Button>
                </div>

                {panelExtra ? <div className="mt-2.5 w-full px-1">{panelExtra}</div> : null}

                {panelExtra ? (
                  <div className="flex items-center justify-end gap-3 px-1 pt-2">
                    {hintSegments ? (
                      hintSegments.map((segment) => (
                        <span
                          key={`${segment.key}-${segment.label}`}
                          className="inline-flex items-center gap-1"
                        >
                          <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-xs bg-background px-1 text-size-caption font-medium text-muted-foreground">
                            {segment.key}
                          </span>
                          <span className="text-xs tracking-[0.2px] text-muted-foreground">
                            {segment.label}
                          </span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {panelHint ?? DEFAULT_PANEL_HINT}
                      </span>
                    )}
                  </div>
                ) : null}
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>
    )
  },
)

SearchInput.displayName = 'SearchInput'

export { SearchInput }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
