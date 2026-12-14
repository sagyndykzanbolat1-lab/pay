# Толкай! / Bump Island: тексты для каталогов

Файл для загрузки: `release/bump-web.zip`. Внутри `index.html`, `playgama-bridge.js` и `playgama-bridge-config.json`.
Картинки лежат в `promo/`: иконка 512×512, обложки 800×470, 1920×1080 и 800×1200, скриншоты для компьютера (1920×1080) и телефона (1080×1920).

Жанр: Аркада / Экшен (.io-стиль). Возраст: 0+ (мультяшные шарики, без крови и чатов, без покупок).
Ориентация: любая. Языки: русский и английский.
Соперники в игре — боты (компьютерные игроки). Не пиши в описании, что это онлайн с живыми людьми.

---

## Русский

**Название:** Толкай! Битва на острове

**Коротко (до 100 символов):**
Сталкивай соперников в воду рывком, ешь ягоды и стань самым большим на тонущем острове!

**Описание:**
Толкай! — весёлая аркада про круглых смешариков на острове. Ешь ягоды, расти и сталкивай соперников в воду рывком. Но осторожно: остров тонет, и с каждой секундой места становится меньше!

• Раунды по 2 минуты: быстро, азартно, всегда по-разному
• Рывок — главный приём: разгонись и вытолкни соперника за край
• Большой — сильнее, но медленнее; маленький — быстрый и вёрткий
• Золотые звёзды дают сразу много роста
• 11 соперников с разными характерами: кто-то охотится, кто-то осторожничает
• 16 скинов: рожки, кепки, банты, нимбы, очки и другие
• Управление мышью, клавиатурой или пальцем

**Как играть:**
На компьютере: шарик едет за мышью (или стрелки / WASD), клик или пробел — рывок.
На телефоне: веди пальцем по экрану, кнопка «Рывок» справа внизу.
Ешь ягоды, чтобы расти. Сталкивай соперников в воду рывком и не падай сам. Остров постепенно уменьшается. Побеждает тот, кто к концу раунда самый большой. За раунд дают монеты — на них покупаются скины.

**Теги:** аркада, io, толкалки, шарики, на реакцию, остров, смешные, для детей, весёлые

---

## English

**Title:** Bump Island

**Short description (up to 100 chars):**
Dash into rivals, bump them into the sea and become the biggest on a sinking island!

**Description:**
Bump Island is a funny arcade game about round little blobs on an island. Eat berries, grow bigger and dash into rivals to bump them into the water. But hurry: the island is sinking, and there is less room every second!

• 2-minute rounds: fast, exciting and different every time
• Dash is your main move: build speed and knock rivals over the edge
• Big blobs are strong but slow; small ones are quick and nimble
• Golden stars give a big growth boost
• 11 rivals with different personalities: hunters, cautious ones and berry lovers
• 16 skins: horns, caps, bows, halos, glasses and more
• Mouse, keyboard or touch controls

**How to play:**
Desktop: your blob follows the mouse (or arrows / WASD), click or space to dash.
Mobile: drag anywhere to move, tap the Dash button in the corner.
Eat berries to grow. Dash into rivals to push them into the sea and don't fall yourself. The island keeps shrinking. The biggest blob at the end of the round wins. Earn coins every round and unlock new skins.

**Tags:** arcade, io, bump, push, blobs, island, funny, casual, kids

---

## Что делает игра на портале (для модерации)

- `game_ready` после загрузки (на Яндексе это LoadingAPI.ready).
- `gameplay_started` и `gameplay_stopped` (GameplayAPI): во время раунда, при падении, в меню, на паузе.
- Полноэкранная реклама только между раундами, по кнопке «Ещё раунд». Между показами не меньше 90 секунд; первый показ не раньше чем через 2 минуты.
- Реклама за награду только по кнопкам «▶ Продолжить» (вернуться в раунд после падения, один раз за раунд) и «▶ Удвоить монеты». Награда даётся только после полного просмотра.
- Во время рекламы, на паузе и в скрытой вкладке звук выключается, а игра останавливается.
- Прогресс (монеты, скины, рекорд) хранится через платформу, а на устройстве копия лежит в localStorage.
- Язык выбирается по языку платформы: ru, kk, be, uk, uz → русский, остальные → английский.
- Контекстное меню и выделение отключены. Внешних ссылок, чата и покупок нет.
