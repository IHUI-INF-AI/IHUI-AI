// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * withThirdPartySdkConsentGate.cjs — 三方 SDK 隐私同意门(2026-12-29 立)
 *
 * 立因(小米隐私合规反复驳回的根因):
 *   合并清单里 Firebase、ML Kit、HMS Push、AGConnect 四个 Provider 会在
 *   Application 创建阶段(JS 引擎、隐私弹窗之前)自动初始化并可能发起网络/采集设备信息。
 *   仅在 JS 层做隐私弹窗挡不住它们;必须从清单层摘掉自动初始化,并在用户点击
 *   「同意并继续」后由原生模块 SdkConsentGateModule 显式激活。
 *
 * 本插件做四件事:
 *   1. 向合并清单注入 tools:node="remove",移除 FirebaseInitProvider / MlKitInitProvider /
 *      HMS aaid.InitProvider / AGConnectInitializeProvider,并关闭 push_kit_auto_init_enabled;
 *   2. 把 EXPO_UPDATES_CHECK_ON_LAUNCH 钉成 NEVER(官方配置键 checkAutomatically 已在 app.config.js 修正);
 *   3. 向 app/build.gradle 注入 firebase-common / mlkit-common 的编译期显式依赖,
 *      让 SdkConsentGateModule 直接 import 调用;反射在 R8 发布包会被混淆导致 NoSuchMethod(真机实测);
 *   4. withFinalizedMod 对最终生成的 AndroidManifest.xml 兜底并做 fail-closed 校验。
 */
const { withAndroidManifest, withAppBuildGradle, withFinalizedMod } = require('expo/config-plugins')
const fs = require('node:fs')
const path = require('node:path')

const AUTO_INIT_PROVIDERS = Object.freeze([
  { name: 'com.google.firebase.provider.FirebaseInitProvider', suffix: 'firebaseinitprovider' },
  { name: 'com.google.mlkit.common.internal.MlKitInitProvider', suffix: 'mlkitinitprovider' },
  { name: 'com.huawei.hms.aaid.InitProvider', suffix: 'aaidinitprovider' },
  { name: 'com.huawei.agconnect.core.provider.AGConnectInitializeProvider', suffix: 'AGCInitializeProvider' },
])

const UPDATES_CHECK_ENV = 'EXPO_UPDATES_CHECK_ON_LAUNCH'
const PUSH_AUTO_INIT_KEY = 'push_kit_auto_init_enabled'
const TOOLS_NS = 'http://schemas.android.com/tools'
// 与 Gradle 缓存现成版本对齐(firebase-common 22.0.1 / mlkit common 18.11.0)。
// 显式 compile 依赖而不是依赖传递 implementation:后者不进 app 的编译类路径,
// 直连 import 会 Unresolved reference;反射又会被 R8 混淆打断。
const SDK_COMPILE_DEPS = Object.freeze([
  'com.google.firebase:firebase-common:22.0.1',
  'com.google.mlkit:common:18.11.0',
])
const GRADLE_MARKER = '// IHUI consent-gated SDK compile deps'

function withConsentGateManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults?.manifest
    if (!manifest) throw new Error('[withThirdPartySdkConsentGate] manifest 不存在,无法注入同意门')
    manifest.$ = manifest.$ || {}
    manifest.$['xmlns:tools'] = TOOLS_NS

    const app = (manifest.application ?? [])[0]
    if (!app) throw new Error('[withThirdPartySdkConsentGate] application 节点不存在')
    const pkg = cfg.android?.package || 'zh.ai.sq'
    const old = Array.isArray(app.provider) ? app.provider : []
    const kept = old.filter((p) => !AUTO_INIT_PROVIDERS.some((x) => p?.$?.['android:name'] === x.name))
    for (const p of AUTO_INIT_PROVIDERS) {
      kept.push({
        $: {
          'android:name': p.name,
          'android:authorities': `${pkg}.${p.suffix}`,
          'tools:node': 'remove',
        },
      })
    }
    app.provider = kept

    const metas = Array.isArray(app['meta-data']) ? app['meta-data'] : []
    const keptMeta = metas.filter((m) => m?.$?.['android:name'] !== PUSH_AUTO_INIT_KEY)
    keptMeta.push({
      $: {
        'android:name': PUSH_AUTO_INIT_KEY,
        'android:value': 'false',
        'tools:replace': 'android:value',
      },
    })
    app['meta-data'] = keptMeta

    console.info(
      `[withThirdPartySdkConsentGate] 移除自动初始化 provider ${old.length - kept.length + AUTO_INIT_PROVIDERS.length} 个,补 remove 占位 ${AUTO_INIT_PROVIDERS.length} 个`,
    )
    return cfg
  })
}

