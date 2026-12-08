/** 浮层(弹窗/抽屉)右上角定位。非浮层场景(标题栏行内)不加此类 */
export declare const CLOSE_BUTTON_POSITION = "absolute right-3 top-3";
/** 按钮尺寸(与图标按钮同源唯一尺寸 32×32,2026-09-17 用户指令:全项目只有一种图标按钮尺寸) */
export declare const CLOSE_BUTTON_SIZE = "h-8 w-8";
/** 图标尺寸(16×16,同源) */
export declare const CLOSE_BUTTON_ICON = "h-4 w-4";
/** 亮底(默认)关闭按钮完整类名——浮层场景自行追加 CLOSE_BUTTON_POSITION */
export declare const CLOSE_BUTTON_BASE = "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:pointer-events-none";
/** 深底(全屏图片查看器/深色遮罩)关闭按钮完整类名——浮层场景自行追加 CLOSE_BUTTON_POSITION */
export declare const CLOSE_BUTTON_ON_DARK = "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:pointer-events-none";
//# sourceMappingURL=close-button.d.ts.map