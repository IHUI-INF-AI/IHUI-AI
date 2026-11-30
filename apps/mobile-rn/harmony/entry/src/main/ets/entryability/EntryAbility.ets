import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    // 第一阶段只承载 WebView 壳；RNOH 接入后由 RN 容器替换 pages/Index。
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err) {
        console.error('loadContent failed', JSON.stringify(err));
      }
    });
  }

  onWindowStageDestroy(): void {
    // 释放窗口资源由系统处理。
  }

  onForeground(): void {}

  onBackground(): void {}

  onDestroy(): void {}
}
