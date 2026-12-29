// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归钉（2026-12-25）：AVI/MKV 浏览器内核无法解码，打开只显示「该文件类型不支持预览」。
// 安装器不得再把这两个扩展名登记为打开方式候选；老版本残留要由安装脚本与运行时启动双向回收。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const HOOKS = join(ROOT, 'apps/desktop/src-tauri/windows/hooks.nsi')
const LIB_RS = join(ROOT, 'apps/desktop/src-tauri/src/lib.rs')

function macroBody(source, name) {
  const start = source.indexOf(`!macro ${name}`)
  assert.notEqual(start, -1, `hooks.nsi 缺少宏 ${name}`)
  const end = source.indexOf('!macroend', start)
  assert.notEqual(end, -1, `hooks.nsi 宏 ${name} 未闭合`)
  return source.slice(start, end)
}

test('安装器不再登记 AVI/MKV 为支持格式，并回收老版本残留', () => {
  const src = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(src, 'NSIS_HOOK_POSTINSTALL')
  assert.doesNotMatch(postInstall, /IHUI_ASSOC_EXT\s+"\.avi"/)
  assert.doesNotMatch(postInstall, /IHUI_ASSOC_EXT\s+"\.mkv"/)
  assert.match(postInstall, /!insertmacro\s+IHUI_ASSOC_UNSUPPORTED_VIDEO_PURGE/)

  const purge = macroBody(src, 'IHUI_ASSOC_UNSUPPORTED_VIDEO_PURGE')
  assert.match(purge, /IHUI_ASSOC_EXT_DEL\s+"\.avi"\s+"IHUI\.Media"/)
  assert.match(purge, /IHUI_ASSOC_EXT_DEL\s+"\.mkv"\s+"IHUI\.Media"/)

  // 卸载清单仍须保留这两条，否则老机器卸载后会把残留留在右键菜单里。
  const uninstall = macroBody(src, 'NSIS_HOOK_POSTUNINSTALL')
  assert.match(uninstall, /IHUI_ASSOC_EXT_DEL\s+"\.avi"\s+"IHUI\.Media"/)
  assert.match(uninstall, /IHUI_ASSOC_EXT_DEL\s+"\.mkv"\s+"IHUI\.Media"/)
})

