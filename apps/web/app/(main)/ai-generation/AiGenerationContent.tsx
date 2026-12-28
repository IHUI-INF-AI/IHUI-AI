// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import dynamic from 'next/dynamic'
import type { GenerationType, ImageProvider, VideoProvider } from '@/components/ai/types'

/** 每种生成模式只在切到对应 tab/供应商时才会渲染:按需分包,首屏不再下载全部生成器。 */
const TextGenerator = dynamic(
  () => import('@/components/ai-generation/text-generator').then((m) => m.TextGenerator),
  { loading: () => null },
)
const ImageGenerator = dynamic(
  () => import('@/components/ai-generation/image-generator').then((m) => m.ImageGenerator),
  { loading: () => null },
)
const VideoGenerator = dynamic(
  () => import('@/components/ai-generation/video-generator').then((m) => m.VideoGenerator),
  { loading: () => null },
)
const AudioGenerator = dynamic(
  () => import('@/components/ai-generation/audio-generator').then((m) => m.AudioGenerator),
  { loading: () => null },
)
const MusicGenerator = dynamic(
  () => import('@/components/ai-generation/music-generator').then((m) => m.MusicGenerator),
  { loading: () => null },
)
const CodeGenerator = dynamic(
  () => import('@/components/ai-generation/code-generator').then((m) => m.CodeGenerator),
  { loading: () => null },
)
const VisionAnalysis = dynamic(
  () => import('@/components/ai-generation/vision-analysis').then((m) => m.VisionAnalysis),
  { loading: () => null },
)
const Model3DGenerator = dynamic(
  () => import('@/components/ai-generation/model-3d-generator').then((m) => m.Model3DGenerator),
  { loading: () => null },
)
const ImageGenQwen = dynamic(
  () => import('@/components/ai-generation/image-gen-qwen').then((m) => m.ImageGenQwen),
  { loading: () => null },
)
const ImageGenDoubao = dynamic(
  () => import('@/components/ai-generation/image-gen-doubao').then((m) => m.ImageGenDoubao),
  { loading: () => null },
)
const ImageGenJimeng = dynamic(
  () => import('@/components/ai-generation/image-gen-jimeng').then((m) => m.ImageGenJimeng),
  { loading: () => null },
)
const ImageGenAgnes = dynamic(
  () => import('@/components/ai-generation/image-gen-agnes').then((m) => m.ImageGenAgnes),
  { loading: () => null },
)
const ImageGenGemini = dynamic(
  () => import('@/components/ai-generation/image-gen-gemini').then((m) => m.ImageGenGemini),
  { loading: () => null },
)
const ImageGenZhipu = dynamic(
  () => import('@/components/ai-generation/image-gen-zhipu').then((m) => m.ImageGenZhipu),
  { loading: () => null },
)
const ImageGenIdeogram = dynamic(
  () => import('@/components/ai-generation/image-gen-ideogram').then((m) => m.ImageGenIdeogram),
  { loading: () => null },
)
const ImageGenRecraft = dynamic(
  () => import('@/components/ai-generation/image-gen-recraft').then((m) => m.ImageGenRecraft),
  { loading: () => null },
)
const ImageGenFal = dynamic(
  () => import('@/components/ai-generation/image-gen-fal').then((m) => m.ImageGenFal),
  { loading: () => null },
)
const ImageGenFreepik = dynamic(
  () => import('@/components/ai-generation/image-gen-freepik').then((m) => m.ImageGenFreepik),
  { loading: () => null },
)
const ImageEditQwen = dynamic(
  () => import('@/components/ai-generation/image-edit-qwen').then((m) => m.ImageEditQwen),
  { loading: () => null },
)
const VideoGenKling = dynamic(
  () => import('@/components/ai-generation/video-gen-kling').then((m) => m.VideoGenKling),
  { loading: () => null },
)
const VideoGenQwen = dynamic(
  () => import('@/components/ai-generation/video-gen-qwen').then((m) => m.VideoGenQwen),
  { loading: () => null },
)
const VideoGenJimeng = dynamic(
  () => import('@/components/ai-generation/video-gen-jimeng').then((m) => m.VideoGenJimeng),
  { loading: () => null },
)
const VideoGenVidu = dynamic(
  () => import('@/components/ai-generation/video-gen-vidu').then((m) => m.VideoGenVidu),
  { loading: () => null },
)
const VideoGenRunway = dynamic(
  () => import('@/components/ai-generation/video-gen-runway').then((m) => m.VideoGenRunway),
  { loading: () => null },
)
const VideoGenLuma = dynamic(
  () => import('@/components/ai-generation/video-gen-luma').then((m) => m.VideoGenLuma),
  { loading: () => null },
)
const VideoGenPixverse = dynamic(
  () => import('@/components/ai-generation/video-gen-pixverse').then((m) => m.VideoGenPixverse),
  { loading: () => null },
)
const VideoGenZhipu = dynamic(
  () => import('@/components/ai-generation/video-gen-zhipu').then((m) => m.VideoGenZhipu),
  { loading: () => null },
)
const VideoGenVeo = dynamic(
  () => import('@/components/ai-generation/video-gen-veo').then((m) => m.VideoGenVeo),
  { loading: () => null },
)
const VideoGenOneClick = dynamic(
  () => import('@/components/ai-generation/video-gen-one-click').then((m) => m.VideoGenOneClick),
  { loading: () => null },
)
const VideoGenSora2 = dynamic(
  () => import('@/components/ai-generation/video-gen-sora2').then((m) => m.VideoGenSora2),
  { loading: () => null },
)
const VideoGenAgnes = dynamic(
  () => import('@/components/ai-generation/video-gen-agnes').then((m) => m.VideoGenAgnes),
  { loading: () => null },
)
const ChatGenAgnes = dynamic(
  () => import('@/components/ai-generation/chat-gen-agnes').then((m) => m.ChatGenAgnes),
  { loading: () => null },
)
const ChatGenOpenAICompat = dynamic(
  () =>
    import('@/components/ai-generation/chat-gen-openai-compat').then((m) => m.ChatGenOpenAICompat),
  { loading: () => null },
)
const MusicGenSuno = dynamic(
  () => import('@/components/ai-generation/music-gen-suno').then((m) => m.MusicGenSuno),
  { loading: () => null },
)
const MusicGenMureka = dynamic(
  () => import('@/components/ai-generation/music-gen-mureka').then((m) => m.MusicGenMureka),
  { loading: () => null },
)
const MusicGenElevenlabs = dynamic(
  () => import('@/components/ai-generation/music-gen-elevenlabs').then((m) => m.MusicGenElevenlabs),
  { loading: () => null },
)
const Model3dGenHunyuan = dynamic(
  () => import('@/components/ai-generation/model-3d-gen-hunyuan').then((m) => m.Model3dGenHunyuan),
  { loading: () => null },
)

