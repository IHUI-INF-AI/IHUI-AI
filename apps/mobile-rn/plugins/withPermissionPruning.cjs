// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * withPermissionPruning.cjs — 摘除"包内声明但代码零引用"的危险权限(2026-11-03 立)
 *
 * 立因(实测,不是预防):`android.permission.SYSTEM_ALERT_WINDOW`(悬浮窗/显示在其他应用上层)
 * 出现在 prebuild 生成的 app manifest 第 13 行,manifest-merger-release-report 标它是
 * `ADDED from app/src/main/AndroidManifest.xml`,而全仓 `apps/mobile-rn/src`、`packages/app/src`、
 * `packages/shared/src` 对 SYSTEM_ALERT_WINDOW / canDrawOverlays / ACTION_MANAGE_OVERLAY_PERMISSION
 * **零命中**。一个没人用的危险权限在国内商店与工信部通报里都是重点项:要么被要求补用途说明,
 * 要么直接被通报。摘掉比解释便宜。
 *
 * 为什么必须走 plugin 而不是直接改 xml:`android/` 整目录在 .gitignore 内(Expo prebuild 生成物),
 * 直改既不进仓、也会被下一次 prebuild 洗掉 —— 与 withNativeInputChrome.cjs 同一口径。
 * 这里同时做两件事:① 从当前 manifest 里删掉该条;② 追加 `tools:node="remove"`,
 * 让 manifest merger 在依赖库又把同名权限带回来时仍然摘得掉(只删不防 = 下次 autolinking 又长回来)。
 */
const { withAndroidManifest, withFinalizedMod } = require('@expo/config-plugins')
const fs = require('node:fs')
const path = require('node:path')

/** 默认摘除集:全部满足"危险/受通报权限 ∧ 仓内零引用"两条,新增项要附证据再进表。 */
const DEFAULT_PRUNED = Object.freeze([
  'android.permission.SYSTEM_ALERT_WINDOW',
  // 2026-11-18 立(小米隐私体检后补):READ_PHONE_STATE 由某个依赖库带进合并清单,
  // 全仓 `apps/mobile-rn/src`、`packages/app/src`、`packages/shared/src` 对 IMEI/IMSI/
  // getDeviceId/READ_PHONE_STATE **零命中**;它换不来任何功能,却让商店与工信部把本应用
  // 当成"收集设备标识"的重点对象(隐私政策也得跟着写,写了又与实际不符)。
  'android.permission.READ_PHONE_STATE',
  // 2026-11-18:media-library 插件默认把三种媒体读权限一起声明,而全仓只有
  // `saveToLibraryAsync`(存图到相册),从不枚举音频/视频 ⇒ 两条读权限属超范围声明。
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_MEDIA_VIDEO',
  // 2026-11-25(vivo 0.0.29 权限审核实测):READ/WRITE_EXTERNAL_STORAGE 被 vivo 判
  // "申请场景不合理"—— 选图已走系统 Photo Picker,无需全量读存储;保存图片走 MediaStore,
  // Android 10+ 无需 WRITE。两条留着只会让 0.0.30 继续被同一理由驳回,故一并摘除。
  // READ_MEDIA_IMAGES / READ_MEDIA_VISUAL_USER_SELECTED 同属 media-library 默认声明,
  // 本应用只用 picker 选单张图,不做相册枚举 ⇒ 同样超范围。
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
  // 2026-12-29(小米隐私合规根治):ShortcutBadger 依赖自带 16 条各厂商桌面角标读写权限,
  // 本应用全仓零调用(桌面角标功能未启用),却被合并清单带进来,商店扫描按"声明未使用权限"处理。
  'com.sec.android.provider.badge.permission.READ',
  'com.sec.android.provider.badge.permission.WRITE',
  'com.htc.launcher.permission.READ_SETTINGS',
  'com.htc.launcher.permission.UPDATE_SHORTCUT',
  'com.sonyericsson.home.permission.BROADCAST_BADGE',
  'com.sonymobile.home.permission.PROVIDER_BADGE',
  'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
  'com.anddoes.launcher.permission.UPDATE_COUNT',
  'com.majeur.launcher.permission.UPDATE_BADGE',
  'com.huawei.android.launcher.permission.CHANGE_BADGE',
  'com.huawei.android.launcher.permission.READ_SETTINGS',
  'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'android.permission.READ_APP_BADGE',
  'com.oppo.launcher.permission.READ_SETTINGS',
  'com.oppo.launcher.permission.WRITE_SETTINGS',
  'me.everything.badger.permission.BADGE_COUNT_READ',
  'me.everything.badger.permission.BADGE_COUNT_WRITE',
  // Google Play Install Referrer 库由推送/统计依赖传递带入;国内商店包不用 Play 归因,全仓零调用。
  'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
])

