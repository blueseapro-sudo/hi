"""HWPX 기본 템플릿을 브라우저용 JS 파일로 묶는다.

사용법:
    python3 site/tools/build_hwpx_template.py <hwpx 템플릿 base 폴더>

결과: site/assets/js/hwpx-template.js
section0.xml에서는 첫 문단의 secPr/colPr만 꺼내 쓰고, 본문은 브라우저에서 만든다.
"""
import base64
import json
import re
import sys
from pathlib import Path

base = Path(sys.argv[1])
out = Path(__file__).resolve().parent.parent / "assets" / "js" / "hwpx-template.js"

text_files = [
    "mimetype",
    "version.xml",
    "settings.xml",
    "META-INF/container.xml",
    "META-INF/container.rdf",
    "META-INF/manifest.xml",
    "Contents/header.xml",
    "Contents/content.hpf",
]
files = {name: (base / name).read_text(encoding="utf-8") for name in text_files}

section = (base / "Contents/section0.xml").read_text(encoding="utf-8")
sec_open = re.search(r"<hs:sec [^>]*>", section).group(0)
secpr = re.search(r"<hp:secPr .*?</hp:secPr>", section, re.S).group(0)
colpr = re.search(r"<hp:ctrl>\s*<hp:colPr [^>]*/>\s*</hp:ctrl>", section, re.S).group(0)
secpr = re.sub(r">\s+<", "><", secpr)
colpr = re.sub(r">\s+<", "><", colpr)

preview_png = base64.b64encode((base / "Preview/PrvImage.png").read_bytes()).decode()

js = (
    "// 자동 생성 파일: site/tools/build_hwpx_template.py로 다시 만든다.\n"
    "window.HWPX_TEMPLATE = "
    + json.dumps(
        {
            "files": files,
            "secOpen": sec_open,
            "secPr": secpr,
            "colPr": colpr,
            "previewPng": preview_png,
        },
        ensure_ascii=False,
    )
    + ";\n"
)
out.write_text(js, encoding="utf-8")
print(f"wrote {out} ({len(js)} bytes)")
