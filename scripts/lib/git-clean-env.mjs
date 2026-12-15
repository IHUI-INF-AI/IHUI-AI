/**
 * 构造不受当前 Git 索引/对象目录环境变量干扰的子进程环境。
 * worktree 运行时与状态检查两门共用同一组清理键,避免漏删 GIT_QUARANTINE_PATH。
 */
const GIT_OVERRIDE_KEYS = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_QUARANTINE_PATH',
]

export function sanitizedGitEnv(baseEnv = process.env) {
  const env = { ...baseEnv }
  for (const key of GIT_OVERRIDE_KEYS) delete env[key]
  return env
}