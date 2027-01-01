import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { pushService } from '@kit.PushKit';
import { BusinessError, deviceInfo } from '@kit.BasicServicesKit';
import { getSharedPushBridge, PushBridge } from '../push/PushBridge';

const DOMAIN = 0x0000;
const TAG = 'IHUIPushListener';

/**
 * Push Kit 的 tokenUpdate 系统监听入口。
 *
 * 官方要求 tokenUpdate 回调注册在声明了 action.ohos.push.listener 的独立
 * UIAbility 中（有且仅有一个 ability 声明，且该 skill 不能带 uris）。
 * 这里不加载页面：收到新 token 后更新 AppStorage，并通过共享 PushBridge
 * 立即登记到服务端；应用在前台时 Index 共用同一个桥，不会并发重复登记。
 */
export default class PushMessageAbility extends UIAbility {
  private pushBridge: PushBridge | null = null;

  onCreate(_want: Want, _launchParam: AbilityConstant.LaunchParam): void {
    if (deviceInfo.sdkApiVersion < 23) return;
    this.pushBridge = getSharedPushBridge();
    this.pushBridge.initialize(this.context);
    try {
      pushService.on('tokenUpdate', this, this.tokenUpdateCallback);
      hilog.info(DOMAIN, TAG, 'tokenUpdate listener registered');
    } catch (err) {
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'tokenUpdate listener register failed: %{public}d %{public}s',
        error.code, error.message);
    }
  }

  onDestroy(): void {
    if (deviceInfo.sdkApiVersion < 23) return;
    try {
      pushService.off('tokenUpdate', this.tokenUpdateCallback);
    } catch (err) {
      const error = err as BusinessError;
      hilog.warn(DOMAIN, TAG, 'tokenUpdate listener unregister failed: %{public}d %{public}s',
        error.code, error.message);
    }
  }

  private tokenUpdateCallback: (token: string) => void = (token: string) => {
    if (!token) return;
    AppStorage.setOrCreate('ihui_push_token', token);
    hilog.info(DOMAIN, TAG, 'push token updated length=%{public}d', token.length);
    if (this.pushBridge) {
      this.pushBridge.sync().catch(() => {});
    }
  };
}
