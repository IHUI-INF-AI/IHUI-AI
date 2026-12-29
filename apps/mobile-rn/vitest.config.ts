// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const SHARED_UI_DIR = resolve(__dirname, '../../packages/shared/src/ui')

/**
 * `.svg` 当 React 组件用(react-native-svg-transformer 在 vitest 里的等价物)。
 *
 * 为什么必须在配置层:Metric 原生端用 `react-native-svg-transformer` 把
 * `assets/model-vendors/*.svg` 直接编译成组件(`brand-icon.tsx`),而 vite 默认把 svg
 * 当静态资源 —— 小文件被内联成 `data:image/svg+xml,...` 字符串,`<BrandIcon/>` 把它
 * 当组件类型渲染,jsdom 在 createElementNS 时抛
 * `InvalidCharacterError: ... did not match the Name production`,
 * 表现为「凡模型钮带品牌图标的用例全红」(input-area-model-props 实测 3 例)。
 *
 * 不用 @svgr/core:测试只断言"图标渲染出来了 / 在哪一层",用 dangerouslySetInnerHTML
 * 保留原始图形就够,不为测试引入新依赖。
 */
function svgAsReactComponent(): Plugin {
  return {
    name: 'ihui-svg-as-react-component',
    enforce: 'pre',
    load(id) {
      // 带 query 的导入(`?url` / `?inline`)保持走 vite 自己的资源处理
      if (!id.endsWith('.svg')) return null
      const raw = readFileSync(id, 'utf8')
      const openTag = /<svg[^>]*>/i.exec(raw)?.[0] ?? '<svg viewBox="0 0 24 24">'
      const viewBox = /viewBox="([^"]+)"/i.exec(openTag)?.[1] ?? '0 0 24 24'
      const inner = raw.slice(raw.indexOf(openTag) + openTag.length).replace(/<\/svg>[\s\S]*$/i, '')
      return {
        code: [
          "import React from 'react'",
          'export default function SvgIcon(props) {',
          '  return React.createElement("svg", {',
          `    viewBox: ${JSON.stringify(viewBox)},`,
          '    width: props.width,',
          '    height: props.height,',
          `    dangerouslySetInnerHTML: { __html: ${JSON.stringify(inner)} },`,
          '  })',
          '}',
        ].join('\n'),
        map: null,
      }
    },
  }
}

/**
 * `@ihui/shared/ui/*-spec` 是纯几何/结构源(不触 DOM/RN),别名必须指真实源码 ——
 * 给它写 mock 测的就是 mock。逐条手写已被证明会漏:漏配 intelligent-assistant-spec 时
 * 471 条用例照样"通过",而该组件的套件在收集期就炸(一条没跑)。所以按目录派生。
 */
const SHARED_UI_ENTRY_ALIASES = Object.fromEntries(
  byLongestKey(
    readdirSync(SHARED_UI_DIR)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/^index\./.test(f))
      .map((f) => [`@ihui/shared/ui/${f.replace(/\.(ts|tsx)$/, '')}`, resolve(SHARED_UI_DIR, f)]),
  ),
)

const SHARED_UTILS_DIR = resolve(__dirname, '../../packages/shared/src/utils')
/**
 * 同一条教训的第二处应用(见上面 `*-spec` 那段注释):`@ihui/shared/utils` 这条**父别名指向测试替身**,
 * 而 vite 的父别名按 `pattern + '/'` 前缀匹配,会把 `@ihui/shared/utils/<模块>` 整段子路径吞成
 * `<替身文件>/<模块>` ⇒ 收集期 MODULE_NOT_FOUND,整份套件**一条 it 都没跑**而账面仍在"通过"里。
 * 逐条手写必然漏(实测漏过 search-suggestions 与 storage 两条),所以按目录派生:
 * 共享 utils 目录里每个真实 `.ts` 都先于父别名解析到真源码;`index.ts` 不单独出条目(父别名就是它)。
 */
const SHARED_UTILS_ALIASES = Object.fromEntries(
  readdirSync(SHARED_UTILS_DIR)
    .filter((f) => f.endsWith('.ts') && f !== 'index.ts')
    .map((f) => [`@ihui/shared/utils/${f.replace(/\.ts$/, '')}`, resolve(SHARED_UTILS_DIR, f)]),
)

const SHARED_HOOKS_DIR = resolve(__dirname, '../../packages/shared/src/hooks')
/**
 * `@ihui/shared/hooks` 父别名与 utils 完全同型(实测第二条被吞的就是 `hooks/use-storage`):
 * 父别名指向测试替身,而它按 `pattern + '/'` 前缀匹配,会把整段子路径吞成 `<替身>/use-storage`
 * ⇒ 收集期 MODULE_NOT_FOUND,而 `pnpm test` 的账面仍显示"套件通过 / 用例数正常"。
 * 同一条规矩第二次应用:按目录派生,不逐条手写。
 */
const SHARED_HOOKS_ALIASES = Object.fromEntries(
  readdirSync(SHARED_HOOKS_DIR)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !/^index\./.test(f))
    .map((f) => [
      `@ihui/shared/hooks/${f.replace(/\.(ts|tsx)$/, '')}`,
      resolve(SHARED_HOOKS_DIR, f),
    ]),
)

/**
 * 更长子路径排在更短之前:@rollup/plugin-alias 的字符串匹配要求 `pattern + '/'` 边界,
 * 平铺目录内不会出现互相前缀,但**嵌套一旦长出来**(如 `tasks/__tests__` 之流被纳管)
 * 就会变成"短 key 先命中 ⇒ 长 key 永不可达"的静默漏配。排序是零成本的形状锁。
 */
