#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端单版本铁律判据库（Launcher / 更新链 / NSIS 安装器 / e2e 测试共用）。
 *
 * 立因：2026-12-30 生产目录曾同时出现 versions/1.45.4 与 versions/1.45.5 两代版本。
 * 病根是旧设计刻意保留 previous 回退代际、更新器提前把待装版本解压进 versions/、
 * 安装器覆盖安装继续保留 previous。修完单点后必须把不变量固化成静态门禁，防止回潮：
 *   - Launcher 状态机健康确认后清空 previous，清理时只允许 current/previous 留在 versions/；
 *   - 更新链只能把下载包暂存 updates/staged/<ver>，交接时才 promote 进 versions/；
 *   - 应用启动必须接线恢复暂存 pending 与单版本兜底 GC；
 *   - NSIS 安装器覆盖/同版本重装固定写 previous=null/pending=null 并删除 versions/ 其他目录；
 *   - 安装器 e2e 必须断言重装后只剩当前版本。
 */
export const DESKTOP_SINGLE_VERSION_FILES = [
  ['launcherState', 'apps/desktop/launcher/src/state.rs'],
  ['launcherMain', 'apps/desktop/launcher/src/main.rs'],
  ['updateV2', 'apps/desktop/src-tauri/src/update_v2.rs'],
  ['libRs', 'apps/desktop/src-tauri/src/lib.rs'],
  ['installerNsi', 'apps/desktop/src-tauri/windows/installer.nsi'],
  ['installerE2e', 'scripts/check-desktop-installer-e2e.mjs'],
]

export const DESKTOP_SINGLE_VERSION_RELS = DESKTOP_SINGLE_VERSION_FILES.map(([, rel]) => rel)
export const DESKTOP_SINGLE_VERSION_REL_SET = new Set(DESKTOP_SINGLE_VERSION_RELS)

function stripRustComments(src) {
  return String(src || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function stripNsisComments(src) {
  return String(src || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/;.*$/, ''))
    .join('\n')
}

/** 提取 Rust 函数完整文本（仅用于无嵌套大括号字符串的短函数判据）。 */
function rustFunctionBody(src, name) {
  const re = new RegExp(`\\bfn\\s+${name}\\b[^{]*\\{`)
  const m = re.exec(src)
  if (!m) return null
  let depth = 0
  for (let i = m.index + m[0].length - 1; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') {
      depth--
      if (depth === 0) return src.slice(m.index, i + 1)
    }
  }
  return null
}

/**
 * @param {Record<string, string|null|undefined>} files 按 DESKTOP_SINGLE_VERSION_FILES 的 key 传源码文本
 * @returns {{rule:string,file:string,message:string}[]} 违规项；空数组 = 通过
 */
