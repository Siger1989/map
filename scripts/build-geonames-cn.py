#!/usr/bin/env python3
"""Build compact Chinese GeoNames buckets from the official CN.zip dump.

Usage (Python >=3.10): python scripts/build-geonames-cn.py path/to/CN.zip
Source: https://download.geonames.org/export/dump/CN.zip (CC BY 4.0).
The download changes daily. See public/place-cn/LICENSE.txt for attribution.
Archive used in VK270: ae237d8750288557369b5cd75c99e314ee879185cb109129dd4899ca236f92fc
"""
from __future__ import annotations

import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "place-cn"


def has_han(value: str) -> bool:
    return any("\u3400" <= c <= "\u9fff" or "\uf900" <= c <= "\ufaff" for c in value)


def bucket(name: str) -> int:
    # JavaScript charCodeAt indexes UTF-16 code units, including surrogate pairs.
    raw = name.encode("utf-16-le")
    a = int.from_bytes(raw[:2], "little")
    b = int.from_bytes(raw[2:4], "little") if len(raw) >= 4 else 0
    return ((a * 31 + b) & 255)


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage (Python >=3.10): python scripts/build-geonames-cn.py path/to/CN.zip
Source: https://download.geonames.org/export/dump/CN.zip (CC BY 4.0).
The download changes daily. See public/place-cn/LICENSE.txt for attribution.
Archive used in VK270: ae237d8750288557369b5cd75c99e314ee879185cb109129dd4899ca236f92fc")
    source = Path(sys.argv[1])
    with zipfile.ZipFile(source) as zf:
        cn = next(n for n in zf.namelist() if n.endswith("CN.txt"))
        # Short Chinese names of ADM1 records in the China extract (GeoNames admin1 code).
        provinces = dict(zip("01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 18 19 20 21 22 23 24 25 26 28 29 30 31 32 33".split(),
                             "安徽 浙江 江西 江苏 吉林 青海 福建 黑龙江 河南 河北 湖南 湖北 新疆 西藏 甘肃 广西 贵州 辽宁 内蒙古 宁夏 北京 上海 山西 山东 陕西 天津 云南 广东 海南 四川 重庆".split(), strict=True))
        rows: dict[tuple[str, str, str, str, str], None] = {}
        for line in zf.open(cn):
            f = line.decode("utf8").split("\t")
            if len(f) < 19:
                continue
            # Alternates are comma-delimited across multiple languages. Never index the whole field.
            name = next((x for x in (f[1], *f[3].split(',')) if 2 <= len(x) <= 60
                         and has_han(x) and re.fullmatch(r"[\u3400-\u9fff·（）()0-9Ａ-ＺA-Za-z-]+", x)), None)
            if f[7] == 'ADM1':
                name = provinces.get(f[10], name)
            if not name:
                continue
            try:
                lon, lat = format(float(f[5]), ".6f"), format(float(f[4]), ".6f")
            except ValueError:
                continue
            province = provinces.get(f[10], "")
            kind = f[6][:1] if f[6] else ""
            rows[(name, lon, lat, province, kind)] = None
    OUT.mkdir(parents=True, exist_ok=True)
    groups: list[list[tuple[str, str, str, str, str]]] = [[] for _ in range(256)]
    for row in rows:
        groups[bucket(row[0])].append(row)
    for i, group in enumerate(groups):
        group.sort(key=lambda r: (r[0], r[1], r[2], r[4]))
        (OUT / f"{i}.txt").write_text("".join("\t".join(r) + "\n" for r in group), encoding="utf-8", newline="")
    print(f"records={len(rows)} max_bucket={max(map(len, groups))} bucket={max(range(256), key=lambda i: len(groups[i]))}")
    print(f"total_bytes={sum(p.stat().st_size for p in OUT.glob('*.txt'))}")


if __name__ == "__main__":
    main()
