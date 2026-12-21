/** 按位宽左侧补零（脚本层单源）。 */
export function padNumber(value, width = 2) {
  return String(value).padStart(width, '0')
}

/** 两位数补零（脚本层单源，与共享层 pad2 等价）。 */
export function pad2(n) {
  return padNumber(n, 2)
}
