# Бот для скачивания видео с YouTube

Пришли боту ссылку на видео или Shorts, выбери 360p / 720p / 1080p или MP3, и он пришлёт файл.

## Запуск

1. Создай бота у [@BotFather](https://t.me/BotFather) и скопируй токен.
2. Установи Python 3.10+ и ffmpeg, затем:
   ```
   pip install -r requirements.txt
   BOT_TOKEN=123456:ABC... python3 bot.py
   ```
   На Windows: `set BOT_TOKEN=123456:ABC...` и потом `python bot.py`.

## Если YouTube пишет «Sign in to confirm you're not a bot»

YouTube часто блокирует серверы (VPS). Тогда:
1. В браузере зайди на youtube.com (лучше с отдельного, не основного аккаунта).
2. Расширением «Get cookies.txt LOCALLY» сохрани cookies в файл `cookies.txt`.
3. Положи файл рядом с ботом и запускай с `COOKIES=cookies.txt`.

Держи `cookies.txt` в секрете и не загружай его на GitHub: это доступ к аккаунту.

## Лимит 50 МБ

Обычный Bot API принимает файлы до 50 МБ. Длинные видео в 720p/1080p в него не влезут:
бот предложит качество пониже или MP3. Чтобы отправлять файлы до 2 ГБ, нужно поднять
[локальный Bot API сервер](https://github.com/tdlib/telegram-bot-api) и запускать с
`BOT_API_URL=http://localhost:8081 MAX_MB=2000`.

## Обновляй yt-dlp

YouTube часто меняется, и старый yt-dlp перестаёт качать. Если всё сломалось, сначала:
```
pip install -U yt-dlp
```