function injectSdkCompileDeps(gradleText) {
  if (gradleText.includes(GRADLE_MARKER)) return gradleText
  const missing = SDK_COMPILE_DEPS.filter(
    (coord) => !new RegExp(`implementation[\\s("']+${coord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(gradleText),
  )
  if (!missing.length) return gradleText
  const block = missing.map((coord) => `    implementation '${coord}'`).join('\n')
  return `${gradleText.trimEnd()}\n\n${GRADLE_MARKER}\ndependencies {\n${block}\n}\n`
}

function withConsentGateGradle(config) {
  return withAppBuildGradle(config, (cfg) => {
    const contents = cfg.modResults?.contents
    if (typeof contents !== 'string' || !contents.includes('dependencies {')) {
      throw new Error('[withThirdPartySdkConsentGate] app/build.gradle 结构异常,找不到 dependencies 块')
    }
    cfg.modResults.contents = injectSdkCompileDeps(contents)
    return cfg
  })
}

/**
 * 对最终清单文本做兜底与校验:缺一项就抛错(fail-closed),不允许"以为加上了"静默出包。
 */
function verifyManifestText(manifestText, pkg = 'zh.ai.sq') {
  const problems = []
  for (const p of AUTO_INIT_PROVIDERS) {
    const re = new RegExp(
      `<provider\\b[^>]*android:name="${p.name.replace(/\./g, '\\.')}"[^>]*tools:node="remove"`,
    )
    if (!re.test(manifestText)) problems.push(`缺少 ${p.name} 的 tools:node="remove" 占位`)
  }
  // expo-updates 在清单里写的是带模块前缀的全名 expo.modules.updates.EXPO_UPDATES_CHECK_ON_LAUNCH
  const updatesRe = new RegExp(
    `android:name="(?:expo\\.modules\\.updates\\.)?${UPDATES_CHECK_ENV}"[^>]*android:value="NEVER"`,
  )
  if (!updatesRe.test(manifestText)) {
    problems.push(`${UPDATES_CHECK_ENV} 未钉成 NEVER`)
  }
  if (!new RegExp(`android:name="${PUSH_AUTO_INIT_KEY}"[^>]*android:value="false"`).test(manifestText)) {
    problems.push(`${PUSH_AUTO_INIT_KEY} 未钉成 false`)
  }
  if (problems.length) {
    throw new Error(`[withThirdPartySdkConsentGate] 最终清单校验失败(${pkg}):\n- ${problems.join('\n- ')}`)
  }
  return true
}

function withConsentGateFinalized(config) {
  return withFinalizedMod(config, [
    'android',
    async (cfg) => {
      const manifestPath = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'AndroidManifest.xml')
      if (!fs.existsSync(manifestPath)) {
        throw new Error(`[withThirdPartySdkConsentGate] 找不到最终清单:${manifestPath}`)
      }
      let text = fs.readFileSync(manifestPath, 'utf8')
      // 兜底:极少数合并顺序会保留旧默认值 ALWAYS,统一改写成 NEVER。
      text = text.replace(
        new RegExp(`(<meta-data[^>]*android:name="(?:expo\\.modules\\.updates\\.)?${UPDATES_CHECK_ENV}"[^>]*android:value=")[^"]*(")`),
        '$1NEVER$2',
      )
      fs.writeFileSync(manifestPath, text)
      verifyManifestText(text, cfg.android?.package || 'zh.ai.sq')
      console.info('[withThirdPartySdkConsentGate] 最终清单校验通过')
      return cfg
    },
  ])
}

module.exports = function withThirdPartySdkConsentGate(config) {
  let next = withConsentGateManifest(config)
  next = withConsentGateGradle(next)
  return withConsentGateFinalized(next)
}

module.exports.__test__ = {
  AUTO_INIT_PROVIDERS,
  SDK_COMPILE_DEPS,
  SDK_COMPILE_DEPS_MARKER: GRADLE_MARKER,
  injectSdkCompileDeps,
  verifyManifestText,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​‌‍‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​​​‍‍​​‌‌​‌‌​⁠