test('桌面端启动时同时回收 AVI/MKV 关联（应用内更新不重跑安装器）', () => {
  const src = readFileSync(LIB_RS, 'utf8')
  assert.match(src, /UNSUPPORTED_VIDEO_EXTS:\s*\[&str;\s*2\]\s*=\s*\["\.avi",\s*"\.mkv"\]/)
  assert.match(src, /purge_legacy_file_associations\(\);/)
  assert.doesNotMatch(src, /purge_legacy_archive_associations\(\)/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

test('打开方式候选覆盖代码/文本档并注册 RegisteredApplications/Capabilities(2026-12-27)', () => {
  const src = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(src, 'NSIS_HOOK_POSTINSTALL')
  for (const ext of [
    '.js',
    '.css',
    '.ts',
    '.tsx',
    '.jsx',
    '.scss',
    '.yaml',
    '.toml',
    '.py',
    '.go',
    '.sh',
    '.sql',
    '.env',
  ]) {
    const escaped = ext.replace('.', '\\.')
    assert.match(postInstall, new RegExp('IHUI_ASSOC_EXT\\s+"' + escaped + '"'))
  }
  assert.match(postInstall, /IHUI_ASSOC_CAPABILITIES/)
  assert.match(src, /Software\\RegisteredApplications/)
  assert.match(src, /Software\\IHUI\\Capabilities/)

  const lib = readFileSync(LIB_RS, 'utf8')
  assert.match(lib, /ensure_file_associations_registered\(\);/)
  assert.match(lib, /Software\\\\RegisteredApplications/)
})

test('新格式与字体/归档/3D/EML/MSG 及 HEIC/HEIF 已进打开方式候选(2026-12-27 第三轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  for (const ext of [
    '.ico',
    '.ttf',
    '.woff2',
    '.eml',
    '.msg',
    '.heic',
    '.heif',
    '.fbx',
    '.ply',
    '.dae',
    '.3mf',
    '.docm',
    '.xlsm',
    '.pptm',
    '.tar',
    '.tgz',
    '.gz',
    '.zip',
    '.vue',
    '.svelte',
    '.proto',
    '.ps1',
    '.ipynb',
    '.srt',
    '.tex',
    '.text',
  ]) {
    const escaped = ext.replace('.', '\\.')
    assert.match(postInstall, new RegExp('IHUI_ASSOC_EXT\\s+"' + escaped + '"'), ext)
    assert.match(postUninstall, new RegExp('IHUI_ASSOC_EXT_DEL\\s+"' + escaped + '"'), ext)
  }
  assert.match(postInstall, /IHUI_ASSOC_EXT\s+"\.heic"\s+"IHUI\.Media"/)
  assert.match(postInstall, /IHUI_ASSOC_EXT\s+"\.heif"\s+"IHUI\.Media"/)
  assert.match(postInstall, /!insertmacro\s+IHUI_ASSOC_UNSUPPORTED_IMAGE_PURGE/)
  const purge = macroBody(hooks, 'IHUI_ASSOC_UNSUPPORTED_IMAGE_PURGE')
  // 安装前先清旧版残留,再按支持清单重新登记为 IHUI.Media(HEIC/HEIF 已可预览)。
  assert.match(purge, /IHUI_ASSOC_EXT_DEL\s+"\.heic"\s+"IHUI\.Media"/)
  assert.match(purge, /IHUI_ASSOC_EXT_DEL\s+"\.heif"\s+"IHUI\.Media"/)

  const lib = readFileSync(LIB_RS, 'utf8')
  assert.match(lib, /"\.heic"/)
  assert.match(lib, /"\.heif"/)
  assert.match(lib, /"\.ttf"/)
  assert.match(lib, /"\.fbx"/)
  assert.match(lib, /"\.eml"/)
  assert.match(lib, /"\.msg"/)
  assert.match(lib, /"\.zip"/)
})

test('TGA/DDS 纹理与 OPUS/OGA/WEBA 音频进出打开方式候选且三处清单逐项一致(2026-12-27 第四轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')

  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])
  const installMedia = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ].sort()
  const uninstallMedia = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ]
    .filter((ext) => ext !== '.avi' && ext !== '.mkv')
    .sort()
  const rustMediaBlock = lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustMedia = [...new Set(matchAll(rustMediaBlock, /"(\.[\w-]+)"/g))].sort()

  for (const ext of ['.tga', '.dds', '.opus', '.oga', '.weba']) {
    assert.ok(installMedia.includes(ext), `install 缺 ${ext}`)
  }
  assert.equal(installMedia.length, 95)
  assert.deepEqual(installMedia, uninstallMedia, '安装与卸载媒体清单必须同集')
  assert.deepEqual(installMedia, rustMedia, '运行时与安装器媒体清单必须同集')

  assert.match(lib, /"tga" => "image\/x-tga"/)
  assert.match(lib, /"dds" => "image\/vnd-ms\.dds"/)
  assert.match(lib, /"opus" => "audio\/opus"/)
  assert.match(lib, /"oga" => "audio\/ogg"/)
  assert.match(lib, /"weba" => "audio\/webm"/)
})

