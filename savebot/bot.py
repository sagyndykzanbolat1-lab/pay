"""Бот для скачивания видео (TikTok, YouTube, Instagram, Pinterest, VK, X…) с рекламой и статистикой.

Запуск:
    pip install -r requirements.txt     (и ffmpeg в системе)
    BOT_TOKEN=123:ABC ADMIN_IDS=111111111 python3 bot.py

Переменные:
    BOT_TOKEN   — токен от @BotFather (обязательно)
    ADMIN_IDS   — твой Telegram id (через запятую, если админов несколько). Узнать: @userinfobot
    COOKIES     — cookies.txt (YouTube / Instagram), если сайты просят войти
    MAX_MB      — лимит файла, по умолчанию 50 (лимит обычного Bot API)
    BOT_API_URL — адрес локального Bot API сервера (для файлов до 2 ГБ)
    DB          — файл базы, по умолчанию bot.db

Команды админа: /admin — список.
"""
import asyncio
import json
import logging
import os
import re
import shutil
import sqlite3
import tempfile
import time
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import yt_dlp
from aiogram import Bot, Dispatcher, F
from aiogram.client.session.aiohttp import AiohttpSession
from aiogram.client.telegram import TelegramAPIServer
from aiogram.exceptions import TelegramBadRequest, TelegramForbiddenError, TelegramRetryAfter
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.types import (CallbackQuery, FSInputFile, InlineKeyboardButton,
                           InlineKeyboardMarkup, Message)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

TOKEN = os.environ["BOT_TOKEN"]
ADMINS = {int(x) for x in os.environ.get("ADMIN_IDS", "").replace(" ", "").split(",") if x}
COOKIES = os.environ.get("COOKIES")
MAX_MB = int(os.environ.get("MAX_MB", "50"))
API_URL = os.environ.get("BOT_API_URL")
DB_PATH = os.environ.get("DB", "bot.db")
TZ = ZoneInfo("Asia/Almaty")

URL_RE = re.compile(r"https?://[^\s<>\"']+")
SITES = [  # (название для статистики, кусок адреса)
    ("TikTok", "tiktok.com"), ("YouTube", "youtube.com"), ("YouTube", "youtu.be"),
    ("Instagram", "instagram.com"), ("Pinterest", "pinterest."), ("Pinterest", "pin.it"),
    ("VK", "vk.com"), ("VK", "vkvideo.ru"), ("X", "twitter.com"), ("X", "x.com"),
    ("Likee", "likee."), ("Facebook", "facebook.com"), ("Facebook", "fb.watch"),
    ("Reddit", "reddit.com"), ("Twitch", "twitch.tv"),
]
YT_LONG_RE = re.compile(r"(youtube\.com/(watch|live/)|youtu\.be/)")   # у обычных видео YouTube спрашиваем качество
KINDS = {"best": "Видео", "360": "360p", "720": "720p", "mp3": "🎵 MP3"}

links: dict[str, str] = {}          # короткий id -> ссылка (callback_data ограничена 64 байтами)
busy: set[int] = set()              # у кого сейчас идёт загрузка
sem = asyncio.Semaphore(3)          # одновременных загрузок на весь бот
broadcast_running = False

dp = Dispatcher()


# ---------------------------------------------------------------- база
db = sqlite3.connect(DB_PATH, check_same_thread=False)
db.executescript("""
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT, username TEXT,
    joined INTEGER, last_seen INTEGER, downloads INTEGER DEFAULT 0, blocked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS downloads (ts INTEGER, user_id INTEGER, site TEXT, ok INTEGER);
CREATE TABLE IF NOT EXISTS ad_views (ts INTEGER, user_id INTEGER, ad_id TEXT);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE INDEX IF NOT EXISTS d_ts ON downloads(ts);
CREATE INDEX IF NOT EXISTS a_ad ON ad_views(ad_id);
""")
db.commit()


def q(sql, *args):
    return db.execute(sql, args).fetchall()


def q1(sql, *args):
    r = db.execute(sql, args).fetchone()
    return r[0] if r else None


