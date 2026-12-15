import { readFileSync } from 'node:fs'

/**
 * 按文件头魔数判它是不是原生可执行文件(ELF / Mach-O 64/32 / PE)。
 *
 * 立因(2026-12-15,§0.6):apps/cli/scripts/build-npm.mjs 与 build-sea.mjs
 * 各写一份 isNativeBinary,逐字同体。
 */
export function isNativeBinary(p) {
  const head = readFileSync(p).subarray(0, 4)
  const elf = head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46
  const machO64 = head[0] === 0xcf && head[1] === 0xfa && head[2] === 0xed && head[3] === 0xfe
  const machO32 = head[0] === 0xce && head[1] === 0xfa && head[2] === 0xed && head[3] === 0xfe
  const pe = head[0] === 0x4d && head[1] === 0x5a
  return elf || machO64 || machO32 || pe
}