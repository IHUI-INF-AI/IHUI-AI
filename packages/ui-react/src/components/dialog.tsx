// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { CLOSE_BUTTON_BASE, CLOSE_BUTTON_ICON, CLOSE_BUTTON_POSITION } from '@ihui/design-tokens'
import { guardEscKeyDown, mergeEscStackRef, useEscStackId } from '../lib/use-esc-stack'
import { WorkspacePopperBoundaryScope, useWorkspacePortalContainer } from '../lib/workspace-portal'
import { cn } from '../lib/utils'
import { DIALOG_MAX_WIDTH_TIER } from '@ihui/shared/ui/dialog-spec'

// 2026-09-16 修复:静态导出预渲染偶发 "`DialogTrigger` must be used within `Dialog`"
// (CI 实证:/models 与 /developer/api-docs 两页在 4-worker prerender 中触发,dev SSR 不复现)。
// 方案:用自有 InDialogContext 跟踪 Root 包裹状态——Trigger 渲染时若不在 Dialog Root 内
// (游离/条件渲染分支缺失),降级为纯 children 渲染(无 Radix 行为但 HTML 一致,不会 hydration mismatch),
// 而非抛错导致整页 prerender 失败。所有合法用法(Dialog 内 Trigger)行为完全不变。
const MAX_WIDTH_CLASS: Record<typeof DIALOG_MAX_WIDTH_TIER, string> = { lg: 'max-w-lg' }

const InDialogContext = React.createContext(false)
/** sheet.tsx / drawer.tsx 等 Dialog 家族共用同一 Radix 原语,需复用本 context 实现同款安全降级。 */
export { InDialogContext }