def setting(key, default=None):
    v = q1("SELECT value FROM settings WHERE key=?", key)
    return json.loads(v) if v else default


def set_setting(key, value):
    if value is None:
        db.execute("DELETE FROM settings WHERE key=?", (key,))
    else:
        db.execute("INSERT OR REPLACE INTO settings VALUES (?,?)", (key, json.dumps(value)))
    db.commit()


def touch_user(u):
    now = int(time.time())
    db.execute("""INSERT INTO users (id, name, username, joined, last_seen) VALUES (?,?,?,?,?)
                  ON CONFLICT(id) DO UPDATE SET name=excluded.name, username=excluded.username,
                  last_seen=excluded.last_seen, blocked=0""",
               (u.id, u.full_name, u.username, now, now))
    db.commit()


def day_start(days_ago=0):
    d = datetime.now(TZ).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days_ago)
    return int(d.timestamp())


def site_of(url):
    for name, part in SITES:
        if part in url:
            return name
    return "Другое"


def is_admin(uid):
    return uid in ADMINS


# ---------------------------------------------------------------- скачивание
def ydl_opts(kind, folder):
    opts = {
        "outtmpl": f"{folder}/%(id)s.%(ext)s",
        "noplaylist": True, "quiet": True, "noprogress": True, "no_warnings": True,
        "max_filesize": MAX_MB * 1024 * 1024,
        "socket_timeout": 30,
    }
    if COOKIES:
        opts["cookiefile"] = COOKIES
    if kind == "mp3":
        opts["format"] = "bestaudio/best"
        opts["postprocessors"] = [{"key": "FFmpegExtractAudio", "preferredcodec": "mp3",
                                   "preferredquality": "192"}]
    else:
        h = {"360": 360, "720": 720}.get(kind, 1080)
        # mp4 + m4a, чтобы видео проигрывалось прямо в Telegram; дальше запасные варианты
        opts["format"] = (f"bv*[height<={h}][ext=mp4]+ba[ext=m4a]/b[height<={h}][ext=mp4]/"
                          f"bv*[height<={h}]+ba/b[height<={h}]/b")
        opts["merge_output_format"] = "mp4"
    return opts


def download(url, kind, folder):
    with yt_dlp.YoutubeDL(ydl_opts(kind, folder)) as ydl:
        info = ydl.extract_info(url, download=True)
    if info.get("_type") == "playlist" and info.get("entries"):
        info = next(e for e in info["entries"] if e)
    files = [p for p in Path(folder).iterdir() if p.is_file() and not p.name.endswith((".part", ".ytdl"))]
    if not files:
        raise RuntimeError("too_big")   # yt-dlp пропускает файлы больше max_filesize
    return max(files, key=lambda p: p.stat().st_size), info


def explain(e, url):
    t = str(e)
    tl = t.lower()
    if "too_big" in t or "max_filesize" in t or "larger than max" in t:
        return f"Файл больше {MAX_MB} МБ — Telegram не даст его отправить. Попробуй качество пониже или MP3."
    if "instagram" in url and ("login" in tl or "rate" in tl or "cookies" in tl):
        return "Instagram не даёт скачать без входа. Попробуй позже 🙏"
    if "not a bot" in t or "sign in" in tl:
        return "Сайт попросил подтвердить, что я не бот. Попробуй позже 🙏"
    if "private" in tl or "members-only" in tl:
        return "Это закрытое видео, скачать его нельзя."
    if "age" in tl and ("confirm" in tl or "restricted" in tl):
        return "Видео 18+, его скачать нельзя."
    if "is live" in tl or "live event" in tl:
        return "Прямые эфиры не скачиваю — дождись, когда эфир закончится."
    if "unsupported url" in tl:
        return "Этот сайт я не умею качать 😕 Пришли ссылку из TikTok, YouTube, Instagram, Pinterest или VK."
    if "no video" in tl or "photo" in tl:
        return "Тут нет видео — похоже, это пост с фотографиями."
    return "Не получилось скачать это видео 😕 Проверь ссылку и попробуй ещё раз."


