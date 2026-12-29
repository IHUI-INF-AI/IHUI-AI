import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('OpenJPH 浏览器加载器', () => {
  beforeEach(() => {
    vi.resetModules()
    document.head.innerHTML = ''
    delete window.Module
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    delete window.Module
    document.head.innerHTML = ''
    vi.resetModules()
  })

  it('脚本首次加载失败后可重新注入脚本并完成 WASM 初始化', async () => {
    const appended: HTMLScriptElement[] = []
    vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      appended.push(node as HTMLScriptElement)
      return node
    })
    const { loadOpenJphCodec } = await import('../openjph-loader')

    const first = loadOpenJphCodec()
    const firstScript = appended[0]
    expect(firstScript).toBeTruthy()
    firstScript?.dispatchEvent(new Event('error'))
    await expect(first).rejects.toThrow('OpenJPH 脚本加载失败')
    expect(appended).toHaveLength(1)

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => new ArrayBuffer(4),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const second = loadOpenJphCodec()
    const secondScript = appended[1]
    expect(secondScript).toBeTruthy()
    expect(secondScript).not.toBe(firstScript)
    secondScript?.addEventListener('load', () => {
      window.Module = (async () => ({
        HTJ2KDecoder: class {},
      })) as unknown as NonNullable<Window['Module']>
    })
    secondScript?.dispatchEvent(new Event('load'))

    const codec = await second
    expect(typeof codec.HTJ2KDecoder).toBe('function')
    expect(fetchMock).toHaveBeenCalledWith('/vendor/openjph/openjphjs.wasm')
  })
})
