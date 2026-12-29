/**
 * 评论 watch 状态持久化（2026-12-23 第 377 批，对标 internal/artifact/comments_watch.go）。
 *
 * <artifact>/comment_watch.json 保存 {watching,replies,agent?,at}，跨进程/重启保留；
 * artifact_comments 的 watch/unwatch/resume_replies 都读写该文件。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { acquireFileLock, FileLockError } from './relay-magpie-file-lock.js'
import { ArtifactError, artifactsDir, artifactFolder } from './relay-magpie-artifacts.js'

export const COMMENT_WATCH_FILE = 'comment_watch.json'

export interface CommentWatchState {
  watching: boolean
  replies: boolean
  agent?: string
  at: string
}

function watchPath(id: string, env: NodeJS.ProcessEnv): string {
  return join(artifactFolder(id, env), COMMENT_WATCH_FILE)
}

async function withWatchLock<T>(env: NodeJS.ProcessEnv, fn: () => Promise<T>): Promise<T> {
  const dir = artifactsDir(env)
  await fs.mkdir(dir, { recursive: true })
  let lock: Awaited<ReturnType<typeof acquireFileLock>>
  try {
    lock = await acquireFileLock(join(dir, '.comment-watch-lock'), {
      timeoutMs: 15_000,
      staleMs: 30_000,
    })
  } catch (e) {
    if (e instanceof FileLockError) throw new ArtifactError('busy', e.message)
    throw e
  }
  try {
    return await fn()
  } finally {
    await lock.release()
  }
}

export async function getCommentWatch(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<CommentWatchState | null> {
  let raw: string
  try {
    raw = await fs.readFile(watchPath(id, env), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new ArtifactError('bad_state', `${COMMENT_WATCH_FILE} does not read as JSON`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ArtifactError('bad_state', `${COMMENT_WATCH_FILE} must hold a JSON object`)
  }
  const m = parsed as Record<string, unknown>
  return {
    watching: m.watching === true,
    replies: m.replies === true,
    ...(typeof m.agent === 'string' && m.agent ? { agent: m.agent } : {}),
    at: typeof m.at === 'string' ? m.at : '',
  }
}

export async function setCommentWatch(
  id: string,
  state: CommentWatchState,
  env: NodeJS.ProcessEnv = process.env,
): Promise<CommentWatchState> {
  return withWatchLock(env, async () => {
    const dir = artifactFolder(id, env)
    await fs.mkdir(dir, { recursive: true })
    const path = join(dir, COMMENT_WATCH_FILE)
    const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8')
    await fs.rename(tmp, path)
    return state
  })
}
