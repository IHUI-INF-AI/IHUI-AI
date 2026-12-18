// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「免费开始用 AI」三条路径的结构单一源。
 *
 * 为什么下沉:web `/free-ai` 与 App `FreeAiScreen` 必须给同一份路径清单(三个服务商、
 * 同一组步骤、同一条外链),两处各写一份必然漂移 —— 改一处忘另一处就会出现
 * 「网页说三步、手机说两步」这种同一件事两个说法的分裂。
 *
 * 文案不在这里:title/desc/step 全是 i18n 键(freeAi 命名空间已下沉到 shared 词包),
 * 结构与措辞分离,加语言不加代码。
 */

/** 路径卡图标语义名(共享层不引任何一端图标库,由两端各做一次映射) */
export type FreeAiIconName = 'cloud' | 'cpu'

export interface FreeAiPath {
  /** 稳定标识(列表 key,不随文案变) */
  key: string
  icon: FreeAiIconName
  titleKey: string
  descKey: string
  /** 有序步骤的 i18n 键 */
  stepKeys: readonly string[]
  /** 服务商官网(注册/建 Key 都在那边完成) */
  linkUrl: string
  linkLabelKey: string
  /** 拿到 Key 之后的那句话(云端是"填进模型设置",本地是"装到桌面端") */
  afterKey: string
}

/** 官方外链只在这里一处,改域名不用满仓库找 */
export const FREE_AI_PATHS: readonly FreeAiPath[] = [
  {
    key: 'siliconflow',
    icon: 'cloud',
    titleKey: 'card1Title',
    descKey: 'card1Desc',
    stepKeys: ['card1Step1', 'card1Step2', 'card1Step3'],
    linkUrl: 'https://cloud.siliconflow.cn',
    linkLabelKey: 'card1Link',
    afterKey: 'afterFillKey',
  },
  {
    key: 'groq',
    icon: 'cloud',
    titleKey: 'card2Title',
    descKey: 'card2Desc',
    stepKeys: ['card2Step1', 'card2Step2', 'card2Step3'],
    linkUrl: 'https://console.groq.com',
    linkLabelKey: 'card2Link',
    afterKey: 'afterFillKey',
  },
  {
    key: 'ollama',
    icon: 'cpu',
    titleKey: 'card3Title',
    descKey: 'card3Desc',
    stepKeys: ['card3Step1', 'card3Step2'],
    linkUrl: 'https://ollama.com',
    linkLabelKey: 'card3Link',
    afterKey: 'afterLocal',
  },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