# ---------------------------------------------------------------- обязательная подписка
async def not_subscribed(bot, uid):
    """Вернёт канал, если пользователь на него не подписан, иначе None."""
    ch = setting("sub")
    if not ch or is_admin(uid):
        return None
    try:
        mem = await bot.get_chat_member(ch, uid)
        if mem.status in ("left", "kicked"):
            return ch
    except Exception as e:      # бот не админ в канале / канал удалён — не мешаем людям качать
        logging.warning("sub check failed for %s: %s", ch, e)
    return None


def sub_kb(ch, key):
    url = f"https://t.me/{ch.lstrip('@')}" if str(ch).startswith("@") else setting("sub_link", "")
    rows = []
    if url:
        rows.append([InlineKeyboardButton(text="📢 Подписаться", url=url)])
    rows.append([InlineKeyboardButton(text="✅ Я подписался", callback_data=f"chk|{key}")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


# ---------------------------------------------------------------- реклама
def active_ad():
    ad = setting("ad")
    if ad and ad["until"] > time.time():
        return ad
    return None


async def show_ad(bot, chat_id, uid):
    ad = active_ad()
    if not ad:
        return
    kb = None
    if ad.get("btn_url"):
        kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text=ad["btn_text"], url=ad["btn_url"])]])
    try:
        await bot.copy_message(chat_id, ad["chat"], ad["msg"], reply_markup=kb)
        if is_admin(uid):       # просмотры админа не считаем
            return
        db.execute("INSERT INTO ad_views VALUES (?,?,?)", (int(time.time()), uid, ad["id"]))
        db.commit()
    except Exception as e:
        logging.warning("ad failed: %s", e)


# ---------------------------------------------------------------- пользователи
@dp.message(CommandStart())
async def start(m: Message):
    touch_user(m.from_user)
    await m.answer("Привет! 👋 Пришли ссылку на видео — я скачаю его без водяного знака.\n\n"
                   "Умею: TikTok, YouTube и Shorts, Instagram Reels, Pinterest, VK, X (Twitter), Likee.\n"
                   "Под каждым видео есть кнопка 🎵 — скачать только звук.")


@dp.message(Command("help"))
async def help_(m: Message):
    await start(m)


@dp.message(F.chat.type == "private", F.text.func(lambda t: bool(URL_RE.search(t))), ~F.text.startswith("/"))
async def got_link(m: Message, bot: Bot):
    touch_user(m.from_user)
    url = URL_RE.search(m.text).group(0)
    key = uuid.uuid4().hex[:10]
    links[key] = url
    if len(links) > 20000:
        for k in list(links)[:5000]:
            links.pop(k, None)
    ch = await not_subscribed(bot, m.from_user.id)
    if ch:
        await m.answer("Чтобы скачивать, подпишись на канал нашего спонсора и нажми «Я подписался» 👇",
                       reply_markup=sub_kb(ch, key))
        return
    await ask_or_download(m.chat.id, m.from_user.id, key, bot)


async def ask_or_download(chat_id, uid, key, bot):
    url = links[key]
    if YT_LONG_RE.search(url):
        kb = InlineKeyboardMarkup(inline_keyboard=[[
            InlineKeyboardButton(text=KINDS[k], callback_data=f"{k}|{key}") for k in ("360", "720", "mp3")]])
        await bot.send_message(chat_id, "Выбери качество:", reply_markup=kb)
    else:
        status = await bot.send_message(chat_id, "⏳ Качаю…")
        await run_download(bot, chat_id, uid, key, "best", status)


@dp.message(F.chat.type == "private", F.text & ~F.text.startswith("/"))
async def other(m: Message):
    touch_user(m.from_user)
    await m.answer("Пришли ссылку на видео, например из TikTok: https://vt.tiktok.com/…")


