/**
 * 判断文件头是否为 SQLite 数据库(`SQLite format 3`)。
 * 读取失败、文件不存在或不足 15 字节均按 false 处理。
 * 各聊天记录迁移/携带脚本共用,禁止再各写一份文件头读取。
 */
import fs from 'node:fs'

export function isSqliteFile(file) {
  try {
    const fd = fs.openSync(file, 'r')
    const buf = Buffer.alloc(16)
    fs.readSync(fd, buf, 0, 16, 0)
    fs.closeSync(fd)
    return buf.subarray(0, 15).toString('latin1') === 'SQLite format 3'
  } catch {
    return false
  }
}