function byLongestKey(entries: [string, string][]): [string, string][] {
  return entries.sort((a, b) => b[0].length - a[0].length)
}

const SHARED_CHAT_DIR = resolve(__dirname, '../../packages/shared/src/chat')
/**
 * 第四处应用(2026-10-29 实测漏配):chat 的**父别名指真实 barrel**(index.ts),而 barrel 是文件
 * 不是目录 ⇒ 未被显式列出的子路径(`chat/business-forms` / `chat/form-request-frame` /
 * `chat/voice-note`)被前缀吞成 `<...>/chat/index.ts/business-forms`,收集期 resolve 失败,
 * 整份套件一条不跑(症状同 utils/hooks:账面只是"1 个文件失败")。逐条手写会漏 ⇒ 按目录派生;
 * `index.ts` 不出条目,父路径那条显式别名就是它的出口。
 */
const SHARED_CHAT_ALIASES = Object.fromEntries(
  byLongestKey(
    readdirSync(SHARED_CHAT_DIR)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/^index\./.test(f))
      .map((f) => [
        `@ihui/shared/chat/${f.replace(/\.(ts|tsx)$/, '')}`,
        resolve(SHARED_CHAT_DIR, f),
      ]),
  ),
)

const SHARED_TASKS_DIR = resolve(__dirname, '../../packages/shared/src/tasks')
/**
 * 第五处应用(2026-10-29 实测):`tasks` 族此前只有 `tasks/dispatch` 一条手写替身条目,
 * `tasks/delegation-approval`(src/hooks/useTaskReceiver.ts 取用)
 * 没有任何条目,也没有派生表覆盖 ⇒ 被 `@ihui/shared` 兜底替身按前缀吞成 `<ihui-shared.ts>/tasks/…`,
 * 收集期 resolve 失败。派生表按目录补齐真源码;替身条目(若有)写在展开**之后**,
 * 靠对象键覆盖保住"替身优先于真身",展开在前只补键位不夺语义。
 */
const SHARED_TASKS_ALIASES = Object.fromEntries(
  byLongestKey(
    readdirSync(SHARED_TASKS_DIR)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/^index\./.test(f))
      .map((f) => [
        `@ihui/shared/tasks/${f.replace(/\.(ts|tsx)$/, '')}`,
        resolve(SHARED_TASKS_DIR, f),
      ]),
  ),
)

const SHARED_NOTIFICATIONS_DIR = resolve(__dirname, '../../packages/shared/src/notifications')
/**
 * 第六处应用(2026-10-29 实测):本族此前只有两条**深路径替身**条目(notification-store /
 * use-notification-websocket),而 `src/hooks/index.ts:31` 按 barrel 父路径
 * `@ihui/shared/notifications` 具名再导出 `useNotificationWebSocket` —— 父路径没条目,
 * 被兜底替身吞成 `<ihui-shared.ts>/notifications` ⇒ 收集期 "Failed to resolve import",
 * 凡触到 hooks barrel 的套件(实测 agent-screen)一条用例都不跑。
 * 派生表补齐目录内其余文件(ws-notification-adapter)到真源码;两条既有的深路径替身条目
 * 必须排在本展开**之后**(同键后者覆盖前者 ⇒ 保住替身语义不被换成真身)。
 */
const SHARED_NOTIFICATIONS_ALIASES = Object.fromEntries(
  byLongestKey(
    readdirSync(SHARED_NOTIFICATIONS_DIR)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/^index\./.test(f))
      .map((f) => [
        `@ihui/shared/notifications/${f.replace(/\.(ts|tsx)$/, '')}`,
        resolve(SHARED_NOTIFICATIONS_DIR, f),
      ]),
  ),
)

