#!/usr/bin/env python3
"""Озвучка пересказов манги через Qwen3-TTS с клонированием голоса (бесплатно).

Установка:
    pip install qwen-tts soundfile
    (на компьютере без видеокарты: pip install torch --index-url https://download.pytorch.org/whl/cpu)

Пример:
    python3 ozvuchka_qwen.py text.txt -o recap.mp3 --ref ref.wav --ref-text ref.txt

ref.wav — образец голоса 5–15 сек, ref.txt — что именно сказано в образце.
Пустая строка между абзацами = пауза между сценами.
"""
import argparse
import re
import subprocess
import sys
import time

import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("-o", "--output", default="ozvuchka.mp3")
    ap.add_argument("--ref", required=True, help="образец голоса (wav/mp3)")
    ap.add_argument("--ref-text", required=True, help="txt с текстом образца")
    ap.add_argument("--model", default="Qwen/Qwen3-TTS-12Hz-0.6B-Base",
                    help="на видеокарте лучше Qwen/Qwen3-TTS-12Hz-1.7B-Base")
    ap.add_argument("--para-pause", type=float, default=0.7)
    a = ap.parse_args()

    raw = open(a.input, encoding="utf-8").read()
    paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n\s*\n", raw) if p.strip()]
    ref_text = open(a.ref_text, encoding="utf-8").read().strip()

    gpu = torch.cuda.is_available()
    model = Qwen3TTSModel.from_pretrained(a.model, device_map="cuda:0" if gpu else "cpu",
                                          dtype=torch.bfloat16 if gpu else torch.float32)
    prompt = model.create_voice_clone_prompt(ref_audio=a.ref, ref_text=ref_text)

    parts, sr, t0 = [], None, time.time()
    for i, p in enumerate(paras, 1):
        print(f"[{i}/{len(paras)}] {p[:60]}…", file=sys.stderr)
        wavs, sr = model.generate_voice_clone(text=p, language="Russian", voice_clone_prompt=prompt)
        parts += [wavs[0], np.zeros(int(sr * a.para_pause), dtype=np.float32)]

    tmp = a.output + ".tmp.wav"
    sf.write(tmp, np.concatenate(parts), sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp,
                    "-af", "loudnorm=I=-16:TP=-1.5", "-b:a", "128k", a.output], check=True)
    subprocess.run(["rm", "-f", tmp])
    print(f"Готово: {a.output} за {time.time() - t0:.0f} сек", file=sys.stderr)


if __name__ == "__main__":
    main()
