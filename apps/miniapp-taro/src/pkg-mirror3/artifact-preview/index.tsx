// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 镜像 RN 产物预览屏 apps/mobile-rn/src/screens/ArtifactPreviewScreen.tsx
// AI 技能 HTML 结果经内存通道把 html 参数带入本页，沙箱渲染逻辑与 RN/Web 共用同一实现。

import ThemeRoot from '@/components/ThemeRoot'
import AuthReadyGate from '@/components/AuthReadyGate'
import { ArtifactPreviewScreen } from '@rn-shells/ArtifactPreviewScreen'

export default function ArtifactPreviewPage() {
  return (
    <ThemeRoot>
      <AuthReadyGate>
        <ArtifactPreviewScreen />
      </AuthReadyGate>
    </ThemeRoot>
  )
}
