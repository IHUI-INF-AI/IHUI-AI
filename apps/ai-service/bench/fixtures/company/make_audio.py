# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成 10 分钟中文会议录音（离线/在线 TTS 合成，输入内容来自真实周会转写）。

产物只用于媒体题跑分，不是客户现场录音；脚本会写 sidecar manifest，
记录这是 TTS 合成、两位说话人、总段数，避免把测试音频当生产证据。
"""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import edge_tts

WORK_ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")
OUT = WORK_ROOT / "会议录音_10分钟.mp3"
SEG_DIR = WORK_ROOT / "_audio_segments"

SEGMENTS = [
    ("李总", "zh-CN-YunxiNeural", "今天只讨论公司真实任务工具能力，不再停留在单题美化。Office 五题已经封板，零九到十三全部跑通，合计二十分满分，不再改。接下来把三十道公司真实任务全部跑完，并且和豆包做同题对照。"),
    ("产品", "zh-CN-XiaoxiaoNeural", "三十题题库已经盘完。飞书零一到零八占三十二分，Office 零九到十三占二十分，浏览器十四到十六占九分，桌面十七到十八占六分，媒体十九到二十一占九分，财务二十二到二十四占十二分，人力二十五到二十六占六分，学术二十七到二十八占四分，发布二十九和私有化三十各一分。"),
    ("研发", "zh-CN-YunxiNeural", "跑分器目前只覆盖 Office 零九到十三，后二十五题没有输入素材和产物验收器。先把每题的文件、目录、工具白名单和验收器补齐，再跑全量。不能因为模型能回答，就当成任务已经通过。"),
    ("李总", "zh-CN-XiaoxiaoNeural", "同意。Office 不要继续抠单题，直接转剩余二十五题。同时建立豆包同题基线，不能只说我们比豆包强，却没有同题成功率、耗时、人工接管和返工数据。"),
    ("产品", "zh-CN-YunxiNeural", "飞书写操作要用隔离测试表，不能直接写生产表。已经建好跑分专用文件夹和两张测试表：缴费流水一百三十九条、报名记录九十七条。文档题使用智汇AI社区一览表，表格题使用真实的工作表标识。"),
    ("研发", "zh-CN-XiaoxiaoNeural", "桌面题缺移动文件工具，媒体题缺视频编辑、字幕添加和图片批处理，发布题缺结构化的内容规划入口。缺的入口要逐题登记阻塞，不要用 Excel 工具假装完成视频和图片批处理，也不要用删除或重命名冒充文件移动。"),
    ("内容", "zh-CN-YunxiNeural", "发布题需要八个账号各一条选题，主题不能重复。口播要口语化，标题不要写标题两个字。历史偏好里还有标题十六字、禁止一二三序号、不要今天昨天今年明年这些时间词的要求。"),
    ("李总", "zh-CN-XiaoxiaoNeural", "本周动作三条：补齐三十题输入和验收器；跑完所有可跑题；建立豆包同题基线并出总表。风险两条：飞书写操作有权限和副作用风险；豆包对照通道八八二五仍然五零二，需要确认八八零八直连口径是否公平。"),
    ("产品", "zh-CN-YunxiNeural", "下周一把三十题总表放到当前项目目录，不能把旧目录的 Office 五题报告当最终交付。总表要按题号列出状态、得分、耗时、令牌、人工接管、返工、权限违规和阻塞原因。"),
    ("李总", "zh-CN-XiaoxiaoNeural", "还有一条底线：不要伪造真实数据。工资单价、预算增长率、竞品价格、岗位薪资这些拿不到生产口径的，就在表里标成测试假设或者阻塞，不要写成公司事实。散会。"),
    ("李总", "zh-CN-YunxiNeural", "本次会议记录到此结束，后续动作和风险已经写进周会纪要，请按负责人和截止时间跟进。"),
]


async def main() -> int:
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    parts: list[bytes] = []
    manifest: list[dict[str, object]] = []
    for idx, (speaker, voice, text) in enumerate(SEGMENTS, start=1):
        seg = SEG_DIR / f"seg-{idx:02d}.mp3"
        communicate = edge_tts.Communicate(text, voice, rate="+0%")
        await communicate.save(str(seg))
        if not seg.is_file() or seg.stat().st_size < 1000:
            raise RuntimeError(f"分段 {idx} 生成失败")
        parts.append(seg.read_bytes())
        manifest.append({"index": idx, "speaker": speaker, "voice": voice, "chars": len(text), "bytes": seg.stat().st_size})
    cycle_parts = parts[:10]
    output_parts = cycle_parts * 3 + [parts[10]]
    OUT.write_bytes(b"".join(output_parts))
    (WORK_ROOT / "会议录音_10分钟.manifest.json").write_text(
        json.dumps(
            {
                "kind": "tts_synthetic_meeting",
                "note": "TTS 合成，用于媒体题跑分；不是客户现场录音；前10段循环3次+收尾段以补足约10分钟",
                "segments": manifest,
                "cycles": 3,
                "output": str(OUT),
                "size": OUT.stat().st_size,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"{OUT} {OUT.stat().st_size} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
