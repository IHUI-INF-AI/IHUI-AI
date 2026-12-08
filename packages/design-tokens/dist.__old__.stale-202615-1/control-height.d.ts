export declare const CONTROL_HEIGHT: {
    readonly mini: 24;
    readonly compact: number;
    readonly regular: number;
    readonly medium: 40;
    readonly touch: number;
};
export type ControlHeightStep = keyof typeof CONTROL_HEIGHT;
/** RN / 共享包侧消费入口:StyleSheet 里写 `height: rnControlHeight.touch` */
export declare const rnControlHeight: {
    readonly mini: 24;
    readonly compact: number;
    readonly regular: number;
    readonly medium: 40;
    readonly touch: number;
};
/** 小程序侧消费入口:`height: rpx(taroControlHeight.touch)` */
export declare const taroControlHeight: Record<ControlHeightStep, number>;
//# sourceMappingURL=control-height.d.ts.map