export function validateDesktopSingleVersion(files) {
  const issues = []
  const add = (rule, file, message) => issues.push({ rule, file, message })
  const get = (key) => {
    const rel = DESKTOP_SINGLE_VERSION_FILES.find(([k]) => k === key)?.[1] || key
    const raw = files?.[key]
    if (typeof raw !== 'string' || raw.trim() === '') {
      add('DSV0', rel, '源码缺失或为空，单版本判据无法判定')
      return null
    }
    return raw
  }

  const stateRaw = get('launcherState')
  if (stateRaw != null) {
    const state = stripRustComments(stateRaw)
    if (!/pub\s+fn\s+staged_version_dir\b/.test(state)) {
      add('DSV1', 'apps/desktop/launcher/src/state.rs', '缺少 staged_version_dir：暂存目录必须固定在 updates/staged/<ver>')
    }
    if (!/pub\s+fn\s+promote_staged_payload\b/.test(state)) {
      add('DSV1', 'apps/desktop/launcher/src/state.rs', '缺少 promote_staged_payload：交接时必须原子搬运暂存载荷')
    }
    const healthy = rustFunctionBody(state, 'mark_healthy')
    if (!healthy || !/self\.previous\s*=\s*None/.test(healthy)) {
      add('DSV1', 'apps/desktop/launcher/src/state.rs', 'mark_healthy 必须清空 previous，健康确认后不得保留回退代际')
    }
    const cleanup = rustFunctionBody(state, 'cleanup_versions')
    if (!cleanup) {
      add('DSV1', 'apps/desktop/launcher/src/state.rs', '找不到 cleanup_versions 函数')
    } else {
      if (/\.bad\b/.test(cleanup)) {
        add('DSV1', 'apps/desktop/launcher/src/state.rs', 'cleanup_versions 不得保留 bad 版本目录')
      }
      if (/state\.pending\b/.test(cleanup)) {
        add('DSV1', 'apps/desktop/launcher/src/state.rs', 'cleanup_versions 不得保留 versions/ 下的 pending 版本目录（pending 只允许在 updates/staged）')
      }
    }
  }

  const mainRaw = get('launcherMain')
  if (mainRaw != null) {
    const main = stripRustComments(mainRaw)
    if (/\bfn\s+kept_versions\b/.test(main)) {
      add('DSV2', 'apps/desktop/launcher/src/main.rs', '残留旧 kept_versions 帮手（含 bad 保留语义），必须移除')
    }
    if (!/\bpromote_pending_from_staging\b/.test(main)) {
      add('DSV2', 'apps/desktop/launcher/src/main.rs', '启动/重启链路缺少把 updates/staged 载荷搬入 versions 的交接入口')
    }
  }

  const updRaw = get('updateV2')
  if (updRaw != null) {
    const upd = stripRustComments(updRaw)
    if (!/pub\s+fn\s+resume_staged_on_startup\b/.test(upd)) {
      add('DSV3', 'apps/desktop/src-tauri/src/update_v2.rs', '缺少 resume_staged_on_startup：旧 Launcher 丢弃 staged pending 后必须能恢复')
    }
    if (!/pub\s+fn\s+spawn_single_version_gc\b/.test(upd)) {
      add('DSV3', 'apps/desktop/src-tauri/src/update_v2.rs', '缺少 spawn_single_version_gc：启动后兜底清理旧版本目录')
    }
    if (!/\bstaged_version_dir\s*\(/.test(upd)) {
      add('DSV3', 'apps/desktop/src-tauri/src/update_v2.rs', '下载暂存必须通过 staged_version_dir 落到 updates/staged/<ver>')
    }
    if (/\bversion_dir\s*\(/.test(upd)) {
      add('DSV3', 'apps/desktop/src-tauri/src/update_v2.rs', '更新链禁止直接用 version_dir 写 versions/（只在交接 promote 时进入版本目录）')
    }
    if (!/\bpromote_staged_payload\s*\(/.test(upd)) {
      add('DSV3', 'apps/desktop/src-tauri/src/update_v2.rs', 'update_v2_restart 交接前必须调用 promote_staged_payload')
    }
    const restartFn = rustFunctionBody(upd, 'update_v2_restart')
    const gcFn = rustFunctionBody(upd, 'spawn_single_version_gc')
    if (
      !/\bSINGLE_VERSION_LOCK\b/.test(upd) ||
      !restartFn ||
      !/\bSINGLE_VERSION_LOCK\b/.test(restartFn) ||
      !gcFn ||
      !/\bSINGLE_VERSION_LOCK\b/.test(gcFn)
    ) {
      add('DSV3', 'apps/desktop/src-tauri/src/update_v2.rs', '重启交接 promote 与单版本 GC 必须共用 SINGLE_VERSION_LOCK 互斥，禁止 GC 删掉正在交棒的 pending 目录')
    }
  }

  const libRaw = get('libRs')
  if (libRaw != null) {
    const lib = stripRustComments(libRaw)
    if (!/update_v2::resume_staged_on_startup\s*\(/.test(lib)) {
      add('DSV4', 'apps/desktop/src-tauri/src/lib.rs', '应用 setup 未接线 resume_staged_on_startup')
    }
    if (!/update_v2::spawn_single_version_gc\s*\(/.test(lib)) {
      add('DSV4', 'apps/desktop/src-tauri/src/lib.rs', '应用 setup 未接线 spawn_single_version_gc')
    }
  }

  const nsiRaw = get('installerNsi')
  if (nsiRaw != null) {
    const nsi = stripNsisComments(nsiRaw)
    if (!/"previous"\s*:\s*null/.test(nsi) || !/"pending"\s*:\s*null/.test(nsi)) {
      add('DSV5', 'apps/desktop/src-tauri/windows/installer.nsi', '安装器必须写入 previous=null 且 pending=null 的单版本 state.json')
    }
    const previousLines = nsi.split(/\r?\n/).filter((line) => /["']previous["']/i.test(line))
    if (previousLines.length !== 1 || !/"previous"\s*:\s*null/.test(previousLines[0])) {
      add('DSV5', 'apps/desktop/src-tauri/windows/installer.nsi', '安装器代码里除 previous=null 外不得再出现读取/续写/保留 previous 的逻辑')
    }
    if (!/FindFirst\s+\$\w+\s+\$\w+\s+"\$INSTDIR\\versions\\\*"/i.test(nsi)) {
      add('DSV5', 'apps/desktop/src-tauri/windows/installer.nsi', '安装器缺少枚举 versions/ 清理旧版本目录的 FindFirst 循环')
    }
    if (!/RMDir\s+\/r\s+"\$INSTDIR\\versions\\\$\w+"/i.test(nsi)) {
      add('DSV5', 'apps/desktop/src-tauri/windows/installer.nsi', '安装器缺少删除 versions/ 其他版本目录的 RMDir /r 语句')
    }
    if (!/\$\w+\s*!=\s*"\."/.test(nsi) || !/\$\w+\s*!=\s*"\.\."/.test(nsi)) {
      add('DSV5', 'apps/desktop/src-tauri/windows/installer.nsi', '安装器遍历 versions/ 必须显式跳过 . 和 ..，否则 FindNext 到下一条会误删整个 versions/ 乃至安装根目录')
    }
    if (!/RMDir\s+\/r\s+"\$INSTDIR\\updates"/i.test(nsi)) {
      add('DSV5', 'apps/desktop/src-tauri/windows/installer.nsi', '安装器缺少清理 updates/ 旧暂存包的语句')
    }
  }

  const e2eRaw = get('installerE2e')
  if (e2eRaw != null) {
    if (!/afterReinstall\.previous\s*!==\s*null/.test(e2eRaw)) {
      add('DSV6', 'scripts/check-desktop-installer-e2e.mjs', '安装器 e2e 必须断言同版本重装后 previous === null')
    }
    if (!/afterReinstall\.pending\s*!==\s*null/.test(e2eRaw)) {
      add('DSV6', 'scripts/check-desktop-installer-e2e.mjs', '安装器 e2e 必须断言同版本重装后 pending === null')
    }
    if (!/versionDirs\.length\s*!==\s*1/.test(e2eRaw)) {
      add('DSV6', 'scripts/check-desktop-installer-e2e.mjs', '安装器 e2e 必须断言 versions/ 只剩当前版本一个目录')
    }
  }

  return issues
}

export const __test__ = {
  stripRustComments,
  stripNsisComments,
  rustFunctionBody,
}
