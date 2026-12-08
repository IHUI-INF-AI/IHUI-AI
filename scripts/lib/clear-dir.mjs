// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 目录清理的单源判据：先直接删；Windows 上遇 ENOTEMPTY 时「先改名让开，再尽力删」。
 *
 * 立因（2026-12-08 实机取证）：本机 `rmSync` 直接删 `apps/cli/npm-dist`、
 * `apps/desktop/src-tauri/bundle-cli/dist/messages/cli` 必现 ENOTEMPTY（文件句柄 /
 * 杀软扫描占位），桌面端 beforeBuildCommand 链因此中断，连续多轮出不了安装包。
 * 改名是同卷元操作，必然成功；残留的 `.old-*` 由下一次清理兜底，绝不阻断构建。
 *
 * 单源的理由：这条判据原本在 build-npm.mjs 与 desktop-cli-bundle.mjs 各抄一份，
 * 并行会话基于旧工作区提交时两处被同时抹掉（实测 60252406a），所以收进 lib 只留一份。
 * @param {string} dir 要清空的目录（不存在也算成功）
 * @returns {void}
 */
import fs from 'node:fs'

export function clearDirByRename(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch (err) {
    if (err && err.code === 'ENOTEMPTY') {
      const parked = `${dir}.old-${Date.now()}`
      fs.renameSync(dir, parked)
      try {
        fs.rmSync(parked, { recursive: true, force: true })
      } catch {
        // 删不掉就留着，不阻断构建
      }
      return
    }
    throw err
  }
}

export default clearDirByRename
