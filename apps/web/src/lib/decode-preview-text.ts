// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 文本预览字节解码唯一入口。
 *
 * 浏览器 `Response.text()` 只按 UTF-8 解码：Windows 导出的 `.reg`/记事本“Unicode”文本
 * (UTF-16LE BOM) 会变成乱码，老版中文 ANSI 文本 (GBK/GB18030) 也会满屏。
 * 这里按 BOM 优先识别 UTF-8 / UTF-16LE / UTF-16BE，无 BOM 时先严格 UTF-8，
 * 不合法再回退 GB18030，最后才宽容 UTF-8（保证任何输入都有可读结果）。
 */
export function decodePreviewText(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3))
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // 非 UTF-8 字节：中文旧文本多为 GBK/GB18030，按最常用编码尝试。
  }
  try {
    return new TextDecoder('gb18030', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}