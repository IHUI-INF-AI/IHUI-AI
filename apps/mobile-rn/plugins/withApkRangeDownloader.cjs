// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * withApkRangeDownloader.cjs — 原生多路 Range APK 下载器(2026-12-23 立)
 *
 * 背景:JS 侧 XHR + ArrayBuffer + FileHandle 每片 1.5MB 都要过桥拷贝和 JS 解块,
 * 真机 8 路 CDN 只跑出 4.9MB/s,而同一台手机 curl 8 路 CDN 能到 33MB/s。
 * 把 Range 拉取、gzip 存储块剥离、定位写盘全部放进原生 OkHttp 线程池,
 * 数据不再经过 JS 桥,才能把手机 Wi-Fi 链路真正吃满。
 *
 * 生成物(全部幂等):
 *   ① android/app/src/main/java/<pkg>/update/ApkRangeDownloaderModule.java
 *   ② android/app/src/main/java/<pkg>/update/ApkRangeDownloaderPackage.java
 *   ③ MainApplication 里注册 ApkRangeDownloaderPackage()
 */
const fs = require('fs')
const path = require('path')
const { withDangerousMod, withMainApplication } = require('@expo/config-plugins')

const TEMPLATE_DIR = path.join(__dirname, 'templates', 'apk-range-downloader')
const SUBDIR = 'update'
const PACKAGE_CLASS = 'ApkRangeDownloaderPackage'

function writeIfChanged(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  let prev = ''
  try {
    prev = fs.readFileSync(file, 'utf8')
  } catch {
    prev = ''
  }
  if (prev !== content) fs.writeFileSync(file, content, 'utf8')
}

function readTemplate(rel, androidPackage) {
  const raw = fs.readFileSync(path.join(TEMPLATE_DIR, rel), 'utf8')
  return androidPackage ? raw.replace(/__PACKAGE__/g, androidPackage) : raw
}

function withApkRangeDownloaderMainApplication(config, pkg) {
  return withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents
    const cls = `${pkg}.${SUBDIR}.${PACKAGE_CLASS}`
    const importLine = `import ${cls};`

    if (!contents.includes(`import ${cls};`)) {
      const lastImport = contents.lastIndexOf('\nimport ')
      if (lastImport >= 0) {
        const lineEnd = contents.indexOf('\n', lastImport + 1)
        const insertAt = lineEnd >= 0 ? lineEnd : contents.length
        contents = contents.slice(0, insertAt) + `\n${importLine}` + contents.slice(insertAt)
      } else {
        contents = `${importLine}\n${contents}`
      }
    }

    if (contents.includes('.packages.apply {')) {
      if (!contents.includes(`${PACKAGE_CLASS}()`)) {
        const marker = '.packages.apply {'
        const idx = contents.indexOf(marker) + marker.length
        contents =
          contents.slice(0, idx) + `\n          add(${PACKAGE_CLASS}())` + contents.slice(idx)
      }
    } else if (/new PackageList\(this\)\.getPackages\(\)/.test(contents)) {
      if (!contents.includes(`new ${PACKAGE_CLASS}()`)) {
        contents = contents.replace(
          /(new PackageList\(this\)\.getPackages\(\);)/,
          `$1\n    packages.add(new ${PACKAGE_CLASS}());`,
        )
      }
    } else {
      console.warn(
        `[withApkRangeDownloader] 无法识别 MainApplication.getPackages 结构,请手动注册 ${PACKAGE_CLASS}`,
      )
    }

    mod.modResults.contents = contents
    return mod
  })
}

module.exports = function withApkRangeDownloader(config) {
  const pkg = config?.android?.package
  if (!pkg) {
    throw new Error('[withApkRangeDownloader] 缺少 android.package,无法生成原生下载模块')
  }

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const root = cfg.modRequest.platformProjectRoot
      const javaDir = path.join(root, 'app/src/main/java', ...pkg.split('.'), SUBDIR)
      writeIfChanged(
        path.join(javaDir, 'ApkRangeDownloaderModule.java'),
        readTemplate('android/ApkRangeDownloaderModule.java', pkg),
      )
      writeIfChanged(
        path.join(javaDir, `${PACKAGE_CLASS}.java`),
        readTemplate(`android/${PACKAGE_CLASS}.java`, pkg),
      )
      return cfg
    },
  ])

  config = withApkRangeDownloaderMainApplication(config, pkg)
  return config
}

module.exports.__test__ = {
  withApkRangeDownloaderMainApplication,
  PACKAGE_CLASS,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