const Dialog = ({
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root>) => (
  <InDialogContext.Provider value={true}>
    <DialogPrimitive.Root {...props}>{children}</DialogPrimitive.Root>
  </InDialogContext.Provider>
)

const SafeDialogTrigger = ({
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Trigger>) => {
  const inDialog = React.useContext(InDialogContext)
  if (!inDialog) return <>{children}</>
  return <DialogPrimitive.Trigger {...props}>{children}</DialogPrimitive.Trigger>
}
const DialogTrigger = SafeDialogTrigger
export { SafeDialogTrigger }
const DialogClose = DialogPrimitive.Close

const DialogContent = React.forwardRef<
  // 2026-12-03:显式写 HTMLDivElement,不用 React.ElementRef —— React 19 + 新版 Radix 下
  // ComponentPropsWithRef → RefAttributes<infer> 推断失败,ElementRef 落成 never,
  // ref 变 ForwardedRef<never>,下方的 mergeEscStackRef<HTMLElement> 判为不可赋。
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** 隐藏右上角内置 Close 按钮(2026-08-01 立)
     *  用于 LoginDialog 等场景:外部用 AuthShell 自管关闭按钮,
     *  避免 DOM 中出现两个 Close 按钮(CSS 隐藏不算,影响 E2E 断言 / a11y)。
     *  true → 不渲染 DialogPrimitive.Close,DOM 中只有外部一个按钮。
     */
    hideCloseButton?: boolean
    /** 透传到 Radix Overlay 的附加 className(2026-10-17 立)。
     *  仅用于极少数需要被 modal-overlay-watcher 豁免的全屏遮罩(如「关闭询问」弹窗),
     *  普通弹窗不应使用,以免其遮罩不再等效压暗窗口控件。 */
    overlayClassName?: string
    /** 自定义 Portal 容器；工作表形态传入已有工作区卡片，让浮层绝对定位贴合卡片圆角与边距。 */
    portalContainer?: Element | null
  }
>(
  (
    {
      className,
      children,
      hideCloseButton,
      overlayClassName,
      portalContainer,
      onEscapeKeyDown,
      style,
      ...props
    },
    ref,
  ) => {
    // 2026-09-16:无 Root 时(React19 prerender context 断裂)渲染 null 而非抛错——
    // 同 DialogTrigger 降级逻辑(见文件头),异常分支仅 SSR HTML 缺失,真实交互路径不受影响。
    const inDialog = React.useContext(InDialogContext)
    // 2026-09-26 Esc 层栈接入:Content 的 ref callback 同步 commit —— 挂载即注册、
    // 卸载即注销(ref 时序比 Portal 内 effect 可靠);Esc 非栈顶 → preventDefault
    // 拦下 Radix dismiss,保证"一次 Esc 只关最上层"。
    const escStackId = useEscStackId()
    const escStackRef = React.useCallback(mergeEscStackRef(escStackId, ref), [escStackId, ref])
    // 工作区作用域(2026-12-28 立):页面组件树在工作区卡片内时,弹层默认挂进 [data-workspace-card]
    // (卡片封闭画框 → 弹层按卡片居中、层级封在卡内,不再盖住 AI 面板/标签栏);
    // 全局弹层(登录/更新/通知)在作用域外 → workspaceContainer 为 null → 仍挂 document.body。
    // 显式 portalContainer 优先(如文件预览/调用方自定义宿主)。
    const workspaceContainer = useWorkspacePortalContainer()
    const portalHost =
      portalContainer ??
      workspaceContainer ??
      (typeof document !== 'undefined' ? document.body : undefined)
    // 工作区弹层宽高按宿主矩形收口(2026-12-28 补):卡片较窄/较矮时,调用方写死的 max-w-2xl/3xl/4xl
    // 或 max-h-[90vh] 会超出卡片被 overflow-hidden 裁掉(关闭按钮/边框/底部操作被切)。
    // 用实际渲染尺寸与宿主内缩 12px 比较,只在确实超出时才设置内联上限,保留调用方原本较小的档位与响应式类;
    // 全局弹层(宿主为 body)完全不变。
    const workspaceBound = React.useMemo(() => {
      if (typeof document === 'undefined' || typeof HTMLElement === 'undefined') return null
      return portalHost instanceof HTMLElement &&
        portalHost !== document.body &&
        portalHost !== document.documentElement
        ? portalHost
        : null
    }, [portalHost])
    const contentDomRef = React.useRef<HTMLDivElement | null>(null)
    const mergedContentRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        contentDomRef.current = node
        escStackRef(node)
      },
      [escStackRef],
    )
    const [workspaceFit, setWorkspaceFit] = React.useState<{
      maxWidth?: number
      maxHeight?: number
      overflowY?: 'auto'
    } | null>(null)
    React.useLayoutEffect(() => {
      const el = contentDomRef.current
      if (!workspaceBound || !el) {
        setWorkspaceFit(null)
        return
      }
      const measure = () => {
        if (!el.isConnected) return
        const limitW = Math.max(240, workspaceBound.clientWidth - 24)
        const limitH = Math.max(180, workspaceBound.clientHeight - 24)
        const prevMaxW = el.style.maxWidth
        const prevMaxH = el.style.maxHeight
        // 先量宽度:临时拿掉宽度上限,量出调用方 class 决定的真实宽度;同步完成,浏览器不会在中间绘制。
        el.style.maxWidth = ''
        const naturalW = el.offsetWidth
        el.style.maxWidth = prevMaxW
        // 再量高度:保留当前宽度上限(窄卡限宽后内容会换行变高),只拿掉高度上限。
        el.style.maxHeight = ''
        const naturalH = el.offsetHeight
        const contentOverflowsY = el.scrollHeight > el.clientHeight + 0.5
        el.style.maxHeight = prevMaxH
        const needW = naturalW > limitW + 0.5
        const needH = naturalH > limitH + 0.5
        setWorkspaceFit((prev) => {
          const nextMaxW = needW ? limitW : undefined
          const nextMaxH = needH ? limitH : undefined
          // 工作区宿主内只要高度超出可用空间就启用纵向滚动，不能因调用方写了 overflow-hidden 而裁掉内容。
          const nextOverflowY = needH || contentOverflowsY ? ('auto' as const) : undefined
          if (
            (prev?.maxWidth ?? undefined) === nextMaxW &&
            (prev?.maxHeight ?? undefined) === nextMaxH &&
            (prev?.overflowY ?? undefined) === nextOverflowY
          ) {
            return prev
          }
          if (nextMaxW === undefined && nextMaxH === undefined && nextOverflowY === undefined) return null
          return { maxWidth: nextMaxW, maxHeight: nextMaxH, overflowY: nextOverflowY }
        })
      }
      measure()
      if (typeof ResizeObserver === 'undefined') return
      const ro = new ResizeObserver(measure)
      ro.observe(workspaceBound)
      ro.observe(el)
      return () => ro.disconnect()
    }, [workspaceBound])
    const workspaceStyle = workspaceFit
      ? {
          ...(workspaceFit.maxWidth !== undefined ? { maxWidth: workspaceFit.maxWidth } : null),
          ...(workspaceFit.maxHeight !== undefined ? { maxHeight: workspaceFit.maxHeight } : null),
          ...(workspaceFit.overflowY ? { overflowY: workspaceFit.overflowY } : null),
        }
      : undefined
    if (!inDialog) return null
    return (
      // container 选择优先级(2026-07-28 立,2026-12-28 演进):
      //   显式 portalContainer > 工作区作用域卡片 > document.body。
      //   嵌套 Dialog 默认走同一宿主(document.body 或同一工作区卡片),各层 Overlay/Content 都是
      //   fixed 定位、按同一包含块居中,不会相对外层 Content 定位飘走。
      // 移除 zoom-in-95/zoom-out-95 动画(2026-07-28 立):
      //   原 data-[state=open]:zoom-in-95 关键帧 to { transform: scale(1) } 在动画期间
      //   覆盖了居中用的 translate-x-[-50%] translate-y-[-50%],动画结束后 transform 回到
      //   translate(...) 居中正确——但 React 重渲染/嵌套 Context 等场景下 transform
      //   偶尔残留 scale(1),导致弹窗跑到视口左上 50% 处(= 100% left+top 减去 0% translate),
      //   LoginDialog 顶部 WELCOME 标题被推到视口顶部、协议弹窗被推到视口底部。
      //   改为只保留 fade-in-0/fade-out-0(opacity 动画不影响 transform,居中永远稳)。
      <DialogPrimitive.Portal container={portalHost}>
        {/* 弹窗内容里的 Tooltip/Select/Dropdown 等 popper 也要跟随工作区卡片边界:
            根部宿主(文件预览/确认框等)经 portalContainer 入卡时,React 树仍在工作区作用域之外,
            此处显式提供 popper 边界作用域,避免弹窗内提示气泡按整窗漂出卡片。 */}
        <WorkspacePopperBoundaryScope container={workspaceBound}>
          {/* Overlay 无 fade-in 动画(2026-07-24 立):
        原 fade-in-0 让遮罩从 opacity:0 渐显,在 150ms 动画期间 AI 面板(z-sticky=990)
        以全亮度暴露在遮罩之下,用户视觉感知为"AI 面板跟着登录窗一起发亮"。
        移除 open 态 animate-in + fade-in-0,遮罩瞬间出现,AI 面板从第一帧就被暗化。
        保留 closed 态 fade-out-0,关闭时仍有平滑淡出过渡。 */}
          <DialogPrimitive.Overlay
            className={cn(
              'fixed inset-0 z-modal bg-black/80 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-(--duration-unified) data-[state=closed]:ease-unified',
              overlayClassName,
            )}
          />
          <DialogPrimitive.Content
            ref={mergedContentRef}
            data-workspace-modal={workspaceBound ? 'true' : undefined}
            onEscapeKeyDown={guardEscKeyDown(escStackId, onEscapeKeyDown)}
            className={cn(
              // 2026-07-31 移动端适配:padding/gap 按断点渐进放大
              //   - 默认(移动端):p-3 gap-3,sm(≥375px)及以上:p-3 gap-4
              //   - max-w-lg + w-full 在小屏会撑满视口减去边距,避免内容溢出
              'fixed left-[50%] top-[50%] z-modal grid w-full ' +
                MAX_WIDTH_CLASS[DIALOG_MAX_WIDTH_TIER] +
                ' translate-x-[-50%] translate-y-[-50%] gap-3 border border-line-container-strong bg-background p-3 shadow-elevation-lg duration-(--duration-unified) ease-unified data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 min-[640px]:rounded-xl min-[640px]:gap-4',
              className,
            )}
            style={workspaceStyle || style ? { ...workspaceStyle, ...style } : undefined}
            {...props}
          >
            {children}
            {!hideCloseButton && (
              // 2026-09-16:样式 token 化,单一来源 @ihui/design-tokens close-button.ts
              <DialogPrimitive.Close className={cn(CLOSE_BUTTON_BASE, CLOSE_BUTTON_POSITION)}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={cn(CLOSE_BUTTON_ICON)}
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            )}
          </DialogPrimitive.Content>
        </WorkspacePopperBoundaryScope>
      </DialogPrimitive.Portal>
    )
  },
)
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    // pr-8(2026-09-16):给右上角关闭按钮(h-7 w-7 @ right-3 top-3)留出空间,
    // 长标题不再延伸到按钮下方
    className={cn('flex flex-col space-y-1.5 pr-8 text-center min-[640px]:text-left', className)}
    {...props}
  />
)
DialogHeader.displayName = 'DialogHeader'

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'flex flex-col-reverse gap-2 min-[640px]:flex-row min-[640px]:flex-nowrap min-[640px]:justify-end min-[640px]:gap-2',
      className,
    )}
    {...props}
  />
)
DialogFooter.displayName = 'DialogFooter'

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold leading-none tracking-tight', className)}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
