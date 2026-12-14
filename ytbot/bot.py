"""Telegram-бот для скачивания видео и аудио с YouTube (aiogram 3 + yt-dlp).

Запуск:
    pip install -r requirements.txt     (и ffmpeg в системе)
    BOT_TOKEN=123:ABC python3 bot.py

Необязательно:
    COOKIES=cookies.txt   — cookies YouTube, если сервер получает «Sign in to confirm you're not a bot»
    MAX_MB=50             — лимит файла (50 МБ у обычного Bot API; до 2000 с локальным Bot API сервером)
    BOT_API_URL=http://localhost:8081 — адрес локального Bot API сервера (для файлов больше 50 МБ)
"""
import asyncio
import logging
import os
import re
import shutil
import tempfile
import uuid
from pathlib import Path

import yt_dlp
from aiogram import Bot, Dispatcher, F
from aiogram.client.session.aiohttp import AiohttpSession
from aiogram.client.telegram import TelegramAPIServer
from aiogram.filters import CommandStart
from aiogram.types import (CallbackQuery, FSInputFile, InlineKeyboardButton,
                           InlineKeyboardMarkup, Message)

logging.basicConfig(level=logging.INFO)

TOKEN = os.environ["BOT_TOKEN"]
COOKIES = os.environ.get("COOKIES")
MAX_MB = int(os.environ.get("MAX_MB", "50"))
API_URL = os.environ.get("BOT_API_URL")

YT_RE = re.compile(r"https?://(www\.|m\.|music\.)?(youtube\.com/(watch\?v=|shorts/|live/)|youtu\.be/)[\w\-]{6,}[^\s]*")
QUALITIES = {"360": "360p", "720": "720p", "1080": "1080p", "mp3": "🎵 MP3"}

links: dict[str, str] = {}          # короткий id -> ссылка (callback_data ограничена 64 байтами)
busy: set[int] = set()              # пользователи, у которых идёт загрузка
sem = asyncio.Semaphore(2)          # не больше 2 загрузок одновременно на весь бот

dp = Dispatcher()


def ydl_opts(kind: str, folder: str) -> dict:
    opts = {
        "outtmpl": f"{folder}/%(title).80s.%(ext)s",
        "noplaylist": True,
        "quiet": True,
        "noprogress": True,
        "no_warnings": True,
        "max_filesize": MAX_MB * 1024 * 1024,
    }
    if COOKIES:
        opts["cookiefile"] = COOKIES
    if kind == "mp3":
        opts["format"] = "bestaudio/best"
        opts["postprocessors"] = [{"key": "FFmpegExtractAudio", "preferredcodec": "mp3",
                                   "preferredquality": "192"}]
    else:
        h = int(kind)
        # mp4 + m4a, чтобы видео проигрывалось прямо в Telegram
        opts["format"] = (f"bv*[height<={h}][ext=mp4]+ba[ext=m4a]/"
                          f"b[height<={h}][ext=mp4]/bv*[height<={h}]+ba/b[height<={h}]/b")
        opts["merge_output_format"] = "mp4"
    return opts


def download(url: str, kind: str, folder: str) -> tuple[Path, dict]:
    with yt_dlp.YoutubeDL(ydl_opts(kind, folder)) as ydl:
        info = ydl.extract_info(url, download=True)
    files = [p for p in Path(folder).iterdir() if p.is_file()]
    if not files:
        raise RuntimeError("too_big")   # yt-dlp пропускает файлы больше max_filesize
    return max(files, key=lambda p: p.stat().st_size), info


def explain(e: Exception) -> str:
    t = str(e)
    if "too_big" in t or "max_filesize" in t or "larger than max" in t:
        return f"Файл больше {MAX_MB} МБ — Telegram не даст отправить. Попробуй качество пониже или MP3."
    if "not a bot" in t or "Sign in" in t:
        return "YouTube просит подтвердить, что я не бот. Владельцу бота нужно добавить cookies."
    if "Private video" in t or "members-only" in t:
        return "Это закрытое видео, скачать его нельзя."
    if "age" in t.lower() and "confirm" in t.lower():
        return "Видео 18+, без входа в аккаунт его не скачать."
    if "live" in t.lower():
        return "Прямые трансляции не скачиваю — дождись, когда эфир закончится."
    return "Не получилось скачать это видео 😕"


@dp.message(CommandStart())
async def start(m: Message):
    await m.answer("Привет! Пришли ссылку на видео с YouTube (или Shorts), "
                   "и я скачаю его в нужном качестве или как MP3 🎬")


@dp.message(F.text.regexp(YT_RE))
async def got_link(m: Message):
    url = YT_RE.search(m.text).group(0)
    key = uuid.uuid4().hex[:10]
    links[key] = url
    if len(links) > 5000:                       # не даём словарю расти бесконечно
        for k in list(links)[:1000]:
            links.pop(k, None)
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=v, callback_data=f"{k}|{key}") for k, v in QUALITIES.items()]
    ])
    await m.answer("Выбери качество:", reply_markup=kb)


@dp.message(F.text)
async def other(m: Message):
    await m.answer("Это не похоже на ссылку YouTube. Пришли ссылку вида https://youtu.be/…")


@dp.callback_query(F.data.contains("|"))
async def choose(c: CallbackQuery, bot: Bot):
    kind, key = c.data.split("|", 1)
    url = links.get(key)
    if not url or kind not in QUALITIES:
        await c.answer("Ссылка устарела, пришли её ещё раз", show_alert=True)
        return
    uid = c.from_user.id
    if uid in busy:
        await c.answer("Подожди, предыдущее видео ещё качается ⏳", show_alert=True)
        return
    busy.add(uid)
    await c.answer()
    status = await c.message.edit_text(f"⏳ Качаю ({QUALITIES[kind]})…")
    folder = tempfile.mkdtemp(prefix="yt_")
    try:
        async with sem:
            path, info = await asyncio.to_thread(download, url, kind, folder)
        if path.stat().st_size > MAX_MB * 1024 * 1024:
            raise RuntimeError("too_big")
        await status.edit_text("📤 Отправляю…")
        title = (info.get("title") or "")[:200]
        file = FSInputFile(path)
        if kind == "mp3":
            await bot.send_audio(c.message.chat.id, file, title=title,
                                 performer=info.get("uploader"), duration=info.get("duration"))
        else:
            await bot.send_video(c.message.chat.id, file, caption=title, supports_streaming=True,
                                 duration=info.get("duration"), width=info.get("width"),
                                 height=info.get("height"))
        await status.delete()
    except Exception as e:
        logging.warning("download failed %s: %s", url, e)
        await status.edit_text(explain(e))
    finally:
        busy.discard(uid)
        shutil.rmtree(folder, ignore_errors=True)


async def main():
    session = AiohttpSession(api=TelegramAPIServer.from_base(API_URL, is_local=True)) if API_URL else None
    bot = Bot(TOKEN, session=session) if session else Bot(TOKEN)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
