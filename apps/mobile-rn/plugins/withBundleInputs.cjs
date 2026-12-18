// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// android/ 整目录是 prebuild 产物且不在仓内,直改 app/build.gradle 会丢。
//
// 立因(2026-12-10 真机实测,不是预防):
// com.facebook.react 的 createBundle*JsAndAssets 只把 apps/mobile-rn 自身文件
// 与 entry 登记为任务输入;packages/ 下的共享包(app / ui-native / design-tokens / shared)
// 走 node_modules junction 被 Metro 解析,但不进 Gradle 输入集 ⇒ 改共享包后 Gradle 判
// UP-TO-DATE,直接复用上一次的 assets/index.android.bundle。
//
// 表现:「我的」页统计格 / 远程控制电脑卡 / 8 个快捷入口整块不渲染,源码、onLayout 布局探针
// 全查不到问题(布局尺寸 796×71.5 / 796×238.5 都正常),实际包里是旧 bundle。
// 同一坑会让任何"只改共享包"的修复静默丢失 —— 装车≠入库的反面:入了库没装车。
//
// 修法:把四个共享包 src 注册成 bundle 任务的输入目录,任一文件变更即触发重打。
const { withAppBuildGradle } = require('@expo/config-plugins')

const MARKER = '[IHUI bundle-inputs]'

const SNIPPET = `
// ${MARKER} workspace 共享包变更必须触发重打 JS bundle(2026-12-10)
// 细节见 plugins/withBundleInputs.cjs 头注:不改这里,改 packages/* 会命中 UP-TO-DATE 复用旧包。
tasks.configureEach { t ->
    if (t.name.startsWith("createBundle") && t.name.endsWith("JsAndAssets")) {
        ["packages/app/src", "packages/ui-native/src", "packages/design-tokens/src", "packages/shared/src"].each { rel ->
            def sharedDir = new File(projectRoot, "../../" + rel)
            if (sharedDir.exists()) {
                t.inputs.dir(sharedDir).withPathSensitivity(PathSensitivity.RELATIVE).optional()
            }
        }
    }
}
`

module.exports = function withBundleInputs(config) {
  return withAppBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents
    if (contents.includes(MARKER)) return cfg
    // 挂在 react { } 块之后(autolink 之后是稳定的锚点),不干扰既有配置
    const anchor = '    autolinkLibrariesWithApp()\n}'
    if (!contents.includes(anchor)) {
      throw new Error(
        '[withBundleInputs] app/build.gradle 里找不到 autolinkLibrariesWithApp() 锚点,插件需要同步更新',
      )
    }
    cfg.modResults.contents = contents.replace(anchor, `${anchor}\n${SNIPPET}`)
    return cfg
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
