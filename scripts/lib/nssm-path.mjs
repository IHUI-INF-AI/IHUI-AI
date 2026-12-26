// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/lib/nssm-path.mjs — nssm.exe 可执行路径的**唯一真相源**（2026-12-27 定）。
// 全仓所有需要调用 nssm 的 Node 脚本一律从本模块取路径，不得再硬编码 System32 或旧目录副本。
// 解析顺序：环境变量覆盖（IHUI_NSSM_PATH > IHUI_NSSM > IHUI_NSSM_EXE）→ <DevEnv>/tools/nssm/nssm-2.24/win64/nssm.exe。
// 盘符不写死：DevEnv 根由 scripts/lib/legacy-paths.mjs 的 DEVENV_ROOT 现读推导。
import path from 'node:path'
import { DEVENV_ROOT } from './legacy-paths.mjs'

export const NSSM_REL_PATH = path.join('tools', 'nssm', 'nssm-2.24', 'win64', 'nssm.exe')

export function resolveNssmExe(env = process.env) {
  const override = String(env.IHUI_NSSM_PATH || env.IHUI_NSSM || env.IHUI_NSSM_EXE || '').trim()
  if (override) return override
  return path.join(DEVENV_ROOT, NSSM_REL_PATH)
}

export const NSSM_EXE = resolveNssmExe()
