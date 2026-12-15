/**
 * 博客 Markdown 文件名/slug/编号匹配 —— 多平台发布脚本共用。
 * dev.to 与 Hashnode 发布器不得各维护一份文件名规则。
 */

/** 去掉前导编号(`001-`)与 `.md` 后缀,得到 slug。 */
export function fileToSlug(filename) {
  return filename.replace(/^\d+-/, '').replace(/\.md$/, '')
}

/**
 * 按完整文件名、slug、去 `.md` 的过滤值或数字编号前缀匹配候选文件。
 * @param {string[]} files Markdown 文件名列表
 * @param {string} filter 用户输入的文件名/slug/编号
 */
export function matchFile(files, filter) {
  return files.filter((f) => {
    if (f === filter) return true
    const slug = fileToSlug(f)
    if (slug === filter) return true
    if (slug === filter.replace(/\.md$/, '')) return true
    const numPrefix = /^(\d+)-/.exec(f)
    if (numPrefix && numPrefix[1] === filter) return true
    return false
  })
}