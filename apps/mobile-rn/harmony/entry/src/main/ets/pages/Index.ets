import { webview } from '@kit.ArkWeb';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { common } from '@kit.AbilityKit';
import { getSharedPushBridge, PushBridge } from '../push/PushBridge';
import { isAllowedPushUrl } from '../push/PushPolicy';

const WEB_BASE = 'https://www.aizhs.top';
const DOMAIN = 0x0000;
const TAG = 'IHUIIndex';
/** 只允许智汇AI 自有页面调用退出前注销推送的桥方法，避免被外链页面滥用。 */
const PUSH_PROXY_PERMISSION = '{"javascriptProxyPermission":{"urlPermissionList":[{"scheme":"https","host":"www.aizhs.top","port":"","path":""},{"scheme":"https","host":"fast.aizhs.top","port":"8443","path":""}],"methodList":[{"methodName":"unregister","urlPermissionList":[{"scheme":"https","host":"www.aizhs.top","port":"","path":""},{"scheme":"https","host":"fast.aizhs.top","port":"8443","path":""}]}]}}';
/**
 * Web 旧包尚未接入 window.ihuiHarmonyPush 时，在页面内包一层 fetch：
 * 遇到登出/退出全部设备请求先等原生注销推送完成，避免会话先被吊销导致原生再也取不到 auth_token Cookie。
 */
const PUSH_LOGOUT_HOOK_SCRIPT = '!function(){if(window.__ihuiHarmonyPushLogoutHook)return;var bridge=window.ihuiHarmonyPush;var original=window.fetch;if(!bridge||typeof bridge.unregister!=="function"||typeof original!=="function")return;window.__ihuiHarmonyPushLogoutHook=true;window.fetch=function(input,init){var url="";var method="GET";try{url=typeof input==="string"?input:(input&&input.url)||"";method=(init&&init.method)||(input&&input.method)||"GET"}catch(e){}if(String(method).toUpperCase()!=="POST"||url.indexOf("/api/auth/logout")===-1)return original.apply(this,arguments);var ctx=this;var args=arguments;var deadline=Date.now()+3000;return new Promise(function(resolve,reject){function finish(){try{resolve(original.apply(ctx,args))}catch(e){reject(e)}}function wait(){var state=0;try{state=bridge.unregister()}catch(e){}if(state===1&&Date.now()<deadline){setTimeout(wait,50);return}finish()}wait()})}}();';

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
  private bridge: PushBridge = getSharedPushBridge();
  private syncTimer: number = -1;
  @State loading: boolean = true;
  @StorageLink('ihui_pending_push_url') @Watch('onPendingPushUrlChanged') pendingPushUrl: string = '';
  @StorageProp('ihui_push_token') @Watch('onPushTokenChanged') pushToken: string = '';

  aboutToAppear(): void {
    const context = this.getUIContext().getHostContext();
    if (context) {
      this.bridge.initialize(context as common.UIAbilityContext);
    }
    this.syncPushRegistration();
    this.syncTimer = setInterval(() => {
      this.syncPushRegistration();
    }, 3000);  }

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
    if (!url || !isAllowedPushUrl(url)) return;
    // 页面还在加载时先保留目标页，等首屏 onPageEnd 再跳，避免 loadUrl 被首屏加载覆盖或提前失败丢链接。
    if (this.loading) {
      hilog.info(DOMAIN, TAG, 'push deeplink deferred while loading');
      return;
    }
    try {
      this.controller.loadUrl(url);
      AppStorage.setOrCreate('ihui_pending_push_url', '');
      hilog.info(DOMAIN, TAG, 'push deeplink navigate url=%{public}s', url);
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'push deeplink navigate failed: %{public}s', JSON.stringify(e));
    }
  }

  /** 页面加载完、Push token 就绪或前台定时检查时，把 Web 会话 Cookie 同步给原生桥。 */
  private syncPushRegistration(): void {
    this.bridge.sync().catch(() => {});
  }

  private installPushLogoutHook(): void {
    try {
      this.controller.runJavaScript(PUSH_LOGOUT_HOOK_SCRIPT).catch(() => {});
    } catch (e) {
      hilog.warn(DOMAIN, TAG, 'push logout hook install failed: %{public}s', JSON.stringify(e));
    }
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
        .javaScriptProxy({
          object: this.bridge,
          name: 'ihuiHarmonyPush',
          methodList: ['unregister'],
          controller: this.controller,
          permission: PUSH_PROXY_PERMISSION,
        })
        .onPageEnd(() => {
          this.loading = false;
          this.installPushLogoutHook();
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