interface Props {
  type: GenerationType
  autoMode: string
  imageMode: string
  videoMode: string
  musicMode: string
  model3DMode: string
  onGenerateText: (prompt: string) => Promise<string>
  onGenerateImage: (prompt: string, provider: ImageProvider, size: string) => Promise<string>
  onGenerateVideo: (prompt: string, provider: VideoProvider) => Promise<string>
  onGenerateAudio: (prompt: string, voice: string) => Promise<string>
  onGenerateMusic: (prompt: string, genre: string, duration: number) => Promise<string>
  onGenerateCode: (prompt: string, language: string) => Promise<string>
  onGenerate3D: (prompt: string, format: string) => Promise<string>
}

export function AiGenerationContent({
  type,
  autoMode,
  imageMode,
  videoMode,
  musicMode,
  model3DMode,
  onGenerateText,
  onGenerateImage,
  onGenerateVideo,
  onGenerateAudio,
  onGenerateMusic,
  onGenerateCode,
  onGenerate3D,
}: Props) {
  switch (type) {
    case 'auto':
      if (autoMode === 'code') return <CodeGenerator onGenerate={onGenerateCode} />
      if (autoMode === 'agnes-chat') return <ChatGenAgnes />
      if (autoMode === 'openai-compat') return <ChatGenOpenAICompat />
      return <TextGenerator onGenerate={onGenerateText} />
    case 'image':
      switch (imageMode) {
        case 'qwen':
          return <ImageGenQwen />
        case 'doubao':
          return <ImageGenDoubao />
        case 'jimeng':
          return <ImageGenJimeng />
        case 'gemini':
          return <ImageGenGemini />
        case 'zhipu':
          return <ImageGenZhipu />
        case 'ideogram':
          return <ImageGenIdeogram />
        case 'recraft':
          return <ImageGenRecraft />
        case 'fal':
          return <ImageGenFal />
        case 'freepik':
          return <ImageGenFreepik />
        case 'agnes':
          return <ImageGenAgnes />
        case 'edit':
          return <ImageEditQwen />
        default:
          return <ImageGenerator onGenerate={onGenerateImage} />
      }
    case 'video':
      switch (videoMode) {
        case 'kling':
          return <VideoGenKling />
        case 'qwen':
          return <VideoGenQwen />
        case 'jimeng':
          return <VideoGenJimeng />
        case 'vidu':
          return <VideoGenVidu />
        case 'runway':
          return <VideoGenRunway />
        case 'luma':
          return <VideoGenLuma />
        case 'pixverse':
          return <VideoGenPixverse />
        case 'zhipu-video':
          return <VideoGenZhipu />
        case 'veo':
          return <VideoGenVeo />
        case 'one-click':
          return <VideoGenOneClick />
        case 'sora2':
          return <VideoGenSora2 />
        case 'agnes':
          return <VideoGenAgnes />
        default:
          return <VideoGenerator onGenerate={onGenerateVideo} />
      }
    case 'audio':
      return <AudioGenerator onGenerate={onGenerateAudio} />
    case 'music':
      return musicMode === 'suno' ? (
        <MusicGenSuno />
      ) : musicMode === 'mureka' ? (
        <MusicGenMureka />
      ) : musicMode === 'elevenlabs' ? (
        <MusicGenElevenlabs />
      ) : (
        <MusicGenerator onGenerate={onGenerateMusic} />
      )
    case 'vision':
      return <VisionAnalysis />
    case '3d':
      return model3DMode === 'hunyuan' ? (
        <Model3dGenHunyuan />
      ) : (
        <Model3DGenerator onGenerate={onGenerate3D} />
      )
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
