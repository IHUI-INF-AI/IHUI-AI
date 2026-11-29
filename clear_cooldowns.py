import json
import pathlib

p = pathlib.Path(r"D:\DevEnv\ihui-prod\.ihui-agent\tmp\anti-cooldowns.json")
p.write_text(json.dumps({"cooldowns": []}, ensure_ascii=False, indent=2), encoding="utf-8")
print(p.read_text(encoding="utf-8"))
