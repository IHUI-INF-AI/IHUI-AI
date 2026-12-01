// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * HMS Push Gradle/Manifest 注入（2026-11-30 立）。
 *
 * 为什么用 config plugin：apps/mobile-rn/android 不入仓，手改会被下一次 prebuild 洗掉；
 * 所有 HMS 依赖、仓库与 manifest 元数据必须可从仓库复现。
 *
 * 只注入 Android 面；iOS/EAS 不执行 android mod。appId 由 app.config 传入，
 * 不把 secret 写进仓库或 manifest。
 */
const { withAndroidManifest, withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins')

const HMS_PUSH_DEP = "implementation 'com.huawei.hms:push:6.13.0.300'"
const HUAWEI_MAVEN = "maven { url 'https://developer.huawei.com/repo/' }"

function withHuaweiMaven(config) {
  return withProjectBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents
    if (contents.includes('developer.huawei.com/repo')) return modConfig
    // buildscript 与 allprojects 两处都要有；否则 HMS AAR 只在其中一个 classpath 可见。
    contents = contents.replace(/mavenCentral\(\)/g, `mavenCentral()\n        ${HUAWEI_MAVEN}`)
    modConfig.modResults.contents = contents
    return modConfig
  })
}

function withHuaweiDependency(config) {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents
    if (contents.includes('com.huawei.hms:push')) return modConfig
    contents = contents.replace(/dependencies\s*\{/, `dependencies {\n    ${HMS_PUSH_DEP}`)
    modConfig.modResults.contents = contents
    return modConfig
  })
}

function withHuaweiManifest(config, appId) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest
    const application = manifest.application?.[0]
    if (!application) return modConfig
    const metaData = application['meta-data'] ?? []
    const ensureMeta = (name, value) => {
      if (metaData.some((item) => item.$?.['android:name'] === name)) return
      metaData.push({ $: { 'android:name': name, 'android:value': value } })
    }
    ensureMeta('com.huawei.hms.client.appid', `appid=${appId}`)
    ensureMeta('com.huawei.hms.client.channel', 'developer')
    application['meta-data'] = metaData

    const packageName = config.android?.package || 'zh.ai.sq'
    const serviceName = `${packageName}.push.HuaweiPushService`
    const services = application.service ?? []
    const exists = services.some((item) => item.$?.['android:name'] === serviceName)
    if (!exists) {
      services.push({
        $: { 'android:name': serviceName, 'android:exported': 'false' },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'com.huawei.push.action.MESSAGING_EVENT' } }],
          },
        ],
      })
    }
    application.service = services
    return modConfig
  })
}

module.exports = function withHuaweiPush(config, options = {}) {
  const appId = String(options.appId || '115751745')
  config = withHuaweiMaven(config)
  config = withHuaweiDependency(config)
  config = withHuaweiManifest(config, appId)
  return config
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