test('AI/PSB/RAW/SVGZ/CUR/图片别名与 M4B 进出打开方式候选且三处清单逐项一致(2026-12-27 第五轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])

  const installMedia = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ].sort()
  const uninstallMedia = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ]
    .filter((ext) => ext !== '.avi' && ext !== '.mkv')
    .sort()
  const rustMediaBlock = lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustMedia = [...new Set(matchAll(rustMediaBlock, /"(\.[\w-]+)"/g))].sort()
  const rustDocumentBlock =
    lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''

  for (const ext of [
    '.ai',
    '.jfif',
    '.pjpeg',
    '.pjp',
    '.apng',
    '.svgz',
    '.cur',
    '.psb',
    '.m4b',
    '.arw',
    '.cr2',
    '.cr3',
    '.dng',
    '.nef',
    '.nrw',
    '.orf',
    '.pef',
    '.raf',
    '.rw2',
    '.srw',
  ]) {
    const inMedia = installMedia.includes(ext)
    const inDocument = postInstall.includes(`IHUI_ASSOC_EXT "${ext}" "IHUI.Document"`)
    assert.ok(inMedia || inDocument, `安装清单缺 ${ext}`)
    if (inMedia) {
      assert.ok(uninstallMedia.includes(ext), `卸载媒体清单缺 ${ext}`)
      assert.ok(rustMedia.includes(ext), `运行时媒体清单缺 ${ext}`)
    }
  }
  assert.ok(rustDocumentBlock.includes('".ai"'), '运行时文档清单缺 .ai')
  assert.match(postInstall, /IHUI_ASSOC_EXT\s+"\.ai"\s+"IHUI\.Document"/)
  assert.match(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"\.ai"\s+"IHUI\.Document"/)
  assert.deepEqual(installMedia, uninstallMedia, '安装与卸载媒体清单必须同集')
  assert.deepEqual(installMedia, rustMedia, '运行时与安装器媒体清单必须同集')

  assert.match(lib, /"pdf" \| "ai" => "application\/pdf"/)
  assert.match(lib, /"psd" \| "psb" => "image\/vnd\.adobe\.photoshop"/)
  assert.match(lib, /"ico" \| "cur" => "image\/x-icon"/)
  assert.match(lib, /"svg" \| "svgz" => "image\/svg\+xml"/)
  assert.match(lib, /"jpg" \| "jpeg" \| "jfif" \| "pjpeg" \| "pjp" => "image\/jpeg"/)
  assert.match(lib, /"m4a" \| "m4b" \| "aac" => "audio\/mp4"/)
  assert.match(lib, /"3fr".*"x3f" => "image\/x-dcraw"/s)
})

test('HDR/PCX/PNM/QOI/WBMP、RAR/KMZ 与文本/日历/联系人格子进出打开方式候选且三处清单同集(2026-12-27 第六轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])

  const installMedia = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ].sort()
  const uninstallMedia = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ]
    .filter((ext) => ext !== '.avi' && ext !== '.mkv')
    .sort()
  const installDocs = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const uninstallDocs = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const rustMediaBlock = lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustMedia = [...new Set(matchAll(rustMediaBlock, /"(\.[\w-]+)"/g))].sort()
  const rustDocumentBlock =
    lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustDocs = [...new Set(matchAll(rustDocumentBlock, /"(\.[\w-]+)"/g))].sort()

  for (const ext of ['.hdr', '.pcx', '.pbm', '.pgm', '.pnm', '.pam', '.ppm', '.qoi', '.wbmp']) {
    assert.ok(installMedia.includes(ext), `媒体安装清单缺 ${ext}`)
    assert.ok(uninstallMedia.includes(ext), `媒体卸载清单缺 ${ext}`)
    assert.ok(rustMedia.includes(ext), `运行时媒体清单缺 ${ext}`)
  }
  for (const ext of ['.crw', '.dcr', '.kdc', '.mrw', '.mef', '.mos', '.fff', '.gpr', '.pxn']) {
    assert.ok(installMedia.includes(ext), `RAW 媒体安装清单缺 ${ext}`)
    assert.ok(rustMedia.includes(ext), `RAW 运行时媒体清单缺 ${ext}`)
  }
  for (const ext of [
    '.ps',
    '.eps',
    '.ics',
    '.vcf',
    '.m3u',
    '.m3u8',
    '.cue',
    '.kml',
    '.gpx',
    '.geojson',
    '.har',
    '.webmanifest',
    '.mts',
    '.cts',
    '.ejs',
    '.jinja',
    '.jsonnet',
    '.prisma',
    '.pem',
    '.rar',
    '.kmz',
  ]) {
    assert.ok(installDocs.includes(ext), `文档安装清单缺 ${ext}`)
    assert.ok(uninstallDocs.includes(ext), `文档卸载清单缺 ${ext}`)
    assert.ok(rustDocs.includes(ext), `运行时文档清单缺 ${ext}`)
  }
  assert.equal(installMedia.length, 95)
  assert.equal(rustMedia.length, 95)
  assert.equal(installDocs.length, 707)
  assert.equal(rustDocs.length, 707)
  assert.deepEqual(installMedia, uninstallMedia, '安装与卸载媒体清单必须同集')
  assert.deepEqual(installMedia, rustMedia, '运行时与安装器媒体清单必须同集')
  assert.deepEqual(installDocs, uninstallDocs, '安装与卸载文档清单必须同集')
  assert.deepEqual(installDocs, rustDocs, '运行时与安装器文档清单必须同集')

  assert.match(lib, /"hdr" => "image\/vnd\.radiance"/)
  assert.match(lib, /"pcx" => "image\/x-pcx"/)
  assert.match(lib, /"qoi" => "image\/qoi"/)
  assert.match(lib, /"wbmp" => "image\/vnd\.wap\.wbmp"/)
  assert.match(lib, /"kmz" => "application\/vnd\.google-earth\.kmz"/)
  assert.match(lib, /"ics"/)
  assert.match(lib, /"geojson"/)
})

