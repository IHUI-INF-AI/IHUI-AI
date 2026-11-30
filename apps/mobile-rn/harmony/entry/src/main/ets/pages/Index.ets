import { webview } from '@kit.ArkWeb';

/**
 * 鸿蒙适配第一阶段：ArkTS WebView 壳。
 *
 * 边界：这不是 RNOH 完成态，只用于先把 HarmonyOS 工程、包名、网络权限和页面
 * 跑通；下一阶段把 RN 业务页接到 RNOH 容器后，本页会被替换。
 */
@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  @State loading: boolean = true;

  build() {
    Stack() {
      Web({ src: 'https://www.aizhs.top', controller: this.controller })
        .width('100%')
        .height('100%')
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .onPageEnd(() => {
          this.loading = false;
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