@dp.callback_query(F.data.startswith("chk|"))
async def check_sub(c: CallbackQuery, bot: Bot):
    key = c.data.split("|", 1)[1]
    if await not_subscribed(bot, c.from_user.id):
        await c.answer("Ты ещё не подписался 🙂", show_alert=True)
        return
    await c.answer("Спасибо! Качаю 👍")
    await c.message.delete()
    if key in links:
        await ask_or_download(c.message.chat.id, c.from_user.id, key, bot)
    else:
        await bot.send_message(c.message.chat.id, "Пришли ссылку ещё раз 🙂")


@dp.callback_query(F.data.contains("|"))
async def choose(c: CallbackQuery, bot: Bot):
    kind, key = c.data.split("|", 1)
    if key not in links or kind not in KINDS:
        await c.answer("Ссылка устарела, пришли её ещё раз", show_alert=True)
        return
    if c.from_user.id in busy:
        await c.answer("Подожди, предыдущее видео ещё качается ⏳", show_alert=True)
        return
    await c.answer()
    if c.message.text == "Выбери качество:":
        status = await c.message.edit_text(f"⏳ Качаю ({KINDS[kind]})…")
    else:   # кнопка 🎵 под уже отправленным видео
        status = await bot.send_message(c.message.chat.id, "⏳ Достаю звук…")
    await run_download(bot, c.message.chat.id, c.from_user.id, key, kind, status)


async def run_download(bot, chat_id, uid, key, kind, status):
    if uid in busy:
        await status.edit_text("Подожди, предыдущее видео ещё качается ⏳")
        return
    busy.add(uid)
    url = links[key]
    site = site_of(url)
    folder = tempfile.mkdtemp(prefix="dl_")
    ok = 0
    try:
        async with sem:
            path, info = await asyncio.to_thread(download, url, kind, folder)
        if path.stat().st_size > MAX_MB * 1024 * 1024:
            raise RuntimeError("too_big")
        await status.edit_text("📤 Отправляю…")
        me = await bot.me()
        caption = f"📥 Скачано через @{me.username}"
        file = FSInputFile(path)
        if kind == "mp3":
            await bot.send_audio(chat_id, file, caption=caption, title=(info.get("title") or "")[:100],
                                 performer=info.get("uploader"), duration=info.get("duration"))
        else:
            kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="🎵 Скачать звук",
                                                                             callback_data=f"mp3|{key}")]])
            await bot.send_video(chat_id, file, caption=caption, supports_streaming=True,
                                 duration=info.get("duration"), width=info.get("width"),
                                 height=info.get("height"), reply_markup=kb)
        await status.delete()
        ok = 1
        db.execute("UPDATE users SET downloads=downloads+1 WHERE id=?", (uid,))
    except Exception as e:
        logging.warning("download failed %s: %s", url, e)
        try:
            await status.edit_text(explain(e, url))
        except TelegramBadRequest:
            pass
    finally:
        busy.discard(uid)
        shutil.rmtree(folder, ignore_errors=True)
        db.execute("INSERT INTO downloads VALUES (?,?,?,?)", (int(time.time()), uid, site, ok))
        db.commit()
    if ok:
        await show_ad(bot, chat_id, uid)


# ---------------------------------------------------------------- админ
ADMIN_HELP = """<b>Команды админа</b>

/stats — статистика (покажи рекламодателю)

<b>Реклама после каждого скачивания</b>
1. Отправь боту рекламный пост (текст или фото с подписью). Начни его со слова «Реклама».
2. Ответь на него командой:
<code>/ad 7</code> — показывать 7 дней
<code>/ad 7 Перейти https://site.kz</code> — то же, с кнопкой-ссылкой
/adinfo — сколько показов и людей у текущей рекламы
/adoff — выключить рекламу

<b>Рассылка всем</b>
Ответь на любое сообщение командой /send (не чаще 1–2 раз в неделю, иначе бота блокируют)

<b>Обязательная подписка</b>
<code>/sub @channel</code> — включить (бот должен быть админом канала)
<code>/sub -100123… https://t.me/+ссылка</code> — для закрытого канала
<code>/sub off</code> — выключить"""


IS_ADMIN = F.from_user.id.func(is_admin)   # админ-команды молча игнорируются для остальных


