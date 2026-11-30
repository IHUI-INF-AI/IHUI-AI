// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// HMS 消息服务：把 token 刷新落盘，供 JS 启动时兜底读取；通知展示仍交给系统。
package __PACKAGE__.push

import android.content.Context
import com.huawei.hms.push.HmsMessageService
import com.huawei.hms.push.RemoteMessage

class HuaweiPushService : HmsMessageService() {
  override fun onNewToken(token: String?) {
    if (token.isNullOrEmpty()) return
    getSharedPreferences("ihui-hms-push", Context.MODE_PRIVATE)
      .edit()
      .putString("token", token)
      .apply()
  }

  override fun onMessageReceived(message: RemoteMessage?) {
    // 数据消息由系统/业务侧处理；这里不伪造本地通知，避免与 Expo 通知链重复。
    super.onMessageReceived(message)
  }
}
