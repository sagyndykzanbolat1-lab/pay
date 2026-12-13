#!/usr/bin/env python3
"""Онлайн-озвучка пересказов манги (нейроголоса Microsoft Edge, бесплатно).

Установка:  pip install edge-tts   (и ffmpeg в системе)

Пример:
    python3 ozvuchka.py text.txt -o recap.mp3
    python3 ozvuchka.py text.txt -o recap.mp3 --voice svetlana --speed 15

Текст: обычный .txt. Пустая строка между абзацами = пауза между сценами.
"""
import argparse
import asyncio
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import edge_tts

VOICES = {"dmitry": "ru-RU-DmitryNeural", "svetlana": "ru-RU-SvetlanaNeural"}


def clean(text: str) -> str:
    text = re.sub(r"[*_#>`]", "", text)
    return re.sub(r"\s+", " ", text).strip()


async def say(text, voice, rate, pitch, out):
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out)
            return
        except Exception as e:  # сеть иногда отваливается — пробуем ещё
            if attempt == 3:
                raise
            print(f"  повтор ({e})", file=sys.stderr)
            await asyncio.sleep(2 * (attempt + 1))


async def main():
    ap = argparse.ArgumentParser(description="Онлайн-озвучка текста")
    ap.add_argument("input", help="txt-файл с текстом ( - = stdin)")
    ap.add_argument("-o", "--output", default="ozvuchka.mp3")
    ap.add_argument("--voice", default="dmitry", help="dmitry | svetlana")
    ap.add_argument("--speed", type=int, default=10, help="в процентах: 0 норма, 15 быстрее, -10 медленнее")
    ap.add_argument("--pitch", type=int, default=0, help="высота голоса в Гц: -10 ниже, 10 выше")
    ap.add_argument("--para-pause", type=float, default=0.7, help="пауза между абзацами, сек")
    a = ap.parse_args()

    raw = sys.stdin.read() if a.input == "-" else Path(a.input).read_text(encoding="utf-8")
    paragraphs = [clean(p) for p in re.split(r"\n\s*\n", raw) if clean(p)]
    if not paragraphs:
        sys.exit("Пустой текст")

    voice = VOICES.get(a.voice, a.voice)
    rate = f"{a.speed:+d}%"
    pitch = f"{a.pitch:+d}Hz"

    with tempfile.TemporaryDirectory() as tmp:
        files = []
        for i, p in enumerate(paragraphs, 1):
            print(f"[{i}/{len(paragraphs)}] {p[:60]}…", file=sys.stderr)
            f = f"{tmp}/{i:04d}.mp3"
            await say(p, voice, rate, pitch, f)
            files.append(f)

        # склейка абзацев с паузами + выравнивание громкости
        inputs, chains = [], []
        for i, f in enumerate(files):
            inputs += ["-i", f]
            chains.append(f"[{i}:a]aresample=24000,apad=pad_dur={a.para_pause}[a{i}]")
        joined = "".join(f"[a{i}]" for i in range(len(files)))
        flt = ";".join(chains) + f";{joined}concat=n={len(files)}:v=0:a=1,loudnorm=I=-16:TP=-1.5[out]"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", flt,
                        "-map", "[out]", "-ac", "1", "-b:a", "128k", a.output], check=True)

    print(f"Готово: {a.output}", file=sys.stderr)


if __name__ == "__main__":
    asyncio.run(main())
