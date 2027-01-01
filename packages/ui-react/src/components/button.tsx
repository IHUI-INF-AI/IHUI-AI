// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import {
  ICON_BUTTON_SIZES,
  SHARED_BUTTON_BASE_CLASS,
  SHARED_BUTTON_SIZE_CLASSES,
  SHARED_BUTTON_VARIANT_CLASSES,
} from "@ihui/design-tokens";
import { cn } from "../lib/utils";

// 共享 variant/size 档位唯一源:@ihui/design-tokens 的 button-variants.ts(ui-native 同源)。
// 本端形态 = 共享基座 + web 追加平台修饰(shadow / hover / rounded),**不得整档重写共享键**
// (那会让共享值只约束没重写的那一端,已由 scripts/tests/shared-button-tier-base.test.mjs 按 HEAD 面钉死)。
// 共享四档高度与水平内边距由 SHARED_BUTTON_SIZE_CLASSES 统一提供(xs 28 / sm 32 / default 36 / lg 40),
// 本端只追加圆角/字号/间距等平台修饰;图标按钮同源四档 icon-xs / icon / icon-lg / icon-xl(28/32/36/40)。
// 故不继承 ButtonBaseProps(限制为共同子集会丢失 web 侧类型支持)。

// 图标尺寸档(2026-12-30 四档统一):28 / 32 / 36 / 40,单一来源 @ihui/design-tokens icon-button.ts
const buttonVariants = cva(
  `inline-flex ${SHARED_BUTTON_BASE_CLASS} gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0`,
  {
    variants: {
      // DEAD_TIER_PRUNE 2026-12-13:删掉 7 个 0 消费的 variant(hero-cta / login / card-action /
      // mobile-login / btn-luxe / agreement-agree / muted)与 1 个 0 消费的 size(badge-xs)。
      // 判据:variant={"X"} 精确形态全仓 0 处 + buttonVariants() 直接调用 0 处。
      // 这些档是历史平台的遗留(单页登录/协议同意/奢华金档),web 端从未或已不再消费;
      // 留着的代价是每个新人都要在 18 个档里找一个不存在的用途。
      // 需要「弱底徽章」时用 secondary 或 variant="ghost" + size="xs",不要再立新档。
      variant: {
        // 共享档位(唯一源)先展开;下面只在基座之外追加 web 平台修饰
        ...SHARED_BUTTON_VARIANT_CLASSES,
        default: `${SHARED_BUTTON_VARIANT_CLASSES.default} shadow hover:bg-cta/90`,
        destructive: `${SHARED_BUTTON_VARIANT_CLASSES.destructive} shadow-elevation-sm hover:bg-destructive/90`,
        outline: `${SHARED_BUTTON_VARIANT_CLASSES.outline} shadow-elevation-sm hover:bg-accent hover:text-accent-foreground`,
        ghost: `${SHARED_BUTTON_VARIANT_CLASSES.ghost} hover:bg-accent hover:text-accent-foreground`,
        // 2026-12-13 立档:裸档 —— 只给「透明底 + 前景字」,**不带任何 hover 效果**。
        // 为什么需要它:web 端还有一批按钮外观完全由调用方定义(灰底小标签、琥珀警告钮、
        // 反白深底钮、深色浮层钮…),它们共 100 余处。把它们收编到 ghost 是行不通的 ——
        // ghost 自带 `hover:bg-accent hover:text-accent-foreground`,而这一族的 hover
        // 各不相同(有的保持原底、有的换深、有的不换),靠 className 逐处补 hover
        // 既写不准、也会在下次改基座时被静默覆盖。
        // `bare` 的契约是:**基座只管结构与无障碍(type/disabled/focus/键盘),
        // 外观 100% 由 className 决定**。要用品牌色请用 default/outline/ghost 等语义档,
        // 只有「外观确实自成一派」时才用本档,并在调用点写清为什么。
        bare: "bg-transparent text-foreground font-normal text-[length:inherit] whitespace-normal",
        // 2026-12-28 立档:远程控制台沉浸黑底视觉域按钮档 —— 浮在实时画面/深色浮层上的按钮
        // 共用「实色暗面底 + 实色描边 + 实色悬停 + 允许换行」这一组外观，结束该域文件级豁免。
        // 调用方仍可叠加选中态/危险态/尺寸类(className 在 cn 中后写胜出)，但不再各自手写底层描边。
        immersive:
          "border border-line-inverse bg-neutral-900 text-white font-[weight:inherit] whitespace-normal hover:bg-neutral-800 dark:border-line-container-strong",
        // 2026-12-13 立档:图标钮「弱化字色」档 —— 收编 IconButton 基座的视觉。
        // 背景:全项目图标按钮长期有两条出口 —— <Button size="icon-*">(181 处) 与
        // 历史双出口(本档与 IconButton),视觉差异只有「字色降一档 + hover accent」。
        // 本条把那个视觉差异立成变体,于是两条出口能共用同一个基座,而语义分层留在变体上。
        // 逐字取自 ICON_BUTTON_BASE_CLASS 的视觉部分(不含尺寸,尺寸归 size 档)。
        // 只配 icon-* 尺寸档使用;配 default(不带内边距)会得到一个没有内边距的空壳,故不行。
        // 逐字取自 ICON_BUTTON_BASE_CLASS 的视觉部分(不含尺寸,尺寸归 size 档)。
        // `shrink-0` 必须写:Button 基座没有它(共享基座只有 items/justify,见
        // SHARED_BUTTON_BASE_CLASS),而 ICON_BUTTON_BASE_CLASS 有 —— 图标钮在 flex
        // 工具条里被挤时不得压缩变形,这是 2026-12-13 迁移 ToolbarButton 时实测丢过的属性。
        "icon-muted":
          "shrink-0 bg-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        // web 独占档位
        secondary:
          "bg-secondary text-secondary-foreground shadow-elevation-sm hover:bg-secondary/80",
        // 灰底无框次按钮(与 RN tertiary 同义,2026-12-19 R47 跨端收口):弹层底栏/成对动作行的
        // 取消、关闭、次操作统一走本档,禁止 outline 描边。
        tertiary: "bg-muted text-foreground hover:bg-muted/80",
        link: "text-primary underline-offset-4 hover:underline",
        // 2026-12-12 立档:弱底色档。收编 9 处逐字相同的微徽章底色
        // (`bg-muted/50 text-muted-foreground hover:bg-muted`)。与 secondary 的差别是
        // 不带阴影、底色更轻 —— 专用于徽章/标签这类低强调容器,作主按钮会用不出力。
        // 语义档三件套(2026-12-12 立,收编此前 36 处裸语义色实底按钮):
        // 令牌已存在(--color-success / --color-warning / --color-brand-ai),此处只做档位归位,
        // 底色与前景逐字取自对应令牌,故迁移零观感变化。详见 docs/GATEKEEPERS.md 第 343 项。
        success:
          "bg-success text-success-foreground shadow-elevation-sm hover:bg-success/90",
        warning:
          "bg-warning text-warning-foreground shadow-elevation-sm hover:bg-warning/90",
        "brand-ai":
          "bg-brand-ai text-brand-ai-foreground shadow-elevation-sm hover:bg-brand-ai/90",

        // 2026-12-13:primary 已删 —— 它与 default 都是「黑底白字主操作」(只差阴影档),
        // 同义两档让调用方在 11 个档里犹豫。主按钮一律走 default(不写 variant)。
        send: "bg-cta text-cta-foreground hover:bg-cta/90 rounded-md px-4 py-2",
        // 2026-12-12 删除 `switch-project` 档(0 消费的孤儿档):它的形态与 `outline`
        // 档是同一件事的两种描述,且 `px-3 py-1.5` 永远被 size 档的 `px-4 py-2` 覆盖
        // (cva 里 size 排在 variant 之后)⇒ 档位写进去的内边距是死代码,用了也出不来
        // 设计值。需要"描边 + hover 变 accent"的按钮一律走 `variant="outline"`
        // (其描边已统一为角色名 `border-line-container`,零观感变化)。
      },
      size: {
        // 共享档位(唯一源)先展开;下面只在基座之外追加
        ...SHARED_BUTTON_SIZE_CLASSES,
        // 2026-12-28 立档:内容自适应档 —— 不预设高度/内边距/字号，几何完全由调用方 className 决定。
        // 用于沉浸域/列表行内等高度由内容或行高决定的按钮，避免用 className 覆盖 h-* 绕过尺寸档表。
        auto: "",
        sm: `${SHARED_BUTTON_SIZE_CLASSES.sm} gap-1.5 rounded-md text-xs`,
        lg: `${SHARED_BUTTON_SIZE_CLASSES.lg} rounded-md`,
        // 2026-12-27 立档:44 / 48 / 56px 大触控档(移动端远程控制等「可点区域至少 44px」场景)。
        // 这三档只给高度与圆角,不加水平内边距 —— 消费方多是整宽/宫格控件,内边距由 className 决定。
        // web 独占档位
        // xs 档:28px 紧凑档(高度与水平内边距来自共享表),小标签/密集工具条统一归属。
        // 删除高度类覆盖后由本档承接原微标签按钮的统一尺寸与字号。
        xs: `${SHARED_BUTTON_SIZE_CLASSES.xs} gap-1.5 rounded-md text-xs`,
        default: `${SHARED_BUTTON_SIZE_CLASSES.default} py-2`,
        // 2026-12-30 高度收编:全站图标按钮只保留四档 28/32/36/40(icon-xs/icon/icon-lg/icon-xl)。
        // 容器与图标尺寸全部引用 @ihui/design-tokens icon-button.ts 的 ICON_BUTTON_SIZES,禁止各处重写。
        "icon-xs": `${ICON_BUTTON_SIZES.xs.box} ${ICON_BUTTON_SIZES.xs.svg}`,
        icon: ICON_BUTTON_SIZES.sm.box,
        "icon-lg": ICON_BUTTON_SIZES.lg.box,
        "icon-xl": `${ICON_BUTTON_SIZES.xl.box} ${ICON_BUTTON_SIZES.xl.svg}`,
      },
      // 内边距档唯一源：原散落在各调用点 className 的 px-/py- 覆盖统一收归 Button 基座，
      // 调用方只传档位键，不再各自拼内边距类；值全部取自既有间距 scale（含响应式档）。
      padX: {
        "0": "px-0",
        "1": "px-1",
        "1.5": "px-1.5",
        "2": "px-2",
        "2.5": "px-2.5",
        "3": "px-3",
        "3.5": "px-3.5",
        "4": "px-4",
        "responsive-2": "max-md:px-2",
        "responsive-1.5": "px-1.5 min-[800px]:px-2",
      },
      padY: {
        "0": "py-0",
        "0.5": "py-0.5",
        "1": "py-1",
        "1.5": "py-1.5",
        "2": "py-2",
        "2.5": "py-2.5",
        "3": "py-3",
        "10": "py-10",
        "hairline-calc": "py-[calc(var(--spacing-2xs)_-_1px)]",
        "top-hairline-calc": "pt-[calc(var(--spacing-2xs)_-_1px)]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/**
 * 2026-09-15 根治:自动为裸文本 children 包裹 <span>。
 *
 * 背景:design-tokens/tokens.css 的 icon-text 垂直居中补偿规则
 * `:where(button,...):has(>span) > span { translate: 0 var(--text-vcenter-offset) }`
 * 只能命中直接子 <span> 元素;<Button><Icon/>{text}</Button> 中裸文本节点
 * 永远命中不了规则,导致全项目按钮图标与中文文字轻微不居中(复发 3 次以上)。
 * 在组件层统一包装后,所有 Button 自动获得补偿,开发者无需手写 <span>。
 * 手写原生 <button> 时仍须按 AGENTS.md §4 自行包裹(守门:e2e icon-text-alignment)。
 */
function wrapRawTextChildren(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === "string" || typeof child === "number") {
      return <span>{child}</span>;
    }
    return child;
  });
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  // type 默认 'button':HTML 里 <button> 缺省是 submit,而全项目的表单提交按钮都是**显式**
  // 写 type="submit"(现读 244 处 <Button type="submit">)。所以补这个默认值只会修掉
  // 「表单里忘写 type 就误提交」的隐患,不会影响任何显式 submit。asChild 时不传(给 <a> 传 type 无意义)。
  (
    {
      className,
      variant,
      size,
      padX,
      padY,
      asChild = false,
      type = "button",
      children,
      ...props
    },
    ref,
  ) => {
    if (process.env.NODE_ENV !== "production" && "title" in props) {
      console.warn(
        '[Button] 不要使用 title 属性作为 hover 提示,请改用 <Tooltip content="..."><Button>...</Button></Tooltip> 包裹。详见 AGENTS.md 第 4 节前端 UI 约束 + pre-commit 第 18 项守门。',
      );
    }
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, padX, padY, className }))}
        ref={ref}
        {...(asChild ? {} : { type })}
        {...props}
      >
        {asChild ? children : wrapRawTextChildren(children)}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
