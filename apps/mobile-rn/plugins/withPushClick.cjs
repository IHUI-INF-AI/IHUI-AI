// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FCM 通知点击原生桥（2026-11-29 立）。
 *
 * 为什么需要：
 *   FCM 的 notification 载荷在后台由系统直接落窗，点击产生的 Intent 带业务 extras，
 *   但 Expo Notifications 的 response 链路不解析这些 extras（实测 response.data 为空），
 *   于是点通知只会回到上次页面，而不是审批/会话/任务详情。
 *
 * 本插件在 expo prebuild / EAS Build 阶段自动：
 *   1. 把 PushClickStore/Module/Package 三个 Kotlin 模板复制到
 *      android/app/src/main/java/<package>/push/；
 *   2. MainApplication 注册 PushClickPackage；
 *   3. MainActivity 在 onCreate/onNewIntent 调 PushClickStore.capture(intent)。
 *
 * 约束：
 *   - android/ 整目录在 .gitignore 内，直接手改不会进仓、下次 prebuild 即被洗掉；
 *     本插件是唯一可重复生成的来源。
 *   - 幂等：重复 prebuild 不会重复插入 import/注册/采集调用。
 *   - 包名从 config.android.package 派生，不硬编码 zh.ai.sq。
 */
const { withDangerousMod, withMainActivity, withMainApplication } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const TEMPLATE_DIR = path.join(__dirname, 'templates', 'pushclick')
const TEMPLATE_FILES = [
  'PushClickStore.kt',
  'PushClickModule.kt',
  'PushClickPackage.kt',
  'NotificationDiagnosticsModule.kt',
  'HuaweiPushModule.kt',
  'HuaweiPushService.kt',
  'SdkConsentGateModule.kt',
]

function renderTemplate(name, androidPackage) {
  return fs
    .readFileSync(path.join(TEMPLATE_DIR, name), 'utf8')
    .replace(/__PACKAGE__/g, androidPackage)
}

function withPushClickFiles(config, androidPackage) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest?.platformProjectRoot
      if (!projectRoot) return modConfig
      const packagePath = androidPackage.replace(/\./g, path.sep)
      const destDir = path.join(projectRoot, 'app', 'src', 'main', 'java', packagePath, 'push')
      fs.mkdirSync(destDir, { recursive: true })
      for (const file of TEMPLATE_FILES) {
        const dest = path.join(destDir, file)
        const body = renderTemplate(file, androidPackage)
        // 幂等：内容一致不写，避免无谓 mtime 抖动触发全量重编。
        if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== body) {
          fs.writeFileSync(dest, body)
        }
      }
      return modConfig
    },
  ])
}

function withPushClickApplication(config, androidPackage) {
  return withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents
    const importLine = `import ${androidPackage}.push.PushClickPackage`
    if (!contents.includes(importLine)) {
      contents = contents.replace(
        new RegExp(`package ${androidPackage.replace(/\./g, '\\.')}`),
        `package ${androidPackage}\n${importLine}`,
      )
    }
    if (!contents.includes('PushClickPackage()')) {
      contents = contents.replace(
        /(PackageList\(this\)\.packages\.apply\s*\{)/,
        `$1\n          add(PushClickPackage())`,
      )
    }
    modConfig.modResults.contents = contents
    return modConfig
  })
}

function withPushClickActivity(config, androidPackage) {
  return withMainActivity(config, (modConfig) => {
    let contents = modConfig.modResults.contents
    const importLine = `import ${androidPackage}.push.PushClickStore`
    if (!contents.includes(importLine)) {
      contents = contents.replace(
        new RegExp(`package ${androidPackage.replace(/\./g, '\\.')}`),
        `package ${androidPackage}\n\n${importLine}`,
      )
    }
    if (!contents.includes('import android.content.Intent')) {
      contents = contents.replace(
        new RegExp(`${importLine.replace(/\./g, '\\.')}`),
        `${importLine}\nimport android.content.Intent`,
      )
    }
    if (!contents.includes('override fun onNewIntent')) {
      // Expo 57 的 MainActivity 模板没有 onNewIntent；FCM 在应用已运行时点通知
      // 只走 onNewIntent，不补这段就只有冷启动能落页。
      const method = [
        '  override fun onNewIntent(intent: Intent) {',
        '    super.onNewIntent(intent)',
        '    setIntent(intent)',
        '    PushClickStore.capture(intent)',
        '  }',
        '',
      ].join('\n')
      if (contents.includes('override fun getMainComponentName')) {
        contents = contents.replace(/(\n\s*override fun getMainComponentName)/, `\n${method}$1`)
      } else {
        contents = contents.replace(
          /(\n\s*override fun createReactActivityDelegate)/,
          `\n${method}$1`,
        )
      }
    }
    if (!/super\.onCreate\((?:null|savedInstanceState)\)[\s\S]{0,80}PushClickStore\.capture\(intent\)/.test(contents)) {
      // onCreate：生产模板是 super.onCreate(null)，兼容 savedInstanceState 形态。
      contents = contents.replace(
        /super\.onCreate\((null|savedInstanceState)\)/,
        (match, arg) => `super.onCreate(${arg})\n    PushClickStore.capture(intent)`,
      )
    }
    if (!/override fun onNewIntent[\s\S]{0,160}PushClickStore\.capture\(intent\)/.test(contents)) {
      contents = contents.replace(
        /(override fun onNewIntent\(intent: Intent\) \{[\s\S]*?setIntent\(intent\))/,
        '$1\n    PushClickStore.capture(intent)',
      )
    }
    modConfig.modResults.contents = contents
    return modConfig
  })
}

module.exports = function withPushClick(config) {
  const androidPackage = config.android?.package || 'zh.ai.sq'
  config = withPushClickFiles(config, androidPackage)
  config = withPushClickApplication(config, androidPackage)
  config = withPushClickActivity(config, androidPackage)
  return config
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