export default defineConfig({
  plugins: [svgAsReactComponent(), react()],
  resolve: {
    alias: {
      // 2026-11-11 平台适配层:业务代码用 '@/platform/*' 引用门面,与 tsconfig paths 对齐
      '@': resolve(__dirname, 'src'),
      '@ihui/shared/model-vendor': resolve(__dirname, '../../packages/shared/src/model-vendor.ts'),
      'react-native': resolve(__dirname, 'tests/__mocks__/react-native.ts'),
      // 2026-08-28 修复:lucide-react-native(Icon.mjs)import react-native-svg,
      // 真实包入口指向 Flow 源码导致 esbuild SyntaxError 'typeof' → 5 suite 加载失败。
      // mock 为渲染原生 SVG DOM 标签的 stub 组件(需配合 server.deps.inline)。
      'react-native-svg': resolve(__dirname, 'tests/__mocks__/react-native-svg.ts'),
      // nativewind 真实入口拉 react-native-css-interop(原生依赖),vitest 下解析失败会让整个
      // 测试文件加载不进来。src/context/ThemeContext.tsx 现在要同步它的 colorScheme store
      // (否则全端 dark: 类只跟系统外观、不跟 App 主题)⇒ 必须替身 + 可断言调用记录。
      nativewind: resolve(__dirname, 'tests/__mocks__/nativewind.ts'),
      'react-native-safe-area-context': resolve(
        __dirname,
        'tests/__mocks__/react-native-safe-area-context.ts',
      ),
      '@react-native-async-storage/async-storage': resolve(
        __dirname,
        'tests/__mocks__/async-storage.ts',
      ),
      '@ihui/design-tokens': resolve(__dirname, '../../packages/design-tokens/src/index.ts'),
      // expo-file-system 入口 import expo-modules-core(原生模块),vitest 下解析失败会
      // 让**整个测试文件加载不进来**(报 "Test Files N failed",但一条断言都没跑)。
      // src/theme/active-tokens.ts 与 5 个 screen 引它 ⇒ 替身必须存在。
      // 子路径 `expo-file-system/legacy` 必须**排在父别名之前**:父别名按 `pattern + '/'`
      // 前缀匹配会把它吞成 <mock>/legacy ⇒ 收集期 "Failed to resolve import"(2026-11-04
      // src/lib/apk-update.ts 引入 legacy 面时实测)。那份替身单列,因为 legacy 面
      // (createDownloadResumable / getContentUriAsync)与父替身的 File/Paths 不是同一套 API。
      'expo-file-system/legacy': resolve(__dirname, 'tests/__mocks__/expo-file-system-legacy.ts'),
      'expo-file-system': resolve(__dirname, 'tests/__mocks__/expo-file-system.ts'),
      // expo-device 与 expo-file-system 同一死法:它的 build/Device.js `import { … } from 'expo-modules-core'`,
      // 而 pnpm 严格布局下 store 里 expo-device 的兄弟面没有 expo-modules-core ⇒ vite 解析失败,
      // **收集期即失败**("Test Files 1 failed / Tests no tests",一条断言都没跑;实测撤掉本条别名即此形)。
      // src/lib/device-fingerprint.ts 现按值取它的 modelId(iOS 机型段)⇒ 替身必须存在。
      'expo-device': resolve(__dirname, 'tests/__mocks__/expo-device.ts'),
      // expo-blur(2026-12-19 底栏透明区真背景模糊恢复):真包 import expo-modules-core,
      // 求值期读全局 __DEV__ 与 globalThis.Expo.EventEmitter ⇒ 必须落回替身。
      'expo-blur': resolve(__dirname, 'tests/__mocks__/expo-blur.ts'),
      // expo-updates 与 expo-blur 同一批(2026-10-27 补):真包 Updates.ts 模块求值期读
      // globalThis.Expo.EventEmitter ⇒ App.tsx → ota-update transitively import 它的
      // app-root-background-focused-route / video-immersive-band 同型收集期失败。
      // src/lib/__tests__/ota-update.test.ts 的局部 vi.mock 工厂仍优先生效,替身只兜宿主层。
      'expo-updates': resolve(__dirname, 'tests/__mocks__/expo-updates.ts'),
      // expo-constants(2026-11-28 补):src/lib/config.ts 读 extra.appVersion 后,真包会把
      // expo-modules-core 拖进图,求值期读全局 Expo ⇒ 所有触 config.ts 的套件收集期全红。
      'expo-constants': resolve(__dirname, 'tests/__mocks__/expo-constants.ts'),
      // expo-audio:替身早已写好(tests/__mocks__/expo-audio.ts)却一直没接进本表
      // ⇒ 间接引用它的套件仍解析真包 → expo-modules-core 源码 → 收集期失败。
      'expo-audio': resolve(__dirname, 'tests/__mocks__/expo-audio.ts'),
      // expo-linking 同死法:真包 Linking.ts 引 expo-modules-core,EventEmitter 求值期读
      // globalThis.Expo.EventEmitter ⇒ jsdom TypeError,登录/SSO 套件收集期整体失败。
      'expo-linking': resolve(__dirname, 'tests/__mocks__/expo-linking.ts'),
      // expo-web-browser 同一死法(登录 / OAuth 页必引),见替身文件头。
      'expo-web-browser': resolve(__dirname, 'tests/__mocks__/expo-web-browser.ts'),
      // expo-haptics 同一死法(2026-12-11 补):真包 Haptics.ts 首行引 expo-modules-core,
      // 其 EventEmitter.ts 求值期读 globalThis.Expo.EventEmitter ⇒ jsdom TypeError。
      // 触发链 TabBar.tsx:27 → agent-screen / plaza-screen 收集期整文件失败。
      'expo-haptics': resolve(__dirname, 'tests/__mocks__/expo-haptics.ts'),
      // expo 顶层包:真包入口加载 winter/runtime.ts(require './ImportMetaRegistry')与
      // async-require/setup.ts(HMR 三件套)⇒ 收集期 "Cannot find module"。
      // 更具体的 expo-* 别名必须排在本条之前(vite alias 按数组顺序做前缀匹配)。
      expo: resolve(__dirname, 'tests/__mocks__/expo.ts'),
      // react-native-restart 与本端其它原生包同一死法,但它是 2026-09-24 才加进 active-tokens.ts
      // 的依赖而**没同步本文件** ⇒ 既无 alias 也不在 inline:被外部化后由 Node 解析,其内部
      // require('react-native') 绕过 alias 命中真实 RN 的 Flow 源码 →
      // `SyntaxError: Unexpected token 'typeof'`,**收集期即失败**。因为 active-tokens 被屏/组件/
      // ThemeContext 顶层 import,破裂面是 14 个套件 / 131 条 it() 一条都没跑(theme-active-tokens
      // 那 3 条测的就是 active-tokens 本身,却唯一被这一条依赖挡在外面)。
      // 收口必须在配置层:上一轮只给 tests/terminal-delta-live.test.ts 加局部 vi.mock,于是每个
      // 新触到 active-tokens 的套件再破一次 —— 逐套件补丁正是本条要根治的反模式。
      'react-native-restart': resolve(__dirname, 'tests/__mocks__/react-native-restart.ts'),
      // react-native-video(2026-11-17 补):同族死法 —— 真包被外部化后由 Node 解析,
      // 源码 TS/Flow 语法当场炸(`Unexpected token 'typeof'`,无堆栈),整套件收集期失败。
      'react-native-video': resolve(__dirname, 'tests/__mocks__/react-native-video.tsx'),
      // react-native-wechat-lib(2026-12-22 补):同族死法,真包 commonjs 入口带 Flow `typeof`
      // 语法被外部化后 Node 直接炸 `Unexpected token 'typeof'`,三个套件收集期 0 条。
      'react-native-wechat-lib': resolve(__dirname, 'tests/__mocks__/react-native-wechat-lib.ts'),
      // 2026-09-29 收口(同一族第三格,范本 = 下方 ihui-shared-auth / sso-core 两条 +
      // tests/shared-auth-alias-fidelity.test.ts):'@ihui/api-client' 此前指到端内手写替身
      // tests/__mocks__/ihui-api-client.ts。实测该替身只给 14 个名字,而消费面(mobile-rn/src
      // 全部取用,现读)从 '@ihui/api-client' 具名取用 250 个(其中 157 个含运行时值,如
      // fetchApi / setUnauthorizedHandler / streamChat / refreshAccessTokenOnce)——凡走这个
      // 别名且不自带 vi.mock 的用例,测的都是虚构 API。
      // 真实包本就框架无关(全 src 唯一外部导入是 @ihui/types 且实测全部 type-only):
      // 网络走 setTransport 注入口(默认包一层全局 fetch),WS 走 webSocketFactory 形参,
      // token 走 setTokenProvider,Taro 专用实现拆在 voice-stt.taro.ts 深路径——平台边界本来就是
      // adapter 注入(§3 工厂/DI),不存在"必须重写一份业务逻辑"的格子。故别名直指真实源码;
      // 替身降级为纯转发(同 ihui-shared-auth.ts 的处置:不删、只转发,防止别名被指回时长出
      // 第二份实现)。常驻锁:tests/api-client-alias-fidelity.test.ts。
      // 子路径别名必须排在父别名之前(最长匹配优先,同 @ihui/shared 各条的登记):
      // StudyPublishScreen / SubagentsScreen 按 '@ihui/api-client/endpoints/*' 深路径导入,
      // Metro 侧经 exports './endpoints/*' 解析到真实端点文件;被父别名吞掉会改写成
      // <index.ts>/endpoints/… 而解析失败。
      '@ihui/api-client/endpoints': resolve(__dirname, '../../packages/api-client/src/endpoints'),
      '@ihui/api-client/raw-error-body': resolve(
        __dirname,
        '../../packages/api-client/src/raw-error-body.ts',
      ),
      '@ihui/api-client': resolve(__dirname, '../../packages/api-client/src/index.ts'),
      // Sub-path aliases must come BEFORE their parent/base alias (longest match first)
      // 2026-09-28 收口(G-364):sso-core 从"手写替身"改为直指真实源码 —— 与同文件
      // app-control-intent / stores 那两条同一条规矩(纯逻辑模块,给它写 mock 测的就是 mock)。
      // 旧替身 ihui-shared-auth-sso-core.ts 只导出 startSSOFlow / parseSSOResponse /
      // SsoCoreOptions,这三个在真实 packages/shared/src/auth/sso-core.ts 里根本不存在;
      // 而本端真实消费方 src/lib/sso.ts 引的是 exchangeSsoCode / extractSsoCode /
      // buildSsoLoginUrl —— 替身一个都没导出,指到替身就是 undefined。sso-core 文件头自述
      // "纯逻辑,零平台依赖,仅依赖 fetch + URL"(jsdom 下具备),所以它不需要替身。
      '@ihui/shared/auth/sso-core': resolve(
        __dirname,
        '../../packages/shared/src/auth/sso-core.ts',
      ),
      // 2026-09-28 收口(G-364):auth 同上,从"手写替身"改为直指真实工厂(barrel index.ts)。
      // 旧替身 ihui-shared-auth.ts 与本端真实实现三处不同形,任一处都会让"测替身"伪装成
      // "测实现":① createInMemoryTokenStore 是同步版,忽略 onSetToken/onSetRefreshToken/
      // onClearAll 全部持久化回调;② 没有 setCachedWithoutPersist(真实 src/lib/token.ts 的
      // initApi() 靠它做 hydrate ⇒ 用替身跑真会 TypeError);③ 只声明 TokenStoreConfig,而
      // 真实类型名是 InMemoryTokenStoreOptions(TokenStoreWithUserInfo 也缺)。
      // 证据:auth-cold-start-after-logout.test.ts / auth-single-credential-source.test.ts
      // 的文件头"取材纪律"明写"别名仍是手写替身 ⇒ 必须自带 vi.mock 才测得到实现",
      // 本条收口正是把那个 vi.mock 绕道补成默认正确。
      // 2026-09-29 收口(G-365 另一半):冷启动静默重登判据的唯一实现住在共享层,端内那份
      // 已降级成 re-export。这一条必须排在 '@ihui/shared/auth' 之前 —— 父别名按 startsWith
      // 吞子路径是本文件上方反复登记过的陷阱;指向真实源码而不是替身,因为测的就是这条判据。
      '@ihui/shared/auth/auto-login-policy': resolve(
        __dirname,
        '../../packages/shared/src/auth/auto-login-policy.ts',
      ),
      // 2026-10-26:周期续期循环(shouldRefreshNow / createTokenAutoRefresh)。与上一条同型 ——
      // 必须排在 '@ihui/shared/auth' 之前(父别名按 startsWith 吞子路径),且指真实源码:
      // 这是判据本身,给它写 mock 测的就是 mock。src/lib/token.ts 按此子路径取用。
      '@ihui/shared/auth/auto-refresh': resolve(
        __dirname,
        '../../packages/shared/src/auth/auto-refresh.ts',
      ),
      // 票 L28754:登录方式优先级判据(唯一实现,2026-10-27 自 @ihui/ui-react 下沉到共享层)。
      // 同样两件事:必须排在 '@ihui/shared/auth' 父别名之前(否则被吞成 <index.ts>/login-region-policy
      // ⇒ 收集期 MODULE_NOT_FOUND),且指真实源码 —— 给它写 mock,测的就是 mock,而本票的全部价值
      // 正是"RN 与 web/扩展吃到同一份『谁排第一』"。
      '@ihui/shared/auth/login-region-policy': resolve(
        __dirname,
        '../../packages/shared/src/auth/login-region-policy.ts',
      ),
      // 票 #27:「记住登录」记录的唯一编解码出口(纯函数,零平台依赖)。同样必须排在
      // '@ihui/shared/auth' 之前 —— 父别名按 startsWith 会把子路径吞成 <index.ts>/remembered-account。
      // 指真实源码而不是替身:给它写 mock,测的就是 mock(同上方两条先例)。
      '@ihui/shared/auth/remembered-account': resolve(
        __dirname,
        '../../packages/shared/src/auth/remembered-account.ts',
      ),
      '@ihui/shared/auth': resolve(__dirname, '../../packages/shared/src/auth/index.ts'),
      '@ihui/shared/utils/date-utils': resolve(
        __dirname,
        'tests/__mocks__/ihui-shared-utils-date-utils.ts',
      ),
      // 纯逻辑模块,直接指向真实源码而非 mock:这条链路的全部价值就是"关键词判定四端同源",
      // 一旦给它写 mock,测的就是 mock。其余 @ihui/shared 子路径必须 mock(依赖 DOM/RN API),
      // 故不能照此办理。 Metro 侧同样按子路径 exports 解析(见 src/hooks/use-websocket.ts)。
      '@ihui/shared/utils/app-control-intent': resolve(
        __dirname,
        '../../packages/shared/src/utils/app-control-intent.ts',
      ),
      // 同上:投递定址判定也是纯逻辑(只读 assignment + 注入的身份),必须指向真实源码 ——
      // 给它写 mock 就等于"测 mock",而本票的全部意义是让五桥共用这一份实现。
      '@ihui/shared/utils/agent-action-addressing': resolve(
        __dirname,
        '../../packages/shared/src/utils/agent-action-addressing.ts',
      ),
      // G-853:平移钳制的共享出口。必须排在下面的 '@ihui/shared/utils' 父别名**之前** ——
      // 父别名按 startsWith 会把这条子路径吞成 <mock>/image-preview-offset(收集期 MODULE_NOT_FOUND)。
      // 与 date-utils / app-control-intent 同一处理,原因写在该两条的注释里。
      '@ihui/shared/utils/image-preview-offset': resolve(
        __dirname,
        '../../packages/shared/src/utils/image-preview-offset.ts',
      ),
      // G-1113920:在线/离线判据与横幅映射是**纯逻辑**(只读注入的探测样本,不触 DOM/RN),
      // 必须指向真实源码 —— 给它们写 mock 就等于"测 mock",而本票的全部价值是让各端共用这一份。
      // 两条都必须排在下面 '@ihui/shared/utils' / '@ihui/shared/hooks' 父别名**之前**:
      // 父别名按 startsWith(pattern+'/') 匹配,会把子路径吞成 <mock>/connectivity(收集期 MODULE_NOT_FOUND)。
      '@ihui/shared/utils/connectivity': resolve(
        __dirname,
        '../../packages/shared/src/utils/connectivity.ts',
      ),
      '@ihui/shared/hooks/use-connectivity': resolve(
        __dirname,
        '../../packages/shared/src/hooks/use-connectivity.ts',
      ),
      // 按目录派生的共享 utils 子路径别名(成因与规矩见文件头 `SHARED_UTILS_ALIASES` 的注释)。
      // 必须整体排在下面 '@ihui/shared/utils' 父别名**之前** —— 否则父替身会吞掉每一条子路径。
      ...SHARED_UTILS_ALIASES,
      '@ihui/shared/utils': resolve(__dirname, 'tests/__mocks__/ihui-shared-utils.ts'),
      // hooks 家族同上一条的应用(父别名指替身 ⇒ 子路径按前缀被吞)。
      ...SHARED_HOOKS_ALIASES,
      '@ihui/shared/hooks': resolve(__dirname, 'tests/__mocks__/ihui-shared-hooks.ts'),
      // 2026-09-27 收口:stores 从"手写替身"改为直指真实工厂。
      // 旧替身自己实现了一份 createAuthStore/createThemeStore,与真实工厂**语义不同形**——
      // 最要命的是 hydrate:替身对 tokenStore 返回 null 是"跳过保留旧值"
      // (`if (t !== null) _token = t`),真实工厂是"覆盖并派生 isAuthenticated: !!token"。
      // 于是任何用替身写的凭据用例证明的都是 mock 而不是实现(登录态清没清、
      // isAuthenticated 有没有跟着 token 走,两条都判反),而这条正是"显式登出后冷启动
      // 会不会自动登录"要用的那条链 —— 与 @ihui/shared/utils/app-control-intent 同一条规矩:
      // 给它写 mock,测的就是 mock。
      // 真实 stores 按自身文件头声明"零运行时依赖:除 zustand 外不依赖任何端特定 API
      // (@ihui/api-client 仅类型)",所以它不需要替身;各端的存储差异本来就靠注入
      // transport / tokenStore adapter 表达(内存版见 packages/shared/src/stores/transport.ts)。
      '@ihui/shared/stores': resolve(__dirname, '../../packages/shared/src/stores/index.ts'),
      // 按目录派生(成因见文件头 `SHARED_NOTIFICATIONS_ALIASES` 注释)。顺序纪律:长 key 在前 ——
      // 派生表只出深路径 key(不含 index.ts),既有的两条深路径替身条目排在展开之后,
      // 靠同键覆盖保住"替身优先于真身";barrel 父条目排最后,免得它按前缀把深路径抢走。
      ...SHARED_NOTIFICATIONS_ALIASES,
      '@ihui/shared/notifications/notification-store': resolve(
        __dirname,
        'tests/__mocks__/ihui-shared-notif-store.tsx',
      ),
      '@ihui/shared/notifications/use-notification-websocket': resolve(
        __dirname,
        'tests/__mocks__/ihui-shared-notif-ws.ts',
      ),
      // barrel 父路径的显式出口(派生表刻意不含 index.ts):指真实
      // packages/shared/src/notifications/index.ts(它只再导出 ws-notification-adapter 与
      // use-notification-websocket,不导含 JSX 的 notification-store —— 见该文件头注)。
      '@ihui/shared/notifications': resolve(
        __dirname,
        '../../packages/shared/src/notifications/index.ts',
      ),
      // 按目录派生(成因见文件头 `SHARED_TASKS_ALIASES` 注释);dispatch 的替身条目排在展开之后
      // 保住替身语义,delegation-approval 由派生表补成真源码(纯判据,给它写 mock 测的就是 mock)。
      ...SHARED_TASKS_ALIASES,
      '@ihui/shared/tasks/dispatch': resolve(
        __dirname,
        'tests/__mocks__/ihui-shared-tasks-dispatch.ts',
      ),
      // 票面缺口的最后一族(2026-10-29 实测):`src/screens/PlanDetailScreen.tsx` 按
      // '@ihui/shared/plan' 取类型,而同名目录在 packages/shared/src/plan/ 是**纯目录 + index.ts**
      // ⇒ 没有条目时被兜底替身吞成 <ihui-shared.ts>/plan。目录内除 index.ts 无其他文件,
      // 故无需派生表,一条显式父别名即可。
      '@ihui/shared/plan': resolve(__dirname, '../../packages/shared/src/plan/index.ts'),
      // 票 #27:storage key 的唯一真相。barrel 那一条别名此前指到端内替身(它手抄了一个子集,
      // 还把 FALLBACK_MODELS / SSO_CLIENT_IDS 刻意清空)——那正是 #32 同族的一格,本条已收口:
      // 真实 `packages/shared/src/constants/index.ts` 只做常量再导出(唯一的外部引用是
      // model-catalog 的 `import type`,编译期擦除),平台无关 ⇒ 别名直指真实源码,
      // 与同文件 auth / chat / ui / api-client 各条同一条规矩(纯逻辑/纯常量给它写 mock,测的就是 mock)。
      // 子路径别名仍排在前面(最长匹配优先,父别名按 startsWith 会吞子路径)。
      '@ihui/shared/constants/storage-keys': resolve(
        __dirname,
        '../../packages/shared/src/constants/storage-keys.ts',
      ),
      // 开发者空间屏的跨端分段表(条目构成/顺序/i18n 键)同上一条规矩:纯常量直指真实源码,
      // 给它写 mock 测的就是 mock。子路径别名必须排在父别名之前(最长匹配优先)。
      '@ihui/shared/constants/developer-space': resolve(
        __dirname,
        '../../packages/shared/src/constants/developer-space.ts',
      ),
      // 操盘手计划宣传页的跨端段表(段落构成/顺序/i18n 键/图片槽位)同上一条规矩:纯常量直指真实
      // 源码,给它写 mock 测的就是 mock。子路径别名必须排在父别名之前(最长匹配优先)。
      '@ihui/shared/constants/trader-plan-promo': resolve(
        __dirname,
        '../../packages/shared/src/constants/trader-plan-promo.ts',
      ),
      '@ihui/shared/constants/remote-power': resolve(
        __dirname,
        '../../packages/shared/src/constants/remote-power.ts',
      ),
      '@ihui/shared/constants': resolve(__dirname, '../../packages/shared/src/constants/index.ts'),
      // D111:权限档展示为纯逻辑模块(chat barrel 无 DOM/RN 依赖),指向真实源码而非 mock ——
      // 档位取词的价值就是"三端同源",给它写 mock 测的就是 mock。子路径 alias 必须在根 alias 前。
      // 子路径别名必须排在父路径之前(最长匹配优先,同 @ihui/shared/utils 的注释)。
      // D64② 接线回归:imagePreview 判据直连真实 element-pack,不写 mock(测 mock 即测假)。
      '@ihui/shared/chat/element-pack': resolve(
        __dirname,
        '../../packages/shared/src/chat/element-pack.ts',
      ),
      // D64⑤ 收口:元素包历史读回守卫同为纯逻辑(parseElementPackFrames 零平台依赖),
      // 直连真实源码;子路径 alias 必须排在 '@ihui/shared/chat' 父别名之前(最长匹配优先)。
      '@ihui/shared/chat/element-pack-history': resolve(
        __dirname,
        '../../packages/shared/src/chat/element-pack-history.ts',
      ),
      // D38 队列语义判定(queueInteractionPerms/effectiveMode 同族)同为纯逻辑,
      // QueueInteractionBar 深路径取用;同样排在父别名之前(最长匹配优先)。
      '@ihui/shared/chat/queue-interactions': resolve(
        __dirname,
        '../../packages/shared/src/chat/queue-interactions.ts',
      ),
      // D69 排队许可判定(queueInteractionPerms/deniedNotice 同族)同为纯逻辑,同一处置。
      '@ihui/shared/chat/input-notices': resolve(
        __dirname,
        '../../packages/shared/src/chat/input-notices.ts',
      ),
      // D20 会话置顶:conversation-pin 同为纯逻辑(不触网络/DOM),必须指向真实源码 ——
      // 给它写 mock 测的就是 mock(同 app-control-intent 的理由)。子路径 alias 排在
      // '@ihui/shared/chat' 父路径之前(最长匹配优先)。
      '@ihui/shared/chat/conversation-pin': resolve(
        __dirname,
        '../../packages/shared/src/chat/conversation-pin.ts',
      ),
      // 2026-10-19:斜杠命令模板类 id 清单(跨端单一真相源,web 与 RN 共用同一份)。
      // 子路径别名必须排在下面 '@ihui/shared/chat' 父别名之前 —— 父别名按
      // startsWith(pattern+'/') 匹配,会把 '@ihui/shared/chat/slash-command-ids'
      // 整段子路径吞成 <barrel>/slash-command-ids ⇒ 收集期 MODULE_NOT_FOUND。
      '@ihui/shared/chat/slash-command-ids': resolve(
        __dirname,
        '../../packages/shared/src/chat/slash-command-ids.ts',
      ),
      // 按目录派生(成因见文件头 `SHARED_CHAT_ALIASES` 注释):本族父别名指真实 barrel(index.ts),
      // 未被显式列出的子路径会被前缀吞成 <...>/chat/index.ts/<模块>。派生表排在父别名之前
      // (长 key 在前),且与上面各条同为真源码 —— 同键覆盖不改变语义。
      ...SHARED_CHAT_ALIASES,
      '@ihui/shared/chat': resolve(__dirname, '../../packages/shared/src/chat/index.ts'),
      // O81 票③:shared 包新增 './ui' 子路径导出(barrel + 纯 spec 模块,无 DOM/RN 依赖),
      // 当时漏配别名 ⇒ 父别名 '@ihui/shared' 按 startsWith(pattern+'/') 吞掉 '@ihui/shared/ui',
      // 改写成 <mock ihui-shared.ts>/ui 而解析失败(BackChevron.tsx / VoiceInput.tsx 等收集期即炸)。
      // 派生表见文件头 SHARED_UI_ENTRY_ALIASES;必须整体排在 '@ihui/shared/ui' 与 '@ihui/shared'
      // 之前(最长匹配优先)。
      ...SHARED_UI_ENTRY_ALIASES,
      // 2026-10-17 收口:UI 控件注册表的**安全判据**已下沉 @ihui/shared/ui-control
      // (两端各写一份时词表已经漂开:发布/发送/分享/充值 与 pwd/credential/密钥 等在本端
      // 原本不屏蔽,小程序端屏蔽 ⇒ 同一控件两端暴露面不同)。
      // 与上方 '@ihui/shared/ui' 同型:漏配别名 ⇒ 父别名 '@ihui/shared' 按 startsWith 吞成
      // <mock ihui-shared.ts>/ui-control,收集期即炸(实测 ui-field-registry / ui-action-registry
      // 两个套件 0 条跑,报 "Failed to resolve import")。
      // 指真实源码而非 mock:判据零平台依赖,且本票的全部价值就是"两端同源"——
      // 给它写 mock 测的就是 mock(同 app-control-intent / app-control-intent 各条的规矩)。
      '@ihui/shared/ui-control': resolve(
        __dirname,
        '../../packages/shared/src/ui-control/index.ts',
      ),
      '@ihui/shared/ui': resolve(__dirname, '../../packages/shared/src/ui/index.ts'),
      // D28 补齐层(2026-10-03):「用场景分析」的判据与场景目录已从 web 下沉到
      // @ihui/shared/import-analysis{,/scenarios}。两条都必须排在下面的
      // '@ihui/shared' 兜底 mock 之前 —— 父别名按 startsWith(pattern+'/') 匹配,
      // 会把子路径吞进 <mock ihui-shared.ts>/import-analysis 而解析失败
      // (rn-app 的 ImportAnalysisSheet 收集期即炸,与 ui 那次同型)。
      // 指真实源码而非 mock:判据是纯函数(无 DOM/RN 依赖),给它写 mock 测的就是 mock。
      '@ihui/shared/import-analysis/scenarios': resolve(
        __dirname,
        '../../packages/shared/src/import-analysis/scenarios.ts',
      ),
      '@ihui/shared/import-analysis': resolve(
        __dirname,
        '../../packages/shared/src/import-analysis/provenance.ts',
      ),
      '@ihui/types/permission-mode': resolve(
        __dirname,
        '../../packages/types/src/permission-mode.ts',
      ),
      // 跨端分享正文通道(2026-11-01 引入):packages/app 的 8 个屏按 '@ihui/shared/share' 取用,
      // 缺本条目时父别名 '@ihui/shared' 按 startsWith 吞成 <mock>/share ⇒ 36 个套件收集期
      // MODULE_NOT_FOUND。该模块只用 React ref/context、零平台依赖 ⇒ 直指真实源码
      // (给它写 mock 测的就是 mock,同 utils/app-control-intent 的规矩)。
      '@ihui/shared/share': resolve(__dirname, '../../packages/shared/src/share/index.ts'),
      // 画布几何/编排纯逻辑(无 DOM/RN 依赖),与上面纯逻辑子路径同规:必须排在
      // '@ihui/shared' 兜底 mock 之前,否则被吞成 <mock>/canvas ⇒ 收集期解析失败
      // (tests/__mocks__/ihui-rn-app.ts 再导出 ChatScreen → ChatFlowCanvas 取用本路径)。
      '@ihui/shared/canvas': resolve(__dirname, '../../packages/shared/src/canvas/index.ts'),
      // Base alias last so it only catches direct @ihui/shared imports
      '@ihui/shared': resolve(__dirname, 'tests/__mocks__/ihui-shared.ts'),
      '@ihui/types': resolve(__dirname, 'tests/__mocks__/ihui-types.ts'),
      // 具体子路径优先:父别名 '@ihui/rn-app' 指端内 props 捕获替身,按 pattern + '/' 前缀匹配
      // 会把 '@ihui/rn-app/features/...' 吞成 <替身>/features/... ⇒ 收集期 MODULE_NOT_FOUND。
      // RN 新屏按 features 子路径消费共享屏时,测试必须能渲染真身(否则测的是替身)。
      '@ihui/rn-app/features': resolve(__dirname, '../../packages/app/src/features'),
      // 波形共享组件已收进 @ihui/rn-app/components/VoiceWaveform;不单独放行会被根替身吞掉。
      '@ihui/rn-app/components/VoiceWaveform': resolve(
        __dirname,
        '../../packages/app/src/components/VoiceWaveform.tsx',
      ),
      // 智汇值助手卡已统一到共享唯一实现(RN/小程序同一份);测试必须渲染真身。
      '@ihui/rn-app/components/IntelligentAssistantCard': resolve(
        __dirname,
        '../../packages/app/src/components/IntelligentAssistantCard.tsx',
      ),
      '@ihui/rn-app': resolve(__dirname, 'tests/__mocks__/ihui-rn-app.ts'),
      '@react-native-clipboard/clipboard': resolve(
        __dirname,
        'tests/__mocks__/react-native-clipboard.ts',
      ),
    },
  },
  test: {
    include: [
      'src/**/__tests__/**/*.test.{ts,tsx}',
      'src/**/tests/**/*.test.{ts,tsx}',
      'tests/**/*.test.{ts,tsx}',
    ],
    exclude: ['**/node_modules/**', '**/.git/**', 'dist/**', 'tests/*-debug*.test.tsx'],
    environment: 'jsdom',
    // 固定测试环境变量:Vitest 会自动加载 .env 注入 process.env,
    // 若开发者本地 .env 指向生产域名(如 EXPO_PUBLIC_API_BASE_URL),会导致
    // 依赖默认值的测试(如 config.ts 的 localhost:8802)非确定性失败。
    // 此处显式覆盖,保证测试环境始终确定性。
    env: {
      EXPO_PUBLIC_API_BASE_URL: 'http://localhost:8802',
      EXPO_PUBLIC_WEB_URL: 'http://localhost:8801',
    },
    setupFiles: ['./tests/setup.ts'],
    // 并发定死 4(等价 CLI `--maxWorkers=4`,只作用于本包;根级/其他包不受影响)。
    // 2026-11-03 全量实测(本机 20 核):默认并发会开满 19 个 worker,整棵进程树峰值工作集
    // 4076 MB —— 贴着 4 GB 天花板,同时满载把 g-469 这类整屏渲染套件压垮(1 文件 7 例失败);
    // 压到 4 worker 后同一份全量峰值只剩 1186 MB(加 20s testTimeout 时 1208 MB)且全绿。
    // 即"内存天花板"与"负载误杀"两个症状同源,都是并发度默认值问题,故在配置层收口,不再靠命令行 flag。
    maxWorkers: 4,
    // 单测超时提到 20s:g-469 单跑 9 passed / 19.4s(整屏渲染 + 多段 waitFor 异步收束)属正常耗时,
    // 10s 的默认上限在默认并发的满载下会把这类正常耗时误判成超时(该套件自身仍按文件内
    // vi.setConfig 声明的 60s 运行;这里抬的是全局上限,不降任何断言强度,也不放慢失败路径)。
    testTimeout: 20_000,
    // 钩子超时同步抬到 20s:hookTimeout 是独立默认值(默认 10s,testTimeout 管不到它)。
    // 2026-11-03 全量第 2 轮实测(机器被他人在跑的构建压满、transform 累计 865s 的那轮),
    // g-469 的 beforeEach(仅重置 mock/清请求记录)报 "Hook timed out in 10000ms" 并连带 4 例翻红
    // —— 是负载把 10s 默认值打穿,不是钩子本身有慢逻辑;抬到 20s 与 testTimeout 对齐,
    // 仍远低于该套件文件内声明的 60s,断言与清理步骤一条不减。
    hookTimeout: 20_000,
    server: {
      deps: {
        inline: [
          'react-native',
          // lucide-react-native 是 node_modules ESM,若被 vitest 外部化,
          // 其内部的 import 'react-native-svg' 走 node 原生解析(不经过 alias),
          // 仍会命中真实包的 Flow 源码 → 必须与 react-native-svg 一起 inline
          'lucide-react-native',
          'react-native-svg',
          '@react-navigation/native',
          '@react-navigation/native-stack',
          '@ihui/api-client',
          'react-native-safe-area-context',
          '@ihui/shared',
        ],
      },
    },
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