test('FB2/MOBI/AZW、AIFF、ZIP 壳归档、VRM 与新增文本代码格三处清单同集(2026-12-27 第七轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])
  const rustMediaBlock = lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustMedia = [...new Set(matchAll(rustMediaBlock, /"(\.[\w-]+)"/g))].sort()
  const rustDocumentBlock =
    lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustDocs = [...new Set(matchAll(rustDocumentBlock, /"(\.[\w-]+)"/g))].sort()
  const installMedia = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ].sort()
  const installDocs = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const uninstallDocs = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()

  for (const ext of ['.aif', '.aiff', '.aifc']) {
    assert.ok(installMedia.includes(ext), `媒体安装清单缺 ${ext}`)
    assert.ok(rustMedia.includes(ext), `运行时媒体清单缺 ${ext}`)
  }
  for (const ext of [
    '.fb2',
    '.mobi',
    '.azw',
    '.azw3',
    '.vrm',
    '.apk',
    '.jar',
    '.whl',
    '.cbz',
    '.cbr',
    '.usdz',
    '.fbz',
    '.ahk',
    '.puml',
    '.mmd',
    '.typ',
    '.gcode',
    '.adb',
  ]) {
    assert.ok(installDocs.includes(ext), `文档安装清单缺 ${ext}`)
    assert.ok(uninstallDocs.includes(ext), `文档卸载清单缺 ${ext}`)
    assert.ok(rustDocs.includes(ext), `运行时文档清单缺 ${ext}`)
  }
  assert.equal(installMedia.length, 95)
  assert.equal(rustMedia.length, 95)
  assert.equal(installDocs.length, 707)
  assert.equal(rustDocs.length, 707)
  assert.deepEqual(installMedia, rustMedia)
  assert.deepEqual(installDocs, uninstallDocs)
  assert.deepEqual(installDocs, rustDocs)

  assert.match(lib, /"fb2" => "application\/x-fictionbook\+xml"/)
  assert.match(lib, /"mobi" => "application\/x-mobipocket-ebook"/)
  assert.match(lib, /"azw" \| "azw3" => "application\/vnd\.amazon\.ebook"/)
  assert.match(lib, /"aif" \| "aiff" \| "aifc" => "audio\/aiff"/)
  assert.match(lib, /"apk" => "application\/vnd\.android\.package-archive"/)
  assert.match(lib, /"jar" \| "war" \| "ear" => "application\/java-archive"/)
  assert.match(lib, /"glb" \| "vrm" => "model\/gltf-binary"/)
  assert.match(lib, /"cbz" => "application\/vnd\.comicbook\+zip"/)
  assert.match(lib, /"cbr" => "application\/vnd\.comicbook-rar"/)
  assert.match(lib, /"usdz" => "model\/vnd\.usdz\+zip"/)
  assert.match(lib, /"ahk"/)
  assert.match(lib, /"puml"/)
})

