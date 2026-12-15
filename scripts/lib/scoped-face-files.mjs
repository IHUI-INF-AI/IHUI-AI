import { gitRaw } from './face-reader.mjs'

/**
 * 列出限定路径范围内的 HEAD 树文件或暂存区变更文件。
 *
 * - head:`git ls-tree -r HEAD`,返回路径全集;
 * - staged:`git diff --cached`,默认只取新增/复制/修改/改名(ACMR)。
 * 输出按 NUL 分割,避免中文、空格和换行路径被按行拆坏。
 */
export function listScopedFaceFiles(root, face, pathspecs, {
  diffFilter = 'ACMR',
} = {}) {
  const args = face === 'head'
    ? ['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', ...pathspecs]
    : [
        'diff',
        '--cached',
        '--name-only',
        `--diff-filter=${diffFilter}`,
        '-z',
        '--',
        ...pathspecs,
      ]
  return gitRaw(args, root).split('\0').filter(Boolean)
}
