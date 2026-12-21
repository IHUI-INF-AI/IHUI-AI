/** 给独立 Redis 连接挂进程级优雅关闭钩子(SIGTERM/SIGINT 各一次,失败吞掉不影响退出)。 */
export interface QuitCapable {
  quit(): Promise<unknown> | void
}

/** 安全退出 Redis 连接:同步异常照常抛出,异步失败静默吞掉(进程退出阶段不阻塞)。 */
export function quitRedisClient(client: QuitCapable): void {
  const ret = client.quit()
  if (ret && typeof ret.catch === 'function') ret.catch(() => {})
}

export function registerRedisShutdown(getClient: () => QuitCapable | null | undefined): void {
  const quit = (): void => {
    const client = getClient()
    if (!client) return
    quitRedisClient(client)
  }
  process.once('SIGTERM', quit)
  process.once('SIGINT', quit)
}
