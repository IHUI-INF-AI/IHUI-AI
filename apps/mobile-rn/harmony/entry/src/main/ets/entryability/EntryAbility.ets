import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { notificationManager } from '@kit.NotificationKit';
import { pushService } from '@kit.PushKit';
import { BusinessError } from '@kit.BasicServicesKit';

const DOMAIN = 0x0000;
const TAG = 'IHUIEntryAbility';

/**
 * 鸿蒙入口：初始化 Push Kit token，处理通知点击带来的深链。
 *
 * 边界：当前是 ArkTS WebView 壳的第一阶段；token 已按 huawei-harmony 登记，
 * 服务端 v3 下发通道已打通后，下一阶段可直接替换为 RNOH 容器而不动推送链路。
 */
export default class EntryAbility extends UIAbility {
  onCreate(want: Want, _launchParam: AbilityConstant.LaunchParam): void {
    AppStorage.setOrCreate('ihui_push_token', '');
    this.capturePushWant(want);
    this.initPushToken();
  }

  onNewWant(want: Want, _launchParam: AbilityConstant.LaunchParam): void {
    this.capturePushWant(want);
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err: BusinessError) => {
      if (err.code) {
        hilog.error(DOMAIN, TAG, 'loadContent failed: %{public}s', JSON.stringify(err));
        return;
      }
      // 通知授权必须在页面 loadContent 完成后再请求；拒绝码 1600004 不阻断后续使用。
      notificationManager.requestEnableNotification(this.context).catch((e: BusinessError) => {
        hilog.warn(DOMAIN, TAG, 'notification permission not granted: %{public}d %{public}s', e.code, e.message);
      });
    });
  }

  private initPushToken(): void {
    pushService.getToken()
      .then((token: string) => {
        AppStorage.setOrCreate('ihui_push_token', token);
        hilog.info(DOMAIN, TAG, 'push token acquired length=%{public}d', token.length);
      })
      .catch((err: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'getToken failed: %{public}d %{public}s', err.code, err.message);
      });
  }

  /** Push Kit 的 clickAction(actionType=1) 会把 uri/data 放进 Want。 */
  private capturePushWant(want: Want): void {
    const uri = want.uri ?? '';
    if (!uri.startsWith('ihui://push')) return;
    const params = want.parameters as Record<string, string> | undefined;
    const clickUrl = params?.clickUrl ?? '';
    if (clickUrl.startsWith('https://')) {
      AppStorage.setOrCreate('ihui_pending_push_url', clickUrl);
      hilog.info(DOMAIN, TAG, 'pending push url captured');
    }
  }
}
