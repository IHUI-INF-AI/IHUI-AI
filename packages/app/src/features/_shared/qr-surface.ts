import { rnMediaWhite } from '@ihui/design-tokens'

/**
 * 二维码恒白底（单一真相源）。
 * 二维码图片常带透明通道，暗色主题下若透出深色页面底会丢失扫码对比度，故固定纯白底、不随主题翻转。
 */
export const QR_SURFACE_COLOR = rnMediaWhite
