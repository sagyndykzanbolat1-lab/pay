#!/usr/bin/env python3
"""Озвучка пересказов манги через Piper (бесплатно, офлайн, на CPU).

Пример:
    python3 ozvuchka.py text.txt -o recap.mp3
    python3 ozvuchka.py text.txt -o recap.mp3 --voice denis --speed 1.1

Текст: обычный .txt. Пустая строка между абзацами = пауза подлиннее.
"""
import argparse
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

HERE = Path(__file__).resolve().parent
VOICES = {"irina": "ru_RU-irina-medium", "denis": "ru_RU-denis-medium",
          "dmitri": "ru_RU-dmitri-medium", "ruslan": "ru_RU-ruslan-medium"}


def ensure_voice(name: str) -> Path:
    vid = VOICES.get(name, name)
    vdir = HERE / "voices"
    model = vdir / f"{vid}.onnx"
    if not model.exists():
        vdir.mkdir(exist_ok=True)
        print(f"Скачиваю голос {vid}…", file=sys.stderr)
        subprocess.run([sys.executable, "-m", "piper.download_voices", vid,
                        "--data-dir", str(vdir)], check=True)
    return model


def clean(text: str) -> str:
    text = text.replace("…", "...").replace("—", " — ")
    text = re.sub(r"[*_#>`]", "", text)          # разметка из заметок
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def main():
    ap = argparse.ArgumentParser(description="Озвучка текста (Piper)")
    ap.add_argument("input", help="txt-файл с текстом ( - = stdin)")
    ap.add_argument("-o", "--output", default="ozvuchka.mp3", help=".mp3 или .wav")
    ap.add_argument("--voice", default="denis", help="irina | denis | dmitri | ruslan")
    ap.add_argument("--speed", type=float, default=1.0, help="1.0 норма, 1.15 быстрее")
    ap.add_argument("--pause", type=float, default=0.35, help="пауза после предложения, сек")
    ap.add_argument("--para-pause", type=float, default=0.8, help="пауза между абзацами, сек")
    a = ap.parse_args()

    raw = sys.stdin.read() if a.input == "-" else Path(a.input).read_text(encoding="utf-8")
    paragraphs = [clean(p) for p in re.split(r"\n\s*\n", raw) if clean(p)]
    if not paragraphs:
        sys.exit("Пустой текст")

    voice = PiperVoice.load(str(ensure_voice(a.voice)))
    sr = voice.config.sample_rate
    cfg = SynthesisConfig(length_scale=1.0 / a.speed, noise_scale=0.667,
                          noise_w_scale=0.8, sentence_silence=a.pause)
    gap = np.zeros(int(sr * a.para_pause), dtype=np.int16)

    parts = []
    for i, p in enumerate(paragraphs, 1):
        print(f"[{i}/{len(paragraphs)}] {p[:60]}…", file=sys.stderr)
        for chunk in voice.synthesize(p, cfg):
            parts.append(chunk.audio_int16_array)
        parts.append(gap)
    audio = np.concatenate(parts)

    out = Path(a.output)
    wav = out if out.suffix.lower() == ".wav" else out.with_suffix(".tmp.wav")
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(audio.tobytes())
    if wav != out:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav),
                        "-af", "loudnorm=I=-16:TP=-1.5", "-b:a", "128k", str(out)], check=True)
        wav.unlink()
    print(f"Готово: {out} ({len(audio) / sr / 60:.1f} мин)", file=sys.stderr)


if __name__ == "__main__":
    main()
