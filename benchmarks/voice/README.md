<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 语音读数（benchmarks/voice）

一句话：本地 faster-whisper `small` 在六条合成语音上 **字符错误率 3.48%**、单条 **0.41 秒**
（实时率 0.07）；修之前 **mp3/m4a 会议录音 100% 失败**（解码层挂了，不是模型不行）。

- 量具：`eval_asr_truth.py`（edge-tts 免费合成 → 真值已知 → 转写 → 错字率），
  真值 `fixtures/asr-truth.json`，音频缓存 `fixtures/audio/`。
- 换容器不掉读数：`eval_formats.py` 把同六条转成 m4a（AAC 44.1k 立体声）与 WAV（44.1k 立体声），
  **三容器字错率同为 3.48%、去标点后逐字相同**；39 秒长音频整段 4.76%、实时率 0.04–0.06，
  流式 6 段、首段 7.6 秒处上屏。
- 修的两个真问题：`_decode_with_av()` 补上通用音轨解码腿；`WHISPER_INITIAL_PROMPT`
  一句简体中文把繁体输出与上下文错字一起压下去（10.52%→3.48%，留出集 15.62%→2.07%）。
- 号池云端档对照：`eval_cloud_asr.py` 量 `gemini-3.5-transcribe`，**6/6、字错率 0.00%**，
  但免费配额紧（3 条要退避重试 2–3 次）、必须走代理且音频出本机 ⇒ 只当"短音频高精度"备选，
  默认仍是本地 whisper。
- 加噪退化：`eval_noise.py` 同六条混白噪/人声 babble，20 dB 4.8%、10 dB 白噪 8.3%（babble 仍 3.5%）、
  5 dB 约 9.3–9.4% ⇒ 噪声每降 10 dB，字错率大致翻倍；仍是合成噪声，不是真实会议室。
- 会议模拟：`eval_meeting.py` 七轮双人对话 45.6 秒，整段/流式同为 **18.3%**，流式 7 段、首段 0.75 秒；
  **同一文本单人读 18.9%** ⇒ 轮流说话没有额外损失，掉点是业务术语与同音字（翻拍件→翻拍键、OCR→oc2），
  单句通用语料的 3.5% 不能外推到业务会议；仍是合成语音，无抢话/口音/混响。
  复现：
  ```
  apps\ai-service\.venv\Scripts\python.exe benchmarks\voice\eval_meeting.py --out D:\DevCaches\Temp\meeting-reading.json
  ```
- 真实会议：`eval_real_meeting.py` 跑 AISHELL-4 的 36.6 分钟、7 人远场会议（人工 TextGrid 真值），
  `small` 整段 **34.0%**、流式 **33.2%**、RTF 0.05；同一模型合成会议只有 18.3%，**合成读数不能当会议 SLA**。
  重叠只占语音 2.7%，掉点主要是远场、自发口语和短促插话；未做说话人分离。
  复现：先下载 `test/wav/L_R004S01C01.flac` 与 `test/TextGrid/L_R004S01C01.TextGrid`，再跑
  `eval_real_meeting.py --flac ... --textgrid ... --out ...`。

- 完整读数、证伪与边界：`reports/asr-20261203.md`。

```powershell
apps\ai-service\.venv\Scripts\python.exe benchmarks\voice\eval_asr_truth.py --out D:\DevCaches\Temp\asr-truth.json
apps\ai-service\.venv\Scripts\python.exe benchmarks\voice\eval_formats.py --out D:\DevCaches\Temp\asr-formats.json
apps\ai-service\.venv\Scripts\python.exe benchmarks\voice\eval_cloud_asr.py --out D:\DevCaches\Temp\asr-gemini.json --attempts 4 --pause 10
apps\ai-service\.venv\Scripts\python.exe benchmarks\voice\eval_noise.py --out D:\DevCaches\Temp\asr-noise.json --snr 20,10,5
```
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