test('DIB/SGI/SunRaster/FITS、ZIP 壳文档、MHT 与点文件进出打开方式候选且三处清单同集(2026-12-27 第八轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])
  const rustMediaBlock = lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustMedia = [...new Set(matchAll(rustMediaBlock, /"(\.[\w-]+)"/g))].sort()
  const rustDocumentBlock =
    lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustDocs = [...new Set(matchAll(rustDocumentBlock, /"(\.[\w-]+)"/g))].sort()
  const installMedia = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ].sort()
  const uninstallMedia = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ]
    .filter((ext) => ext !== '.avi' && ext !== '.mkv')
    .sort()
  const installDocs = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const uninstallDocs = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()

  for (const ext of ['.dib', '.sgi', '.rgb', '.ras', '.fits', '.fit', '.fts']) {
    assert.ok(installMedia.includes(ext), `媒体安装清单缺 ${ext}`)
    assert.ok(uninstallMedia.includes(ext), `媒体卸载清单缺 ${ext}`)
    assert.ok(rustMedia.includes(ext), `运行时媒体清单缺 ${ext}`)
  }
  for (const ext of [
    '.xps',
    '.oxps',
    '.pages',
    '.numbers',
    '.key',
    '.ora',
    '.kra',
    '.sketch',
    '.odg',
    '.odf',
    '.sxw',
    '.sxc',
    '.sxi',
    '.hwpx',
    '.mht',
    '.mhtml',
    '.emlx',
    '.vcs',
    '.warc',
    '.bdf',
    '.afm',
    '.pfa',
    '.htaccess',
    '.gitconfig',
    '.bashrc',
    '.vimrc',
  ]) {
    assert.ok(installDocs.includes(ext), `文档安装清单缺 ${ext}`)
    assert.ok(uninstallDocs.includes(ext), `文档卸载清单缺 ${ext}`)
    assert.ok(rustDocs.includes(ext), `运行时文档清单缺 ${ext}`)
  }
  assert.equal(installMedia.length, 95)
  assert.equal(rustMedia.length, 95)
  assert.equal(installDocs.length, 707)
  assert.equal(rustDocs.length, 707)
  assert.deepEqual(installMedia, uninstallMedia)
  assert.deepEqual(installMedia, rustMedia)
  assert.deepEqual(installDocs, uninstallDocs)
  assert.deepEqual(installDocs, rustDocs)

  assert.match(lib, /"dib" => "image\/bmp"/)
  assert.match(lib, /"sgi" \| "rgb" => "image\/x-rgb"/)
  assert.match(lib, /"ras" => "image\/x-cmu-raster"/)
  assert.match(lib, /"fits" \| "fit" \| "fts" => "image\/fits"/)
  assert.match(lib, /"xps" => "application\/vnd\.ms-xpsdocument"/)
  assert.match(lib, /"mht" \| "mhtml" => "multipart\/related"/)
  assert.match(lib, /"htaccess"/)
})

