let fileIdCounter = 0

/** 生成前端本地文件 ID(时间戳 + 模块内自增序号,避免同毫秒多文件碰撞)。 */
export function nextFileId(): string {
  return `file-${Date.now()}-${++fileIdCounter}`
}
