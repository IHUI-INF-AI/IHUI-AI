// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Expo Config Plugin:release 产物「API 基址是回环」终局闸
 *
 * 为什么必须是 plugin:apps/mobile-rn/android/ 整目录在 .gitignore 内(它是 prebuild 产物),
 * 手写进 app/build.gradle 的校验会在下一次 `expo prebuild` 被整目录重建洗掉。
 * plugins/*.cjs 才是那份原生形态的唯一真相源(同 withExpoImportFix / withGradleMemory 的做法)。
 *
 * 判据(与运行时判据同源):端口从 src/lib/config.ts 的
 * `EXPO_PUBLIC_API_BASE_URL || 'http://localhost:<port>'` 现取;在 release bundle 里搜
 * `localhost:<port>` / `127.0.0.1:<port>` / `10.0.2.2:<port>`,命中即让构建失败。
 * 只搜「主机:端口」不搜裸主机名 —— 裸 localhost 在包里必然出现(config.ts 那条回环判据的
 * 正则源码本身会被内联),按裸主机名判会 100% 误报(2026-12-12 对真实生产包实测:
 * 裸 localhost 命中 5 次全部正当、localhost:8802 命中 0 次)。
 *
 * 挂点:mergeReleaseAssets 之前(APK 与 AAB 的共同上游)。挂到 assembleRelease/bundleRelease
 * 上会排在 packageRelease 之后 —— APK 已产出才报错,CMake/dex/打包全白跑(实测)。
 *
 * 幂等:块内含 MARKER(`verifyReleaseBundleApiBase`),已存在则跳过。
 * 自测:module.exports.applyApiBaseGuard 是纯函数,可直接对文本断言。
 */
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = 'verifyReleaseBundleApiBase'
const ANCHOR =
  '// Apply static values from `gradle.properties` to the `android.packagingOptions`'

