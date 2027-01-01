import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { PushBridge } from '../push/PushBridge';

const WEB_BASE = 'https://www.aizhs.top';
const DOMAIN = 0x0000;
const TAG = 'IHUIIndex';

/**
 * 鸿蒙适配第一阶段：ArkWeb 加载与五端同一套 Web 业务，原生 Push Kit 负责
 * 系统通知；登录态仍由 Web 的 localStorage['ihui-auth'] 持有，原生只转交
 * access token 给 PushBridge 完成设备登记。
 *
 * 下一阶段 RNOH：把本页替换成 React Native Harmony 容器后，PushBridge 的
 * `huawei-harmony` 登记协议保持不变。
 */
@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private bridge: PushBridge = new PushBridge();
  @State loading: boolean = true;
  @StorageLink('ihui_pending_push_url') @Watch('onPendingPushUrlChanged') pendingPushUrl: string = '';

  onPendingPushUrlChanged(): void {
    this.consumePendingPushUrl();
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

  onBackPress(): boolean {
    if (this.controller.accessBackward()) {
      this.controller.backward();
      return true;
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
        .javaScriptProxy({
          object: this.bridge,
          name: 'IHUIHarmonyPush',
          methodList: ['register'],
          controller: this.controller,
        })
        .onPageEnd(() => {
          this.loading = false;
          this.consumePendingPushUrl();
          this.syncWebToken();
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

  /**
   * Web 版登录态是 zustand persist 的 ihui-auth；只在 token 存在时调用原生桥，
   * 未登录/已登出时保持安静。桥内部再把 Push Kit token 登记到服务端。
   */
  private syncWebToken(): void {
    this.controller.runJavaScript(`
      (function () {
        try {
          var raw = localStorage.getItem('ihui-auth');
          if (!raw) return;
          var parsed = JSON.parse(raw);
          var state = parsed.state || parsed;
          var token = state.token || '';
          if (token && window.IHUIHarmonyPush && window.IHUIHarmonyPush.register) {
            window.IHUIHarmonyPush.register(token);
          }
        } catch (e) {}
      })();
    `).catch(() => {});
  }
}