test('AU/CAF 音频与 ISO/CAB/CPIO/AR/DEB/Visio 容器进出打开方式候选且三处清单同集(2026-12-27 第九轮)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])
  const rustMediaBlock = lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustMedia = [...new Set(matchAll(rustMediaBlock, /"(\.[\w-]+)"/g))].sort()
  const rustDocumentBlock =
    lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustDocs = [...new Set(matchAll(rustDocumentBlock, /"(\.[\w-]+)"/g))].sort()
  const installMedia = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ].sort()
  const uninstallMedia = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Media"/g)),
  ]
    .filter((ext) => ext !== '.avi' && ext !== '.mkv')
    .sort()
  const installDocs = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const uninstallDocs = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()

  for (const ext of ['.au', '.snd', '.caf']) {
    assert.ok(installMedia.includes(ext), `媒体安装清单缺 ${ext}`)
    assert.ok(uninstallMedia.includes(ext), `媒体卸载清单缺 ${ext}`)
    assert.ok(rustMedia.includes(ext), `运行时媒体清单缺 ${ext}`)
  }
  for (const ext of [
    '.iso',
    '.cab',
    '.cpio',
    '.ar',
    '.deb',
    '.vsdx',
    '.vssx',
    '.vstx',
    '.vsdm',
    '.vssm',
    '.vstm',
  ]) {
    assert.ok(installDocs.includes(ext), `文档安装清单缺 ${ext}`)
    assert.ok(uninstallDocs.includes(ext), `文档卸载清单缺 ${ext}`)
    assert.ok(rustDocs.includes(ext), `运行时文档清单缺 ${ext}`)
  }
  assert.equal(installMedia.length, 95)
  assert.equal(rustMedia.length, 95)
  assert.equal(installDocs.length, 707)
  assert.equal(rustDocs.length, 707)
  assert.deepEqual(installMedia, uninstallMedia)
  assert.deepEqual(installMedia, rustMedia)
  assert.deepEqual(installDocs, uninstallDocs)
  assert.deepEqual(installDocs, rustDocs)

  assert.match(lib, /"au" \| "snd" => "audio\/basic"/)
  assert.match(lib, /"caf" => "audio\/x-caf"/)
  assert.match(lib, /"iso" => "application\/x-iso9660-image"/)
  assert.match(lib, /"cab" => "application\/vnd\.ms-cab-compressed"/)
  assert.match(lib, /"cpio" => "application\/x-cpio"/)
  assert.match(lib, /"ar" => "application\/x-archive"/)
  assert.match(lib, /"deb" => "application\/vnd\.debian\.binary-package"/)
  assert.match(
    lib,
    /"vsdx" \| "vssx" \| "vstx" \| "vsdm" \| "vssm" \| "vstm" => "application\/vnd\.ms-visio"/,
  )
})

