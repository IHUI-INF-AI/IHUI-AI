// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

declare module 'utif' {
  export interface TiffIfd {
    width?: number
    height?: number
    t256?: number[]
    t257?: number[]
  }

  export function decode(buffer: ArrayBuffer): TiffIfd[]
  export function decodeImages(buffer: ArrayBuffer, ifds: TiffIfd[]): void
  export function toRGBA8(ifd: TiffIfd): Uint8Array

  const UTIF: {
    decode: typeof decode
    decodeImages: typeof decodeImages
    toRGBA8: typeof toRGBA8
  }
  export default UTIF
}