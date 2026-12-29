import type { SendAdmissionTracker } from '@ihui/shared/chat'
import type { ChatStore } from '@/stores/chat-pane-context'

/** 把发送准入态落到消息 meta(值等价时 store 侧等价即不写)。 */
export function writeAdmissionMeta(
  chatStore: ChatStore,
  assistantId: string,
  admission: Pick<SendAdmissionTracker, 'metaPatch'>,
): void {
  chatStore.getState().updateMessageMeta(assistantId, admission.metaPatch())
}
