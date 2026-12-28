declare module 'libheif-js/wasm-bundle' {
  export interface HeifDisplayTarget {
    data: Uint8ClampedArray
    width: number
    height: number
  }

  export interface HeifImage {
    get_width(): number
    get_height(): number
    is_primary?(): boolean
    display(target: HeifDisplayTarget, callback: (data: HeifDisplayTarget | null) => void): void
  }

  export interface HeifDecoder {
    decode(data: Uint8Array): HeifImage[]
  }

  export interface LibHeifModule {
    HeifDecoder: new () => HeifDecoder
  }

  const libheif: LibHeifModule
  export default libheif
  export const HeifDecoder: LibHeifModule['HeifDecoder']
}