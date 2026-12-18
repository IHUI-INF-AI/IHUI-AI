// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RN 0.86.2 的 @react-native/gradle-plugin included build 在 settings.gradle.kts 里写死
// foojay-resolver-convention 1.0.0。该插件只用于自动下载 JDK;GitHub runner 访问
// plugins.gradle.org 偶发解析失败会直接阻断 APK(2026-11-29 run 2821 实测)。
// runner 与本地均已固定 JDK 17,移除这一行不影响产物,且避免把出包绑死在插件门户网络。
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '../..')
const pnpm = path.join(root, 'node_modules', '.pnpm')
let patched = 0

function patchFile(file) {
  let s
  try {
    s = fs.readFileSync(file, 'utf8')
  } catch {
    return false
  }
  if (!s.includes('foojay-resolver-convention')) return false
  const next = s.replace(/^.*foojay-resolver-convention.*\n/gm, '')
  fs.writeFileSync(file, next)
  patched += 1
  console.log('[patch-rn-gradle-toolchain] removed foojay plugin:', file)
  return true
}

// Expo 57 的 codegen 在 :expo 内生成 ExpoModulesPackageList,会引用 expo-updates 的
// UpdatesPackage/UpdatesModule;但 :expo 的 build.gradle 未声明 project(':expo-updates'),
// clean 之后 :expo:compileReleaseKotlin 必然 Unresolved reference(2026-12-14 实测)。
function ensureExpoUpdatesDependency(file) {
  let s
  try {
    s = fs.readFileSync(file, 'utf8')
  } catch {
    return false
  }
  if (s.includes("implementation project(':expo-updates')")) return false
  if (!s.includes("implementation 'org.brotli:dec:0.1.2'")) return false
  const next = s.replace(
    /(^.*implementation 'org\.brotli:dec:0\.1\.2'.*\n)/m,
    "$1  // IHUI: :expo 的 codegen 引用 expo-updates 的 UpdatesPackage/UpdatesModule\n" +
      "  implementation project(':expo-updates')\n"
  )
  if (next === s) return false
  fs.writeFileSync(file, next)
  patched += 1
  console.log('[patch-rn-gradle-toolchain] expo += project(:expo-updates):', file)
  return true
}

if (fs.existsSync(pnpm)) {
  for (const entry of fs.readdirSync(pnpm)) {
    if (entry.startsWith('@react-native+gradle-plugin@')) {
      patchFile(path.join(pnpm, entry, 'node_modules', '@react-native', 'gradle-plugin', 'settings.gradle.kts'))
    } else if (entry.startsWith('expo@57.')) {
      ensureExpoUpdatesDependency(path.join(pnpm, entry, 'node_modules', 'expo', 'android', 'build.gradle'))
    }
  }
}

patchFile(path.join(root, 'node_modules', '@react-native', 'gradle-plugin', 'settings.gradle.kts'))
ensureExpoUpdatesDependency(path.join(root, 'node_modules', 'expo', 'android', 'build.gradle'))
console.log(`[patch-rn-gradle-toolchain] patched ${patched} file(s)`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
