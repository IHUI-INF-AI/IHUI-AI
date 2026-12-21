/** 给独立 Redis 连接挂进程级优雅关闭钩子(SIGTERM/SIGINT 各一次,失败吞掉不影响退出)。 */
export interface QuitCapable {
  quit(): Promise<unknown> | void
}

export function registerRedisShutdown(getClient: () => QuitCapable | null | undefined): void {
  const quit = (): void => {
    const client = getClient()
    if (!client) return
    const ret = client.quit()
    if (ret && typeof ret.catch === 'function') ret.catch(() => {})
  }
  process.once('SIGTERM', quit)
  process.once('SIGINT', quit)
}