const NAME = 'android:name'
const TOOLS_NODE = 'tools:node'
const LEGACY_STORAGE_ATTR = 'android:requestLegacyExternalStorage'

/**
 * Android 10 的 requestLegacyExternalStorage 在 targetSdk 36 上已不生效,
 * 却仍会出现在合并清单的 application 属性里,商店/隐私扫描器会把它当成
 * "仍想走旧存储模型"的证据。它换不来任何功能,摘掉比解释便宜。
 */
function pruneLegacyStorage(manifest) {
  const app = (manifest.application ?? [])[0]
  if (!app?.$ || !(LEGACY_STORAGE_ATTR in app.$)) return false
  delete app.$[LEGACY_STORAGE_ATTR]
  return true
}

/**
 * 模板会在 config plugin 阶段之后才写入 application 属性,单靠 withAndroidManifest
 * 摘不到(2026-11-26 实测:插件回执没报 legacy,生成后的 xml 仍带该属性)。
 * 因此再挂危险修改器,在所有 manifest mod 落盘后按最终文件摘一次。
 */
function pruneLegacyStorageFile(manifestPath) {
  const raw = fs.readFileSync(manifestPath, 'utf8')
  const next = raw.replace(/\s+android:requestLegacyExternalStorage="[^"]*"/, '')
  if (next === raw) return false
  fs.writeFileSync(manifestPath, next)
  return true
}

function prune(manifest, pruned) {
  // @expo/config-plugins 的 manifest 条目形状是 `{ $: { 'android:name': … } }`,属性住在 `$` 下。
  // 第一版写成 e?.[NAME] ⇒ 永远取到 undefined ⇒ filter 一条也删不掉,而 alreadyMarked 恒空,
  // 于是每次 prebuild 都往 manifest 里多塞一条 remove 指令。测试 S6 抓到了这两件事。
  const attr = (e, key) => e?.$?.[key] ?? e?.[key]
  const list = manifest['uses-permission'] ?? []
  // remove 指令条目本身也带着同一个权限名,必须先豁免 —— 否则每次 prebuild 都"删掉它再补一条",
  // removed 恒等于 1,回执就把"本来就摘好了"读成"这次又摘了一条"(2026-11-03 测试 S6 抓到)。
  const kept = list.filter((e) => attr(e, TOOLS_NODE) === 'remove' || !pruned.includes(attr(e, NAME)))
  const removed = list.length - kept.length
  // 只补"当前不在 manifest 里"的 remove 指令,避免同一条重复追加(重复条目会让 merger 报告变噪音)
  const alreadyMarked = new Set(kept.filter((e) => attr(e, TOOLS_NODE) === 'remove').map((e) => attr(e, NAME)))
  for (const p of pruned) {
    if (!alreadyMarked.has(p)) kept.push({ $: { [NAME]: p, [TOOLS_NODE]: 'remove' } })
  }
  manifest['uses-permission'] = kept
  return { removed, kept: kept.map((e) => `${attr(e, NAME)}${attr(e, TOOLS_NODE) ? `[${attr(e, TOOLS_NODE)}]` : ''}`) }
}

module.exports = function withPermissionPruning(config, props = {}) {
  const pruned = Array.isArray(props.prune) && props.prune.length ? props.prune : [...DEFAULT_PRUNED]
  const withManifestPruned = withAndroidManifest(config, (cfg) => {
    if (!cfg.modResults?.manifest) return cfg
    const { removed } = prune(cfg.modResults.manifest, pruned)
    const legacyRemoved = pruneLegacyStorage(cfg.modResults.manifest)
    if (removed > 0 || legacyRemoved) {
      // prebuild 期的可见回执:这格被摘过就必须说出来,否则下一次审计只看到"manifest 里没有",
      // 分不清"本来就没有"与"被摘掉了"—— 后者是需要在商店材料里同步的。
      console.info(
        `[withPermissionPruning] 从 manifest 摘除 ${removed} 条未使用危险权限${legacyRemoved ? ' + requestLegacyExternalStorage' : ''}:${pruned.join(', ')}`,
      )
    }
    return cfg
  })
  return withFinalizedMod(withManifestPruned, [
    'android',
    async (cfg) => {
      const manifestPath = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'AndroidManifest.xml')
      if (fs.existsSync(manifestPath) && pruneLegacyStorageFile(manifestPath)) {
        console.info('[withPermissionPruning] 从最终 manifest 摘除 requestLegacyExternalStorage')
      }
      return cfg
    },
  ])
}

module.exports.__test__ = { DEFAULT_PRUNED, prune, pruneLegacyStorage, pruneLegacyStorageFile, LEGACY_STORAGE_ATTR }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
