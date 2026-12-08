/**
 * 更新提示卡的跨端视觉契约（2026-11-30 立）。
 *
 * 为什么单独落表：桌面是 DOM + Tailwind，移动端是 React Native StyleSheet，
 * 两端不可能共用同一份 JSX；但只要「几何 / 层级 / 光晕 / 动作槽」都从这一张表取，
 * 视觉就不会再各写一套。组件只保留平台定位差异（桌面右下、移动顶部）和平台交互（关闭/重启）。
 *
 * 设计取舍：以移动端那套「图标底座 + 标题/副文案 + 独立动作行 + 紫辉光」为基准，
 * 桌面端收窄到 372px 的右下角胶囊；两端共用同一套语义，不强行把暗色卡搬进亮色桌面。
 */
export declare const UPDATE_PROMPT: {
    /** 桌面端右下角胶囊宽度（px）；移动端左右各 16px 自适应。 */
    readonly desktopWidth: 372;
    readonly card: {
        /** 圆角：移动端原来的 8 与桌面 16 折中，统一 12。 */
        readonly radius: 12;
        readonly padding: 12;
        readonly gap: 10;
    };
    readonly icon: {
        readonly size: 40;
        readonly radius: 10;
        readonly glyph: 18;
    };
    readonly close: {
        readonly size: 28;
        readonly radius: 8;
    };
    readonly progress: {
        readonly height: 4;
        readonly radius: 2;
    };
    readonly action: {
        readonly height: 36;
        readonly radius: 10;
        readonly paddingX: 14;
        readonly gap: 6;
        readonly fontSize: 13;
    };
    /** 次级动作“一会再说”：描边、透明底、36 高，和主动作同一行右对齐。 */
    readonly later: {
        readonly height: 36;
        readonly radius: 10;
        readonly paddingX: 14;
        readonly fontSize: 13;
    };
    /**
     * “一会再说”后缩进顶栏的蓝色重启钮。
     *
     * 桌面挂在右上角置顶钮左侧；移动端挂在左上角菜单钮右侧。
     * 用 36×36 圆角图标钮而不是长条文字胶囊：和置顶钮/菜单钮同高，
     * 不挤占顶栏，也不会出现小字压在蓝底上的可读性问题。
     */
    readonly mini: {
        readonly width: 36;
        readonly height: 36;
        readonly radius: 10;
        readonly iconSize: 15;
        readonly iconStroke: 2.2;
        /** 蓝底上的图标前景：与品牌 CTA 前景同义，固定白色。 */
        readonly iconColor: "#FFFFFF";
        readonly blue: "#2563EB";
        readonly blueRgb: "37, 99, 235";
        readonly gradientFrom: "#3B82F6";
        readonly gradientTo: "#1D4ED8";
        readonly shinePeriodMs: 2200;
    };
    /** 更新说明块的共用骨架；桌面与移动都只从这里取圆角和内边距。 */
    readonly notes: {
        readonly radius: 8;
        readonly paddingX: 8;
        readonly paddingY: 6;
    };
    /** 与 AI 输入框聚焦态同一族紫辉光：桌面/移动都只从这三个数派生。 */
    readonly halo: {
        readonly rgb: "139, 92, 246";
        readonly softAlpha: 0.1;
        readonly strongAlpha: 0.18;
        readonly blur: 24;
        /**
         * 下载/安装过程中的“微弱呼吸”：桌面用阴影强度，移动用光层透明度 + 1% 缩放。
         * 一个完整周期 3.6 秒，最低压到 60% —— 看得出还在动，但不会像警报灯。
         */
        readonly pulse: {
            readonly periodMs: 3600;
            readonly minOpacity: 0.6;
            readonly maxOpacity: 1;
            readonly minScale: 0.99;
            readonly maxScale: 1;
        };
    };
    readonly mobile: {
        readonly side: 16;
        /** 相对安全区下沿的额外间距。 */
        readonly top: 8;
        /**
         * 移动端是单手可达的顶部横幅，同一张卡要塞进状态、进度、说明和动作；
         * 用比桌面更紧的 10/8，避免把底部动作行单独顶出来。
         */
        readonly padding: 10;
        readonly gap: 8;
        /** 标题行与下方「说明 + 动作」行之间的间距。 */
        readonly titleGap: 4;
    };
};
export type UpdatePromptSpec = typeof UPDATE_PROMPT;
//# sourceMappingURL=update-prompt.d.ts.map