// 与 apps/mobile-rn/android/app/build.gradle 内现有块逐字节一致(生成脚本程序化转义,零手工抄写)
const BLOCK = [
  '// ============================================================================',
  '// 2026-12-12 立:release 产物「API 基址是回环」终局闸 —— 判产物,不判输入',
  '//',
  '// 立因(2026-12-12 AVD 实测,非推测):本地 `gradlew assembleRelease` 未在进程环境里注入',
  '// EXPO_PUBLIC_API_BASE_URL 时,metro 回落到 apps/mobile-rn/.env(现值 http://localhost:8802)',
  '// 并把它内联进 bundle;该包装到设备后立刻被 src/lib/config.ts 的运行时判据拒绝启动',
  '// (`[ihui-rn] 拒绝启动:EXPO_PUBLIC_API_BASE_URL 指向本机回环`),整批包报废。',
  '// 门 202(check-mobile-api-base-bake.mjs)只审 CI 工作流 YAML 的 env 可见性 ⇒ 管不到本地这一步。',
  '//',
  '// 判据(端口单一真相,不写死):',
  '//   ① 端口从 src/lib/config.ts 的 `EXPO_PUBLIC_API_BASE_URL || \'http://localhost:<port>\'` 现取;',
  '//   ② 在 release bundle 里搜 `localhost:<port>` / `127.0.0.1:<port>` / `10.0.2.2:<port>`;',
  '//   ③ 命中即让构建失败。',
  '//',
  '// 为什么只搜「主机:端口」而不搜裸主机名(2026-12-12 对一枚真实生产包实测):',
  '//   裸 `localhost` 在包里出现 5 次且全部正当 —— config.ts 那条回环判据的正则源码本身',
  '//   被原样内联(`(?:localhost|127\\.0\\.0\\.1|10\\.0\\.2\\.2)`),另有 Metro 8081、',
  '//   memory 8803 的默认值;而 `localhost:8802` 出现 0 次。按裸主机名判会 100% 误报。',
  '//',
  '// 自测逃生口(仅排查用):-PapiBaseGuardBundle=<path> 指定另一份 bundle 复核判据,',
  '//   判定逻辑完全相同,不改变生产路径。',
  '// ============================================================================',
  'def apiBaseGuardBundlePath = findProperty(\'apiBaseGuardBundle\')',
  '    ? file(findProperty(\'apiBaseGuardBundle\'))',
  '    : file("$buildDir/generated/assets/react/release/index.android.bundle")',
  '',
  'def verifyReleaseBundleApiBase = tasks.register(\'verifyReleaseBundleApiBase\') {',
  '    group = \'verification\'',
  '    description = \'release bundle 不得把回环地址内联成 EXPO_PUBLIC_API_BASE_URL(2026-12-12 立)\'',
  '    dependsOn \'createBundleReleaseJsAndAssets\'',
  '    doLast {',
  '        // projectDir = apps/mobile-rn/android/app ⇒ 上两级才是 apps/mobile-rn',
  '        def cfg = file("$projectDir/../../src/lib/config.ts")',
  '        if (!cfg.exists()) {',
  '            throw new GradleException(\'[api-base-guard] 取不到 src/lib/config.ts ⇒ 无法判定回环端口,拒绝放行。\'',
  '                + \'(本闸纪律:未判定 ≠ 通过)\')',
  '        }',
  '        def m = (cfg.text =~ /EXPO_PUBLIC_API_BASE_URL\\s*\\|\\|\\s*\'http:\\/\\/localhost:(\\d+)\'/)',
  '        if (!m.find()) {',
  '            throw new GradleException(\'[api-base-guard] 未能从 src/lib/config.ts 提取回环端口\'',
  '                + \'(期望形态:EXPO_PUBLIC_API_BASE_URL || \\\'http://localhost:<port>\\\')\'',
  '                + \' ⇒ 判据失效,拒绝放行。改了那行请同步本闸,不要删判据换绿。\')',
  '        }',
  '        def port = m.group(1)',
  '        if (!apiBaseGuardBundlePath.exists()) {',
  '            throw new GradleException("[api-base-guard] 取不到 release bundle(${apiBaseGuardBundlePath})"',
  '                + \' ⇒ 无法判定,拒绝放行。RN 升级若改了产出路径,请同步本闸。\')',
  '        }',
  '        // ISO-8859-1 每字节一字符:无损映射二进制(bundle 可能是 Hermes 字节码),可安全 contains',
  '        def raw = new String(apiBaseGuardBundlePath.bytes, \'ISO-8859-1\')',
  '        def hits = ["localhost:${port}", "127.0.0.1:${port}", "10.0.2.2:${port}"].findAll { raw.contains(it) }',
  '        if (!hits.isEmpty()) {',
  '            def fixCmd = \'① 命令行注入真实域名: $env:EXPO_PUBLIC_API_BASE_URL=\\\'https://fast.aizhs.top:8443\\\'; .\\\\gradlew.bat :app:assembleRelease\'',
  '            throw new GradleException("[api-base-guard] 拒绝产出:release bundle 内出现回环 API 基址 "',
  '                + hits.join(\'、\') + "(端口 ${port})。\\n"',
  '                + \'  后果:该包装到任何设备都会被 src/lib/config.ts 的运行时判据拒绝启动 —— 不是"可能连不上",是 100% 起不来。\\n\'',
  '                + \'  成因:打包时 EXPO_PUBLIC_API_BASE_URL 未注入,metro 回落到 apps/mobile-rn/.env。\\n\'',
  '                + \'  修法(二选一,不许为放行删判据):\\n\'',
  '                + \'    \' + fixCmd + \'\\n\'',
  '                + \'       (进程环境变量优先于 .env;只有新起的 Gradle daemon 才继承,日志出现 Starting a Gradle Daemon 才说明生效)\\n\'',
  '                + \'    ② 确需连本地 API 做调试:用 assembleDebug,不要用 assembleRelease。\\n\'',
  '                + \'  判据出处:端口取自 src/lib/config.ts 的回退值,单一真相。\')',
  '        }',
  '        def mb = (apiBaseGuardBundlePath.length() / 1024 / 1024).round(2)',
  '        println "[api-base-guard] OK:release bundle 无回环 API 基址(端口 ${port});bundle ${mb}MB"',
  '    }',
  '}',
  '',
  '// 挂点选 mergeReleaseAssets(单一出口):APK 的 mergeReleaseAssets→packageRelease 与',
  '// AAB 的 mergeReleaseAssets→packageReleaseBundle 都经它。挂在 assembleRelease/bundleRelease',
  '// 上会排在 packageRelease 之后 —— 实测 dry-run:APK 已产出才校验,最耗时的 CMake/dex/打包全白跑。',
  'tasks.matching { it.name == \'mergeReleaseAssets\' }.configureEach {',
  '    dependsOn verifyReleaseBundleApiBase',
  '}',
  '',
  '',
  '// ============================================================================',
  '// fixExpoImport: @react-native/gradle-plugin autolinking 从 expo build.gradle 的 namespace',
  '// "expo.core" 推导 import 路径,但 expo 源代码实际包名是 "expo.modules"。',
  '// 在 compileJavaWithJavac 之前修正生成的 PackageList.java import 路径。',
  '// 不能改 expo namespace:expo-modules-core 的 namespace 也是 "expo.modules",',
  '// 改了会导致 BuildConfig 重复定义(dex merge 冲突)。',
  '// ============================================================================',
  'project.afterEvaluate {',
  '    tasks.matching { it.name ==~ /compile\\w*JavaWithJavac/ }.configureEach {',
  '        doFirst {',
  '            def f = file("$buildDir/generated/autolinking/src/main/java/com/facebook/react/PackageList.java")',
  '            if (f.exists() && f.text.contains(\'expo.core.ExpoModulesPackage\')) {',
  '                f.text = f.text.replace(\'expo.core.ExpoModulesPackage\', \'expo.modules.ExpoModulesPackage\')',
  '                println \'[fixExpoImport] fixed expo import: expo.core -> expo.modules\'',
  '            }',
  '        }',
  '    }',
  '}',
].join('\n')

/** 纯函数:把闸注入 build.gradle 文本;已含 MARKER 则原样返回(幂等)。 */
function applyApiBaseGuard(contents) {
  if (contents.includes(MARKER)) return contents
  if (!contents.includes(ANCHOR)) return contents // 上游模板换锚点 ⇒ 不动,交门/人工发现
  return contents.replace(ANCHOR, BLOCK + '\n\n' + ANCHOR)
}

function withReleaseApiBaseGuard(config) {
  return withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = applyApiBaseGuard(mod.modResults.contents)
    return mod
  })
}

module.exports = withReleaseApiBaseGuard
module.exports.applyApiBaseGuard = applyApiBaseGuard
module.exports.MARKER = MARKER
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
