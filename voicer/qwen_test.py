import sys, time, torch, soundfile as sf
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4)
text = open(sys.argv[2], encoding="utf-8").read().strip()
t = time.time()
if sys.argv[1] == "custom":
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", device_map="cpu", dtype=torch.float32)
    wavs, sr = m.generate_custom_voice(text=text, language="Russian", speaker="Ryan",
        instruct="Рассказывай захватывающую историю, с напряжением и эмоциями, как диктор аниме-трейлера")
else:
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-0.6B-Base", device_map="cpu", dtype=torch.float32)
    wavs, sr = m.generate_voice_clone(text=text, language="Russian", ref_audio=sys.argv[4], ref_text=open(sys.argv[5],encoding="utf-8").read().strip())
sf.write(sys.argv[3], wavs[0], sr)
print("сек:", round(time.time()-t), "длина:", round(len(wavs[0])/sr,1))
