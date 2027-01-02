// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 原生小程序字体统一(2027-01-01 立):把项目 HarmonyOS Sans SC 字库通过
 * Taro.loadFontFace(wx.loadFontFace) 注册进 WebView 渲染层,让原生端不再回退系统字体。
 *
 * 为什么用 https://www.aizhs.top 而不是 aizhs.top / 本地文件:
 * - 2026-07-27 旧实现用 https://aizhs.top/fonts/ 遇 TLS 失败 + 渲染层 ERR_CACHE_MISS,
 *   2027-01-01 实测改走已配好证书与 access-control-allow-origin:* 的 www 域名;
 * - 小程序包不能内置数 MB 字库,wx.loadFontFace 支持 https / Data URL;
 * - 2027-01-02 起四档(Light 300/Regular 400/Medium 500/Bold 700)统一改用官方完整字库(20902 汉字,WOFF2 每档约 4.1MB),
 *   文件名沿用历史 gb2312 兼容路径,避免再造第二套字体入口;
 * - 2027-01-02 实测 www 上 Regular 旧缓存命中的响应缺少 access-control-allow-origin
 *   (Medium/Bold 正常),统一带字库版本 query 换缓存键,保证四档跨域响应都带 CORS 头。
 * 失败显式处理(2027-01-02 收紧):四档字体任一加载失败/超时都不静默以系统字体渲染页面,
 * 由 ensureHarmonyFontsLoaded 弹出原生重试框；用户退出小程序前不挂载页面内容。
 */
import Taro from '@tarojs/taro'

export const HARMONY_FONT_FAMILY = 'HarmonyOS Sans SC'
const HARMONY_FONT_CACHE_TAG = '?v=20270102-full'
export const HARMONY_FONT_SOURCES = [
  {
    weight: '300',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
  {
    weight: '400',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
  {
    weight: '500',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
  {
    weight: '700',
    url: `https://www.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2${HARMONY_FONT_CACHE_TAG}`,
  },
] as const

/** 加载单档字体；success/fail 与 Promise 两种回调形态都收敛成同一个结果。 */
const HARMONY_FONT_LOAD_TIMEOUT_MS = 15000

function loadHarmonyFont(weight: string, url: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = (error?: unknown) => {
      if (settled) return
      settled = true
      if (timer !== undefined) clearTimeout(timer)
      if (error === undefined) resolve()
      else reject(error instanceof Error ? error : new Error(String(error)))
    }
    timer = setTimeout(() => {
      settle(new Error(`字重 ${weight} 加载超时`))
    }, HARMONY_FONT_LOAD_TIMEOUT_MS)
    try {
      const pending = Taro.loadFontFace({
        global: true,
        family: HARMONY_FONT_FAMILY,
        source: `url("${url}")`,
        desc: { weight, style: 'normal' },
        success: () => settle(),
        fail: (res) => settle(new Error(`字重 ${weight} 加载失败: ${res?.errMsg ?? 'unknown'}`)),
      }) as Promise<unknown> | undefined
      if (pending && typeof pending.then === 'function') {
        pending.then(
          () => settle(),
          (error) => settle(error),
        )
      }
    } catch (error) {
      settle(error)
    }
  })
}

/** 仅在微信小程序(weapp)注册全局字面；H5 已由 index.html 的 @font-face 提供。 */
export function loadHarmonyFonts(): Promise<void> {
  if (process.env.TARO_ENV !== 'weapp') return Promise.resolve()
  if (typeof Taro.loadFontFace !== 'function') {
    return Promise.reject(new Error('当前基础库不支持 loadFontFace，无法加载项目字体'))
  }
  return Promise.all(
    HARMONY_FONT_SOURCES.map((font) => loadHarmonyFont(font.weight, font.url)),
  ).then(() => undefined)
}

/**
 * 启动字体门：四档字体全部就绪才放行页面；失败/超时弹原生重试框，不静默降级系统字体。
 */
export async function ensureHarmonyFontsLoaded(): Promise<void> {
  if (process.env.TARO_ENV !== 'weapp') return
  for (;;) {
    try {
      await loadHarmonyFonts()
      return
    } catch (error) {
      console.error('[IHUI] 项目字体加载失败:', error)
      const result = await Taro.showModal({
        title: '字体加载失败',
        content: '项目字体尚未加载完成，请检查网络后重试。',
        confirmText: '重试',
        cancelText: '退出',
        showCancel: true,
      })
      if (result.confirm) continue
      if (typeof Taro.exitMiniProgram === 'function') {
        void Taro.exitMiniProgram()
      }
      throw error instanceof Error ? error : new Error(String(error))
    }
  }
}
