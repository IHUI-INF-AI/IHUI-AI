/** 两位数补零（脚本层单源，与共享层 pad2 等价）。 */
export function pad2(n) {
  return String(n).padStart(2, '0')
}
