# Призма / Prizma: тексты для каталогов

Файл для загрузки: `release/prizma-web.zip`. Внутри `index.html`, `playgama-bridge.js` и `playgama-bridge-config.json`.
Картинки лежат в `promo/`: иконка 512×512, обложки 800×470, 1920×1080 и 800×1200, скриншоты для компьютера (1920×1080) и телефона (1080×1920).

Жанр: головоломки (Puzzle) · Логика. Возраст: 0+ (без насилия, без чатов, без покупок).
Ориентация: любая (портретная на телефоне, альбомная на компьютере).
Языки: русский, английский.

---

## Русский

**Название:** Призма: головоломка со светом

**Коротко (до 100 символов):**
Ставь зеркала и делители, чтобы цветные лучи зажгли все кристаллы. 100 уровней и задача дня.

**Описание:**
Призма — спокойная логическая головоломка про свет. Направляй лучи зеркалами, раздваивай их делителями, смешивай цвета и зажигай кристаллы нужного цвета.

• 100 уровней в пяти главах: Отражение, Разделение, Смешение, Фильтры, Тьма
• У каждого уровня ровно одно решение — его можно найти логикой, без угадывания
• Смешение цветов: красный + синий = розовый, а лишний цвет кристалл не зажжёт
• Цветные фильтры и тёмные кристаллы, которые нельзя освещать
• Новая задача дня для всех игроков и серия дней подряд
• Свободная игра с бесконечными новыми уровнями
• Подсказки, отмена хода и звёзды за прохождение без подсказок

**Как играть:**
Нажми на кружок на поле — там появится зеркало. Нажми ещё раз, и оно повернётся; третий раз — уберёшь его. Внизу выбирай деталь: зеркало или делитель (делитель отражает луч и одновременно пропускает его дальше). Кристалл загорается, когда в него приходит луч ровно его цвета: точки под кристаллом показывают, какие цвета нужны. Тёмные кристаллы освещать нельзя. Уровень пройден, когда горят все кристаллы.

**Теги:** головоломка, логика, свет, лазер, зеркала, цвета, для мозга, спокойная, без интернета

---

## English

**Title:** Prizma: Light Puzzle

**Short description (up to 100 chars):**
Place mirrors and splitters so coloured beams light up every crystal. 100 levels + a daily puzzle.

**Description:**
Prizma is a calm logic puzzle about light. Bend beams with mirrors, split them in two, mix colours and light every crystal in exactly the right colour.

• 100 levels in five chapters: Reflection, Splitting, Mixing, Filters, Darkness
• Every level has exactly one solution, found by logic, not guessing
• Colour mixing: red + blue = pink, and an extra colour won't light a crystal
• Colour filters and dark crystals that must stay unlit
• A new daily puzzle for everyone, with a day streak
• Endless free play with freshly generated levels
• Hints, undo, and stars for solving without hints

**How to play:**
Tap or click a circle on the board to place a mirror. Tap it again to rotate it, a third time to remove it. Pick a piece below: a mirror or a splitter (a splitter both reflects the beam and lets it pass through). A crystal glows when it receives a beam of exactly its colour; the dots under it show which colours it needs. Dark crystals must stay unlit. The level is solved when every crystal glows.

**Tags:** puzzle, logic, light, laser, mirrors, colors, brain, relaxing, casual

---

## Что делает игра на портале (для модерации)

- Вызывает `game_ready`, когда загрузилась; это `LoadingAPI.ready` на Яндексе.
- Отправляет `gameplay_started` и `gameplay_stopped` (GameplayAPI): на уровне, на победе, на паузе.
- Полноэкранная реклама показывается только между уровнями, после кнопки «Дальше», начиная с 4-го уровня. Между показами не меньше 90 секунд; первый показ не раньше чем через 2 минуты.
- Реклама за награду показывается только по кнопке ▶+1 у подсказки, когда подсказки закончились. Подсказка даётся только после полного просмотра.
- Во время рекламы, на паузе и в скрытой вкладке звук выключается.
- Прогресс хранится через платформу (облако Яндекса и т. п.), а на устройстве копия лежит в localStorage.
- Язык выбирается по языку платформы: ru, kk, be, uk, uz → русский, остальные → английский.
- Контекстное меню и выделение текста отключены. Внешних ссылок нет, покупок нет.
