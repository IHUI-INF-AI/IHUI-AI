import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { notificationManager } from '@kit.NotificationKit';
import { pushService } from '@kit.PushKit';
import { BusinessError, deviceInfo } from '@kit.BasicServicesKit';

const DOMAIN = 0x0000;
const TAG = 'IHUIEntryAbility';

/**
 * 鸿蒙入口：初始化 Push Kit token，处理通知点击带来的深链。
 *
 * 边界：当前是 ArkTS WebView 壳的第一阶段；token 已按 huawei-harmony 登记，
 * 服务端 v3 下发通道已打通后，下一阶段可直接替换为 RNOH 容器而不动推送链路。
 */
export default class EntryAbility extends UIAbility {
  private tokenRetryTimer: number = -1;
  private tokenRetryCount: number = 0;

  onCreate(want: Want, _launchParam: AbilityConstant.LaunchParam): void {
    AppStorage.setOrCreate('ihui_push_token', '');
    this.capturePushWant(want);
    this.initPushToken();
    this.registerTokenUpdateListener();
  }

  onDestroy(): void {
    if (this.tokenRetryTimer >= 0) {
      clearTimeout(this.tokenRetryTimer);
      this.tokenRetryTimer = -1;
    }
    this.unregisterTokenUpdateListener();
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
        this.tokenRetryCount = 0;
        AppStorage.setOrCreate('ihui_push_token', token);
        hilog.info(DOMAIN, TAG, 'push token acquired length=%{public}d', token.length);
      })
      .catch((err: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'getToken failed: %{public}d %{public}s', err.code, err.message);
        this.scheduleTokenRetry();
      });
  }

  /** 启动时网络或 Push 服务未就绪导致 getToken 失败时，退避重试，避免整场会话都没有 token。 */
  private scheduleTokenRetry(): void {
    if (this.tokenRetryTimer >= 0 || this.tokenRetryCount >= 5) return;
    this.tokenRetryCount += 1;
    const delayMs = 3_000 * this.tokenRetryCount;
    hilog.info(DOMAIN, TAG, 'push token retry scheduled attempt=%{public}d delayMs=%{public}d',
      this.tokenRetryCount, delayMs);
    this.tokenRetryTimer = setTimeout(() => {
      this.tokenRetryTimer = -1;
      this.initPushToken();
    }, delayMs);
  }

  private tokenUpdateCallback: (token: string) => void = (token: string) => {
    if (!token) return;
    AppStorage.setOrCreate('ihui_push_token', token);
    hilog.info(DOMAIN, TAG, 'push token updated length=%{public}d', token.length);
  };

  /**
   * Push Kit 在设备跨国家/地区等场景会主动更新 token（SDK 的 tokenUpdate 事件，
   * 编译器标注手机/平板需 API 23 起可用）。旧系统没有该事件时继续依赖下次启动
   * getToken()，不影响现有登记流程。
   */
  private registerTokenUpdateListener(): void {
    if (deviceInfo.sdkApiVersion < 23) return;
    try {
      pushService.on('tokenUpdate', this, this.tokenUpdateCallback);
      hilog.info(DOMAIN, TAG, 'tokenUpdate listener registered');
    } catch (err) {
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'tokenUpdate listener register failed: %{public}d %{public}s', error.code, error.message);
    }
  }

  private unregisterTokenUpdateListener(): void {
    if (deviceInfo.sdkApiVersion < 23) return;
    try {
      pushService.off('tokenUpdate', this.tokenUpdateCallback);
    } catch (err) {
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'tokenUpdate listener unregister failed: %{public}d %{public}s', error.code, error.message);
    }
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
