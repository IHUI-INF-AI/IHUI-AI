// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 富内容解析唯一实现已下沉到 @ihui/shared/chat/message-parse；本文件只做兼容转发，
// 既有 import 路径与单测不需要迁移，避免出现第二份解析器。
export { parseMessageContent, type ContentSegment } from '@ihui/shared/chat/message-parse'