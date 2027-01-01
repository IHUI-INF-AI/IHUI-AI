import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { PushBridge } from '../push/PushBridge';

const WEB_BASE = 'https://www.aizhs.top';
const DOMAIN = 0x0000;
const TAG = 'IHUIIndex';

/**
 * 鸿蒙适配第一阶段：ArkWeb 加载与五端同一套 Web 业务，原生 Push Kit 负责
 * 系统通知；登录态由 Web 的 httpOnly Cookie 持有，PushBridge 原生读取该会话
 * 并完成设备登记，不再依赖已不存在的 localStorage token。
 *
 * 下一阶段 RNOH：把本页替换成 React Native Harmony 容器后，PushBridge 的
 * `huawei-harmony` 登记协议保持不变。
 */
@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private bridge: PushBridge = new PushBridge();
  private syncTimer: number = -1;
  @State loading: boolean = true;
  @StorageLink('ihui_pending_push_url') @Watch('onPendingPushUrlChanged') pendingPushUrl: string = '';
  @StorageProp('ihui_push_token') @Watch('onPushTokenChanged') pushToken: string = '';

  aboutToAppear(): void {
    this.syncPushRegistration();
    this.syncTimer = setInterval(() => {
      this.syncPushRegistration();
    }, 3000);
  }

  aboutToDisappear(): void {
    if (this.syncTimer >= 0) {
      clearInterval(this.syncTimer);
      this.syncTimer = -1;
    }
  }

  onPendingPushUrlChanged(): void {
    this.consumePendingPushUrl();
  }

  onPushTokenChanged(): void {
    this.syncPushRegistration();
  }

  /** 冷启动点击通知时 onCreate 先写入目标页，首屏加载完成后补跳一次。 */
  private consumePendingPushUrl(): void {
    const url = this.pendingPushUrl;
    if (!url || !url.startsWith('https://')) return;
    AppStorage.setOrCreate('ihui_pending_push_url', '');
    try {
      this.controller.loadUrl(url);
      hilog.info(DOMAIN, TAG, 'push deeplink navigate url=%{public}s', url);
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'push deeplink navigate failed: %{public}s', JSON.stringify(e));
    }
  }

  /** 页面加载完、Push token 就绪或前台定时检查时，把 Web 会话 Cookie 同步给原生桥。 */
  private syncPushRegistration(): void {
    this.bridge.sync().catch(() => {});
  }

  onBackPress(): boolean {
    try {
      if (this.controller.accessBackward()) {
        this.controller.backward();
        return true;
      }
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'webview backward failed: %{public}s', JSON.stringify(e));
    }
    return false;
  }

  build() {
    Stack() {
      Web({ src: WEB_BASE, controller: this.controller })
        .width('100%')
        .height('100%')
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .onPageEnd(() => {
          this.loading = false;
          this.consumePendingPushUrl();
          this.syncPushRegistration();
        })
        .onErrorReceive(() => {
          this.loading = false;
        })

      if (this.loading) {
        Column() {
          LoadingProgress()
            .width(48)
            .height(48)
            .color('#2F6BFF')
          Text('正在加载智汇AI')
            .fontSize(14)
            .fontColor('#666666')
            .margin({ top: 12 })
        }
        .width('100%')
        .height('100%')
        .justifyContent(FlexAlign.Center)
        .backgroundColor('#FFFFFF')
      }
    }
    .width('100%')
    .height('100%')
  }
}