@dp.message(Command("admin"), IS_ADMIN)
async def admin(m: Message):
    await m.answer(ADMIN_HELP, parse_mode="HTML")


def stats_text():
    now = int(time.time())
    t0, w0, m0 = day_start(0), day_start(6), day_start(29)
    total = q1("SELECT COUNT(*) FROM users")
    alive = q1("SELECT COUNT(*) FROM users WHERE blocked=0")
    lines = [
        "📊 <b>Статистика бота</b>",
        f"👥 Пользователей: <b>{total}</b> (не заблокировали бота: {alive})",
        f"🆕 Новых: сегодня {q1('SELECT COUNT(*) FROM users WHERE joined>=?', t0)}, "
        f"за 7 дней {q1('SELECT COUNT(*) FROM users WHERE joined>=?', w0)}",
        f"🔥 Активных: сегодня {q1('SELECT COUNT(*) FROM users WHERE last_seen>=?', t0)}, "
        f"за 7 дней {q1('SELECT COUNT(*) FROM users WHERE last_seen>=?', w0)}, "
        f"за 30 дней {q1('SELECT COUNT(*) FROM users WHERE last_seen>=?', m0)}",
        f"📥 Скачиваний: сегодня {q1('SELECT COUNT(*) FROM downloads WHERE ok=1 AND ts>=?', t0)}, "
        f"за 7 дней {q1('SELECT COUNT(*) FROM downloads WHERE ok=1 AND ts>=?', w0)}, "
        f"всего {q1('SELECT COUNT(*) FROM downloads WHERE ok=1')}",
    ]
    by_site = q("SELECT site, COUNT(*) c FROM downloads WHERE ok=1 AND ts>=? GROUP BY site ORDER BY c DESC", w0)
    if by_site:
        lines.append("🌐 За 7 дней: " + ", ".join(f"{s} {c}" for s, c in by_site))
    fails = q1("SELECT COUNT(*) FROM downloads WHERE ok=0 AND ts>=?", t0)
    if fails:
        lines.append(f"⚠️ Ошибок скачивания сегодня: {fails}")
    ad = active_ad()
    if ad:
        lines.append("")
        lines.append(ad_text(ad))
    return "\n".join(lines)


def ad_text(ad):
    views = q1("SELECT COUNT(*) FROM ad_views WHERE ad_id=?", ad["id"])
    people = q1("SELECT COUNT(DISTINCT user_id) FROM ad_views WHERE ad_id=?", ad["id"])
    until = datetime.fromtimestamp(ad["until"], TZ).strftime("%d.%m %H:%M")
    state = "идёт" if ad["until"] > time.time() else "закончилась"
    return f"📢 Реклама ({state}, до {until}): показов <b>{views}</b>, людей <b>{people}</b>"


@dp.message(Command("stats"), IS_ADMIN)
async def stats(m: Message):
    await m.answer(stats_text(), parse_mode="HTML")


@dp.message(Command("ad"), IS_ADMIN)
async def set_ad(m: Message, command: CommandObject):
    src = m.reply_to_message
    if not src:
        await m.answer("Ответь этой командой на рекламный пост. Пример: /ad 7 Перейти https://site.kz")
        return
    parts = (command.args or "").split()
    if not parts or not parts[0].isdigit():
        await m.answer("Укажи, сколько дней показывать: /ad 7")
        return
    days = int(parts[0])
    btn_url = parts[-1] if len(parts) > 1 and parts[-1].startswith(("http://", "https://", "tg://")) else None
    btn_text = " ".join(parts[1:-1]) if btn_url else ""
    if btn_url and not btn_text:
        btn_text = "Перейти"
    ad = {"id": uuid.uuid4().hex[:8], "chat": src.chat.id, "msg": src.message_id,
          "until": int(time.time()) + days * 86400, "btn_text": btn_text, "btn_url": btn_url}
    set_setting("ad", ad)
    body = (src.text or src.caption or "")
    warn = "" if body.lower().lstrip("📢 ").startswith("реклама") else \
        "\n\n⚠️ Пост не начинается со слова «Реклама» — по закону рекламу надо помечать."
    await m.answer(f"✅ Реклама включена на {days} дн. Вот как её увидят люди:{warn}")
    await show_ad(m.bot, m.chat.id, m.from_user.id)


