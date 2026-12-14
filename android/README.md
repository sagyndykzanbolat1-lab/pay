# Учёт магазина — Android (APK)

Приложение = `../shopapp/index.html` внутри WebView. Работает без интернета, данные хранятся на телефоне.

Готовый файл: `release/uchet-magazina.apk`.

## Сборка
Нужны Java 17+ и Android SDK (platform 34, build-tools 35):
```
ANDROID_HOME=/путь/к/sdk ./build.sh
```
Результат: `build/uchet-magazina.apk`.

## Ключ подписи
`keystore/release.jks` (в git не кладётся). Хранить! Обновление ставится поверх старой версии
только если подписано тем же ключом. Без него покупателю придётся удалить приложение — и данные пропадут.
Для новой версии увеличить `android:versionCode` в `AndroidManifest.xml`.
