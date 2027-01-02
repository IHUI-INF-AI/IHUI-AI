// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Android ABI 拆包插件(2026-12-06 立)。
 *
 * 病灶:apps/mobile-rn/android 是 Expo prebuild 生成物(整目录 gitignore),
 * 直改 app/build.gradle 下次 prebuild 即被洗掉。缺 splits 时 assembleRelease
 * 产出的是「arm64-v8a + x86_64 合体」的 universal APK,官网下载包 247.7MB
 * (2026-12-06 现读),而真机只需要 arm64-v8a;x86_64 只服务模拟器。
 *
 * 修法:prebuild 时在 android { } 顶部注入 splits.abi,按当前构建的
 * reactNativeArchitectures(由 build-mobile-rn-release.ps1 经
 * ORG_GRADLE_PROJECT_reactNativeArchitectures 传入)逐 ABI 出包:
 *   app-arm64-v8a-release.apk / app-x86_64-release.apk
 * universalApk false ⇒ 不再产出合体包;AAB 保持 bundleRelease 的全 ABI 形态,
 * Play 由商店按设备 ABI 下发。
 *
 * 为什么默认列表仍是 arm64-v8a,x86_64:与 build-mobile-rn-release.ps1 的
 * $DefaultAbi 同源;发布腿只取 arm64 那份,模拟器仍可显式 -Abi x86_64 出包。
 */
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// [IHUI abi-splits]'

/**
 * 纯文本注入:导出给测试 import,禁止在测试里复制同一段 Groovy(§22c)。
 * @param {string} contents app/build.gradle 原文
 * @returns {string}
 */
function injectAbiSplits(contents) {
  const src = String(contents ?? '')
  if (src.includes(MARKER)) return src

  const at = /^android\s*\{[^\n]*\n/m.exec(src)
  if (!at) {
    throw new Error(
      '[withAndroidAbiSplits] build.gradle 中找不到顶层 `android {`:' +
        'RN/Expo 模板可能已变更,请复核本插件再放行(拒绝静默产出 universal APK)。',
    )
  }

  const block = [
    `${MARKER} 按 reactNativeArchitectures 逐 ABI 出包,禁止 universal APK`,
    "    def ihuiTargetAbis = (findProperty('reactNativeArchitectures') ?: 'arm64-v8a,x86_64')",
    "            .split(',').collect { it.trim() }.findAll { it }",
    '    // AGP 不允许在启用 ABI splits 时构建 AAB(会报 Multiple shrunk-resources files found)。',
    '    // 构建 AAB 的 Gradle 调用通过 -PihuiDisableAbiSplits=true 临时关闭拆包;APK 构建不受影响。',
    "    if ((findProperty('ihuiDisableAbiSplits') ?: 'false').toString() != 'true') {",
    '        splits {',
    '            abi {',
    '                enable true',
    '                reset()',
    '                ihuiTargetAbis.each { abi -> include abi }',
    '                universalApk false',
    '            }',
    '        }',
    '    }',
    '',
  ].join('\n')

  const insertAt = at.index + at[0].length
  return src.slice(0, insertAt) + block + src.slice(insertAt)
}

module.exports = function withAndroidAbiSplits(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') return cfg
    cfg.modResults.contents = injectAbiSplits(cfg.modResults.contents)
    return cfg
  })
}

module.exports.injectAbiSplits = injectAbiSplits
module.exports.MARKER = MARKER
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
