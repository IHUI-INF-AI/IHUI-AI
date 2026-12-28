// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/native-asset.ts —— `expo-asset` 在小程序端的**等价实现**(本地路径直用,网络资源下载到临时文件)。
 *
 * 为什么必须补(2026-10-26 造页器现读):HomeScreen / RecruitmentScreen 以 `Asset.fromModule(QrCodeImage)`
 * 拿图片本地地址,而 expo-asset 入口发未编译 TS ⇒ 这枚壳的闭包射程缺它,weapp 构建整轮停摆。
 *
 * 消费面(现读穷举):
 *   · `Asset.fromModule(模块).downloadAsync()` → 同一个 asset;再读 `.localUri ?? .uri` 交给保存相册链
 *     (HomeScreen:931-933、RecruitmentScreen:56-58)
 *   · `Asset.create(localUri)`(DistributionScreen:132,返回值未被读取)
 *
 * 语义对照与降级(逐处点名,不静默):
 *   · 静态资源若已是本地路径(`wxfile://` / `file://` / 宿主 USER_DATA_PATH),`localUri` 直接指向它;
 *   · 网络地址(http/https)在 `downloadAsync()` 时用 `Taro.downloadFile` 拉成临时文件并写入 `localUri`,
 *     让保存相册等只认本地路径的调用方拿到真实文件;下载失败时保持 `localUri=undefined`,调用方仍回退 `uri`;
 *   · data URI / 构建内联地址无法转成宿主文件,告警一次并回退 `uri`,不假装已落盘。
 *   · `Asset.getByUri / loadAsync` 等未被消费的 API 不补(补了就是无人验证的死面)。
 */
import Taro from '@tarojs/taro'
import { createWarnOnce } from './warn-once.js'
const warnedOnce = createWarnOnce()

const LOCAL_URI_RE = /^(?:wxfile|file|ttfile|myfile):\/\/|^https?:\/\/usr\//i

function isHttpUri(uri: string): boolean {
  return /^https?:\/\//i.test(uri) && !/^https?:\/\/usr\//i.test(uri)
}

export class Asset {
  /** 模块解析结果(Taro 侧 = 可直接渲染的地址) */
  uri: string
  localUri: string | undefined
  name: string
  private static readonly cache = new Map<string, Asset>()

  private constructor(source: unknown) {
    const uri = typeof source === 'string' ? source : String(source ?? '')
    this.uri = uri
    this.localUri = LOCAL_URI_RE.test(uri) ? uri : undefined
    const name = uri.split(/[?#]/)[0]?.split('/').pop() ?? ''
    this.name = decodeName(name)
  }

  static fromModule(module: unknown): Asset {
    const uri = typeof module === 'string' ? module : String(module ?? '')
    const hit = Asset.cache.get(uri)
    if (hit) return hit
    const created = new Asset(module)
    Asset.cache.set(uri, created)
    return created
  }

  static create(source: unknown): Asset {
    return Asset.fromModule(source)
  }

  static async loadAsync(modules: unknown[]): Promise<Asset[]> {
    return modules.map((item) => Asset.fromModule(item))
  }

  async downloadAsync(): Promise<Asset> {
    if (this.localUri) return this
    if (!isHttpUri(this.uri)) {
      warnedOnce(
        'asset-download-inline',
        'expo-asset:内联/相对地址无法转为小程序临时文件 ⇒ downloadAsync 不落盘,调用方走 uri 回退分支',
      )
      return this
    }
    try {
      const downloadFile = (Taro as unknown as {
        downloadFile?: (opts: { url: string }) => Promise<{
          statusCode?: number
          tempFilePath?: string
        }>
      }).downloadFile
      if (typeof downloadFile !== 'function') {
        warnedOnce(
          'asset-download-api',
          'expo-asset:宿主没有 downloadFile ⇒ 保留远程地址,调用方走 uri 回退分支',
        )
        return this
      }
      const res = await downloadFile.call(Taro, { url: this.uri })
      const status = Number(res?.statusCode ?? 0)
      if (status >= 200 && status < 300 && typeof res?.tempFilePath === 'string' && res.tempFilePath) {
        this.localUri = res.tempFilePath
        return this
      }
      warnedOnce(
        'asset-download-failed',
        `expo-asset:下载静态资源失败(status=${status || 'unknown'})⇒ 调用方走 uri 回退分支`,
      )
    } catch (err) {
      warnedOnce(
        'asset-download-error',
        `expo-asset:下载静态资源异常(${err instanceof Error ? err.message : String(err)})⇒ 调用方走 uri 回退分支`,
      )
    }
    return this
  }
}

function decodeName(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    // 含 % 但不是合法百分号编码的文件名(端内真实出现过 `100%.png` 这类命名)⇒ 原样返回
    return raw
  }
}

export default { Asset }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
