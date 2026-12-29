import { useAiPanelStore } from '@/stores/ai-panel'

type RouterLike = { push: (href: string) => void }

/** 站内入口统一回到首页并展开 AI 面板（裸 /chat 已在服务端 307 回首页）。 */
export function openChatHome(router: RouterLike): void {
  useAiPanelStore.getState().openPanel()
  router.push('/')
}