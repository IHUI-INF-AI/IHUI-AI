// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 文件路径/URL 取扩展名(全仓唯一实现,2026-12-13 立)。
 *
 * 语义:小写、无点;忽略 ?query/#hash;只取最后一段(POSIX `/` 与 Windows `\` 都认);
 * 无扩展名返回空串。web 的 previewExtOf、产物分型 artifactKindOf、各页面的文本/视频判定
 * 都必须走这里,不得再写第二份 lastIndexOf('.')。需要默认值(如上传图片默认 jpg)的调用侧自行兜底。
 */
export function fileExtOf(src: string): string {
  const tail = (src.split('?')[0] ?? '').split('#')[0] ?? ''
  const seg = tail.split(/[\\/]/).pop() ?? ''
  const dot = seg.lastIndexOf('.')
  return dot > 0 ? seg.slice(dot + 1).toLowerCase() : ''
}
