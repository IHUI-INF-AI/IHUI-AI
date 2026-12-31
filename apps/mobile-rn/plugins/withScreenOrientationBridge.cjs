// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 屏幕方向桥 + 主 Activity 方向合法化的 Expo Config Plugin（2026-12-11）。
 *
 * 立因（真机实测，不是设防想象）：
 *   - `apps/mobile-rn/android/` 整目录在 .gitignore 内（Expo prebuild 生成物）。手改
 *     `MainActivity` 的 `android:screenOrientation`、手写 `OrientationModule.kt`、手改
 *     `<application android:debuggable>` 都只在本机这份目录里成立，下一次 `prebuild --clean`
 *     （官方出包脚本每次都会跑）全部丢失 —— 症状是「1.31.5 能横屏的包重出一次就变回竖屏锁定」。
 *   - JS 侧 `WebViewScreen.tsx` 的方向契约是 `NativeModules.IHUIOrientation`（lockLandscape /
 *     lockPortrait / unlock），要求 prebuild 后原生模块仍在、MainActivity 不是 landscape 锁定、
 *     release 包不得带 debuggable（debuggable=true 会让 Hermes/RN 在录屏授权弹窗前后偶发
 *     "Unable to load script" 红屏，1.31.4 真机复现过）。
 *
 * 注入清单（全部幂等，重复 prebuild 不叠加）：
 *   1. 源码：把 `plugins/templates/orientation/android/OrientationModule.kt` 复制进
 *      `android/app/src/main/java/<pkg>/orientation/`（`__PACKAGE__` 占位替换成实际包名）。
 *   2. MainApplication：插 `import <pkg>.orientation.OrientationPackage;` 与
 *      `add(OrientationPackage())`（锚点 `.packages.apply {`）。
 *   3. AndroidManifest：`.MainActivity` 的 `android:screenOrientation` 钉为 `portrait`
 *      （应用常态永久竖屏；远控画面由 JS 调原生桥在运行时切 SENSOR_LANDSCAPE，
 *      离开远控后显式锁回 PORTRAIT，远控中不接受竖屏）；
 *      `<application>` 钉 `android:debuggable="false"` + `tools:ignore="HardcodedDebugMode"`，
 *      并确保根节点声明 `xmlns:tools`。
 *
 * 刻意不做的事：不在这里写 `android:screenOrientation="landscape"` —— 那正是 2026-12-10
 * 旧插件 `withSensorLandscape.cjs` 的病根（全局强制横屏，「我的」页六列统计条被拉伸裁切）。
 * 方向策略只允许两处：app.json 的 `orientation: "portrait"`（静态永久竖屏基线）+ 本桥的运行时切换（仅远控横屏）。
 */
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const TEMPLATE_DIR = path.join(__dirname, 'templates', 'orientation', 'android')
const TEMPLATE_FILE = 'OrientationModule.kt'
const TOOLS_NS = 'http://schemas.android.com/tools'

function readTemplate(name, androidPackage) {
  const raw = fs.readFileSync(path.join(TEMPLATE_DIR, name), 'utf8')
  return raw.replace(/__PACKAGE__/g, androidPackage)
}

function withOrientationSource(config) {
  return withDangerousMod(config, [
    'android',
    (modConfig) => {
      const projRoot =
        modConfig._modSourcePath ||
        modConfig.platformProjectRoot ||
        modConfig.modRequest?.platformProjectRoot ||
        ''
      if (!projRoot) {
        console.warn('[withScreenOrientationBridge] 跳过源码生成：拿不到 Android 工程根')
        return modConfig
      }
      const pkg = modConfig.android?.package || 'zh.ai.sq'
      const pkgPath = pkg.replace(/\./g, '/')
      const destDir = path.join(projRoot, 'app', 'src', 'main', 'java', pkgPath, 'orientation')
      fs.mkdirSync(destDir, { recursive: true })
      const body = readTemplate(TEMPLATE_FILE, pkg)
      const dest = path.join(destDir, TEMPLATE_FILE)
      // 幂等：内容一致就不写，避免每次 prebuild 顶新 mtime 触发全量重编
      if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== body) {
        fs.writeFileSync(dest, body, 'utf8')
      }
      return modConfig
    },
  ])
}

function withOrientationMainApplication(config) {
  return withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents
    // 同 withRemoteHost：回调里 mod.modConfig 为空，必须读插件收到的最终配置，
    // 否则 dev 包名（zh.ai.sq.dev）下 import 仍指向 zh.ai.sq 导致编译失败。
    const pkg = config.android?.package || mod.modConfig?.android?.package || 'zh.ai.sq'
    const importLine = `import ${pkg}.orientation.OrientationPackage;`

    if (!contents.includes(importLine)) {
      const lastImport = contents.lastIndexOf('\nimport ')
      if (lastImport >= 0) {
        const lineEnd = contents.indexOf('\n', lastImport + 1)
        const at = lineEnd >= 0 ? lineEnd : contents.length
        contents = contents.slice(0, at) + `\n${importLine}` + contents.slice(at)
      } else {
        contents = `${importLine}\n${contents}`
      }
    }

    if (!contents.includes('OrientationPackage()')) {
      const marker = '.packages.apply {'
      if (contents.includes(marker)) {
        const idx = contents.indexOf(marker) + marker.length
        contents =
          contents.slice(0, idx) + '\n          add(OrientationPackage())' + contents.slice(idx)
      } else {
        console.warn(
          '[withScreenOrientationBridge] 认不出 MainApplication 结构，请手动 add(OrientationPackage())',
        )
      }
    }

    mod.modResults.contents = contents
    return mod
  })
}

/**
 * 纯函数式清单改写（导出给单测直接钉住；plugin 只做挂载）。
 * @param {any} manifest expo 的 `modResults.manifest`
 * @returns {any} 同一个 manifest（就地改写）
 */
function applyOrientationManifest(manifest) {
  const root = manifest?.manifest
  if (!root) return manifest
  root.$ = root.$ || {}
  if (!root.$['xmlns:tools']) root.$['xmlns:tools'] = TOOLS_NS

  const application = root.application?.[0]
  if (!application) {
    console.warn(
      '[withScreenOrientationBridge] manifest 缺 <application>，方向与 debuggable 未改写',
    )
    return manifest
  }
  application.$ = application.$ || {}
  application.$['android:debuggable'] = 'false'
  const ignore = String(application.$['tools:ignore'] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!ignore.includes('HardcodedDebugMode')) ignore.push('HardcodedDebugMode')
  application.$['tools:ignore'] = ignore.join(',')

  const activities = application.activity ?? []
  const main = activities.find((a) => {
    const name = a?.$?.['android:name'] || ''
    return name === '.MainActivity' || name.endsWith('.MainActivity')
  })
  if (main) {
    main.$['android:screenOrientation'] = 'portrait'
  } else {
    console.warn(
      '[withScreenOrientationBridge] manifest 找不到 .MainActivity，screenOrientation 未改写',
    )
  }
  return manifest
}

function withOrientationManifest(config) {
  return withAndroidManifest(config, (mod) => {
    applyOrientationManifest(mod.modResults)
    return mod
  })
}

module.exports = function withScreenOrientationBridge(config) {
  config = withOrientationSource(config)
  config = withOrientationMainApplication(config)
  config = withOrientationManifest(config)
  return config
}

module.exports.applyOrientationManifest = applyOrientationManifest
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