test('第一批格式补齐:.xlsb/.xhtml/.xht/.shtml/.ical/.torrent/.ofd 三处打开方式清单同集', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const postUninstall = macroBody(hooks, 'NSIS_HOOK_POSTUNINSTALL')
  const lib = readFileSync(LIB_RS, 'utf8')
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])
  const rustDocumentBlock =
    lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? ''
  const rustDocs = [...new Set(matchAll(rustDocumentBlock, /"(\.[\w-]+)"/g))].sort()
  const installDocs = [
    ...new Set(matchAll(postInstall, /IHUI_ASSOC_EXT\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const uninstallDocs = [
    ...new Set(matchAll(postUninstall, /IHUI_ASSOC_EXT_DEL\s+"(\.[\w-]+)"\s+"IHUI\.Document"/g)),
  ].sort()
  const added = ['.ical', '.ofd', '.shtml', '.torrent', '.xht', '.xhtml', '.xlsb']
  for (const ext of added) {
    assert.ok(installDocs.includes(ext), `文档安装清单缺 ${ext}`)
    assert.ok(uninstallDocs.includes(ext), `文档卸载清单缺 ${ext}`)
    assert.ok(rustDocs.includes(ext), `运行时文档清单缺 ${ext}`)
  }
  assert.equal(installDocs.length, 707)
  assert.equal(rustDocs.length, 707)
  assert.deepEqual(installDocs, uninstallDocs)
  assert.deepEqual(installDocs, rustDocs)
  assert.match(lib, /"xhtml" \| "xht" \| "shtml" => "application\/xhtml\+xml"/)
  assert.match(lib, /"ical" => "text\/calendar"/)
  assert.match(lib, /"torrent" => "application\/x-bittorrent"/)
  assert.match(lib, /"ofd" => "application\/ofd"/)
  assert.match(lib, /"xlsb" => "application\/vnd\.ms-excel\.sheet\.binary\.macroEnabled\.12"/)
})

test('逐扩展名独立 ProgID 与透视键帽逐格式图标(2026-12-29 李总选定 Z 方案)', () => {
  const hooks = readFileSync(HOOKS, 'utf8')
  const lib = readFileSync(LIB_RS, 'utf8')
  const postInstall = macroBody(hooks, 'NSIS_HOOK_POSTINSTALL')
  const extMacro = macroBody(hooks, 'IHUI_ASSOC_EXT')
  assert.match(extMacro, /IHUI\.File\$\{ext\}/)
  assert.match(extMacro, /\$INSTDIR\\file-icons\\\$\{ext\}\.ico,0/)
  assert.match(extMacro, /Software\\Classes\\\$\{ext\}\\DefaultIcon/)
  assert.match(postInstall, /CopyFiles \/SILENT "\$INSTDIR\\versions\\\$\{VERSION\}\\file-icons\\\*\.\*" "\$INSTDIR\\file-icons"/)
  assert.match(postInstall, /IHUI_ASSOC_EXT\s+"\.js"\s+"IHUI\.Document"/)
  assert.match(lib, /format!\("IHUI\.File\{ext\}"\)/)
  assert.match(lib, /Software\\\\Classes\\\\\{ext\}\\\\DefaultIcon/)
  assert.match(lib, /root\.join\("file-icons"\)/)
  assert.doesNotMatch(lib, /for \(prog, label\) in \[\("IHUI\.Document"/)
  assert.match(lib, /let legacy_progids = \["IHUI\.Document", "IHUI\.Media"\];/)
  assert.match(lib, /delete_value\(legacy\)/)
  assert.match(lib, /file_icons\.join\("\.docx\.ico"\)\.is_file\(\)/)
  const matchAll = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1])
  const exts = [
    ...matchAll(lib.match(/const DOCUMENT_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? '', /"(\.[\w-]+)"/g),
    ...matchAll(lib.match(/const MEDIA_EXTS: &\[&str\] = &\[([\s\S]*?)\];/)?.[1] ?? '', /"(\.[\w-]+)"/g),
  ]
  for (const ext of new Set(exts)) {
    const ico = join(ROOT, 'apps/desktop/src-tauri/resources/file-icons', `${ext}.ico`)
    assert.ok(readFileSync(ico).length > 200, `缺逐格式图标 ${ext}`)
  }
  assert.match(readFileSync(join(ROOT, 'apps/desktop/src-tauri/tauri.conf.json'), 'utf8'), /"resources\/file-icons": "file-icons"/)
})

test('浏览器能力落逐格式 ProgID 且旧 Applications 关联保留逐格式图标(2026-12-29)', () => {
  const browser = readFileSync(join(ROOT, 'apps/desktop/src-tauri/src/default_browser.rs'), 'utf8')
  assert.match(
    browser,
    /for ext in \["\.htm", "\.html"\][\s\S]{0,400}format!\("IHUI\.File\{ext\}"\)/,
  )
  assert.doesNotMatch(
    browser,
    /for ext in \["\.htm", "\.html"\][\s\S]{0,400}set_value\(ext, &PROG_ID\)/,
  )

  const lib = readFileSync(LIB_RS, 'utf8')
  assert.match(lib, /let legacy_app_prog = "Applications\\\\智汇AI\.exe";/)
  assert.match(lib, /let app_default_icon = match legacy_app_exts\.as_slice\(\)/)
  assert.match(lib, /\[ext\] => \{[\s\S]{0,250}file_icons\.join\(format!\("\{ext\}\.ico"\)\)/)
  assert.doesNotMatch(
    lib,
    /writes\.push\(\(format!\("\{app_key\}\\\\DefaultIcon"\), ""\.to_string\(\), icon\.clone\(\)\)\)/,
  )
})