@dp.message(Command("adoff"), IS_ADMIN)
async def ad_off(m: Message):
    ad = setting("ad")
    if ad:
        ad["until"] = int(time.time()) - 1
        set_setting("ad", ad)
        await m.answer("Реклама выключена.\n" + ad_text(ad), parse_mode="HTML")
    else:
        await m.answer("Рекламы нет.")


@dp.message(Command("adinfo"), IS_ADMIN)
async def ad_info(m: Message):
    ad = setting("ad")
    await m.answer(ad_text(ad) if ad else "Рекламы нет.", parse_mode="HTML")


@dp.message(Command("sub"), IS_ADMIN)
async def set_sub(m: Message, command: CommandObject):
    args = (command.args or "").split()
    if not args:
        ch = setting("sub")
        await m.answer(f"Обязательная подписка: {ch or 'выключена'}\nВключить: /sub @channel\nВыключить: /sub off")
        return
    if args[0] == "off":
        set_setting("sub", None)
        set_setting("sub_link", None)
        await m.answer("Обязательная подписка выключена.")
        return
    ch = args[0]
    try:
        me = await m.bot.me()
        mem = await m.bot.get_chat_member(ch, me.id)
        if mem.status not in ("administrator", "creator"):
            raise RuntimeError("not admin")
    except Exception as e:
        logging.warning("sub setup failed for %s: %s", ch, e)
        await m.answer(f"Не могу проверить подписчиков {ch}. Добавь бота в канал админом и повтори.")
        return
    set_setting("sub", ch)
    set_setting("sub_link", args[1] if len(args) > 1 else None)
    await m.answer(f"✅ Обязательная подписка на {ch} включена.")


@dp.message(Command("send"), IS_ADMIN)
async def send_all(m: Message):
    global broadcast_running
    src = m.reply_to_message
    if not src:
        await m.answer("Ответь командой /send на сообщение, которое нужно разослать всем.")
        return
    if broadcast_running:
        await m.answer("Рассылка уже идёт.")
        return
    broadcast_running = True
    ids = [r[0] for r in q("SELECT id FROM users WHERE blocked=0")]
    note = await m.answer(f"📨 Рассылка началась. Получателей: {len(ids)}…")
    asyncio.create_task(broadcast(m.bot, src.chat.id, src.message_id, ids, note))


async def broadcast(bot, from_chat, msg_id, ids, note):
    global broadcast_running
    sent = blocked = failed = 0
    try:
        for i, uid in enumerate(ids, 1):
            for _ in range(3):
                try:
                    await bot.copy_message(uid, from_chat, msg_id)
                    sent += 1
                    break
                except TelegramRetryAfter as e:
                    await asyncio.sleep(e.retry_after + 1)
                except TelegramForbiddenError:
                    blocked += 1
                    db.execute("UPDATE users SET blocked=1 WHERE id=?", (uid,))
                    break
                except Exception:
                    failed += 1
                    break
            await asyncio.sleep(0.05)       # ~20 сообщений в секунду: ниже лимита Telegram
            if i % 500 == 0:
                db.commit()
                try:
                    await note.edit_text(f"📨 Рассылка: {i}/{len(ids)}…")
                except Exception:
                    pass
        db.commit()
        await note.edit_text(f"✅ Рассылка готова.\nДоставлено: {sent}\n"
                             f"Заблокировали бота: {blocked}\nОшибок: {failed}")
    finally:
        broadcast_running = False


# ---------------------------------------------------------------- запуск
async def main():
    if not ADMINS:
        logging.warning("ADMIN_IDS не задан — админ-команды никому не доступны")
    session = AiohttpSession(api=TelegramAPIServer.from_base(API_URL, is_local=True)) if API_URL else None
    bot = Bot(TOKEN, session=session) if session else Bot(TOKEN)
    await bot.delete_webhook(drop_pending_updates=True)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
