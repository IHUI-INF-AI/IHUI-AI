// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** fontkit 2.0.4 随包未带类型声明，这里只声明个人微信日报卡片文字转曲用到的 Node 同步 API。 */
declare module 'fontkit' {
  export interface FontkitPath {
    toSVG(): string
  }

  export interface FontkitGlyph {
    readonly path: FontkitPath
  }

  export interface FontkitPosition {
    readonly xAdvance: number
    readonly yAdvance: number
    readonly xOffset: number
    readonly yOffset: number
  }

  export interface FontkitLayoutRun {
    readonly glyphs: readonly FontkitGlyph[]
    readonly positions: readonly FontkitPosition[]
    readonly advanceWidth: number
  }

  export interface FontkitFont {
    readonly unitsPerEm: number
    layout(text: string): FontkitLayoutRun
  }

  export function openSync(path: string): FontkitFont
}
