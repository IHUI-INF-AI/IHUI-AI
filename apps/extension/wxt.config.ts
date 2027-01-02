// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import path from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'wxt'
import type { Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// 2026-12-31 全局字体统一(与 Web 同一份字体文件):扩展侧栏/弹窗没有自带字体文件,
// 浏览器只能退回系统字体。这里直接把 apps/web/public/fonts 里的 HarmonyOS Sans SC
// woff2 作为构建资产复制到扩展 /fonts/ 下(单一来源,不在扩展仓再存一份二进制),
// 开发期由中间件按同样路径提供。文件名与 apps/web/app/globals.css / font-slices.css
// 使用的字重切片保持同一组,改源字体时随 Web 一起更新。
const uiFontDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web/public/fonts')
const UI_FONT_FILES = [
  'HarmonyOS_SansSC_Light.woff2',
  'HarmonyOS_SansSC_Regular.gb2312-l12.woff2',
  'HarmonyOS_SansSC_Medium.gb2312-l1.woff2',
  'HarmonyOS_SansSC_Bold.gb2312-l1.woff2',
] as const

function ihuiUiFontsPlugin(): Plugin {
  return {
    name: 'ihui-ui-fonts',
    buildStart() {
      for (const name of UI_FONT_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `fonts/${name}`,
          source: readFileSync(path.join(uiFontDir, name)),
        })
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0] ?? ''
        if (!pathname.startsWith('/fonts/')) return next()
        const name = decodeURIComponent(pathname.slice('/fonts/'.length))
        if (!(UI_FONT_FILES as readonly string[]).includes(name)) return next()
        res.setHeader('Content-Type', 'font/woff2')
        res.setHeader('Cache-Control', 'public, max-age=86400')
        res.end(readFileSync(path.join(uiFontDir, name)))
      })
    },
  }
}

// 2026-12-18 搜索框全项目统一:@ihui/ui-react 的 SearchInput 转出共享实现(react-native-web 承载),
// 与 apps/web/next.config.ts 同源别名 —— 扩展侧同样把 react-native 换成 react-native-web、
// lucide-react-native 换成 lucide-react 的 DOM 实现(绝对路径从扩展自己的依赖解析,避免别名
// 换名后从共享包目录找不到包)。
const extRequire = createRequire(import.meta.url)
const rnWebEntry = extRequire.resolve('react-native-web/dist/index.js')
const lucideReactDir = path.dirname(extRequire.resolve('lucide-react/package.json'))
const lucideReactEntry = path.join(lucideReactDir, 'dist/esm/lucide-react.mjs')

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [ihuiUiFontsPlugin(), tailwindcss()],
    resolve: {
      alias: [
        { find: /^react-native$/, replacement: rnWebEntry },
        { find: /^lucide-react-native$/, replacement: lucideReactEntry },
      ],
    },
  }),
  // 2026-07-26 P0 修复:Node 17+ + Windows 把 localhost 解析为 ::1,Chrome 扩展页面
  // 用 127.0.0.1 解析 localhost 时连接被拒绝 → 显式绑 IPv4 127.0.0.1。
  // 注意:WXT dev 必须用顶层的 dev.server.host,vite.server.host 会被覆盖。
  // 2026-08-03 wxt 0.21 升级:dev.server.hostname 已移除(原 v0.20 deprecated),改用 host。
  dev: {
    server: {
      host: '127.0.0.1',
      port: 8808,
    },
  },
  manifest: {
    name: 'IHUI AI',
    description: 'IHUI AI 浏览器助手',
    // 版本不在此声明:WXT 在 manifest.version 缺省时回落本目录 package.json,
    // 而下载文件名与下载页版本也取 package.json —— 写死字面量等于两套号各走各的源头。
    minimum_chrome_version: '114',
    permissions: [
      'storage',
      'activeTab',
      'sidePanel',
      'contextMenus',
      'tabs',
      // 2026-11-07 DBG-71 收口: 'scripting' 权限全仓零 chrome.scripting 调用(grep 验证),
      // 属多余高危权限面(放大商店审核与授权弹窗),按 ledger 建议移除。
      'alarms',
      // 2026-08-01 SSO 接入:chrome.identity.launchWebAuthFlow 打开 web SSO 登录页
      'identity',
      // 2026-11-23 B3-01 真实闭环:chrome.runtime.connectNative 必须显式声明
      // nativeMessaging 权限,否则 connectNative 在扩展侧直接不可用(只有 host
      // manifest 装好也不够)。权限面只此一项,不附带任何通配主机。
      'nativeMessaging',
    ],
    host_permissions: [
      'http://localhost:8802/*',
      // 2026-08-06 补 8803:VoiceInput STT fallback 直连 ai-service(localhost:8803)
      'http://localhost:8803/*',
      'https://*.aizhs.top/*',
    ],
    // 2026-11-11 DBG-66 收口: 第三方登录 token 回传通道 —— web 端 OAuth 回调页经
    // chrome.runtime.sendMessage(extensionId, ...) 把 token 对送回扩展。白名单与
    // host_permissions 同域(生产 aizhs.top + 本地开发),background 侧再过
    // lib/external-auth 的 sender.url 判据(纵深防御)。
    externally_connectable: {
      matches: [
        'https://aizhs.top/*',
        'https://*.aizhs.top/*',
        'http://localhost:8802/*',
        'http://localhost:8803/*',
      ],
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    side_panel: {
      default_path: '/sidepanel.html',
    },
    action: {
      default_popup: 'popup.html',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
    web_accessible_resources: [
      {
        resources: ['*.css', '*.svg', 'fonts/*.woff2'],
        // 2026-07-22 P0 Round 5 鲁棒性加固:收窄 matches 防 fingerprinting
        // 原 ['<all_urls>'] 允许任何网站引用扩展资源,可被钓鱼站点探测用户是否安装扩展
        // 收窄到 aizhs.top 域 + 本地开发环境(与 host_permissions 一致)
        matches: ['http://localhost:8802/*', 'https://*.aizhs.top/*'],
      },
    ],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
