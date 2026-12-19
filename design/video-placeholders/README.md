# Видео-заглушки FindSport

Отдельная папка со всеми демонстрационными видео, которые используются на сайте
в карточках мероприятий. Источник списка — массив `VIDEO_URLS` в
`src/main/java/by/findsport/tools/SyntheticDataGenerator.java`: генератор добавляет
их как `EventMedia(MediaType.VIDEO_LINK)` для демонстрационных карточек.

| Файл | Исходная ссылка на сайте | Провайдер / автор | Название | Длительность | Формат |
|---|---|---|---|---|---|
| `01-big-buck-bunny.mp4` | `https://www.youtube.com/watch?v=aqz-KE-bpKQ` | YouTube / Blender | Big Buck Bunny 60fps 4K — Official Blender Foundation Short Film | 10:35 | MP4, 640×360, H.264 + AAC |
| `02-me-at-the-zoo.mp4` | `https://www.youtube.com/watch?v=jNQXAC9IVRw` | YouTube / jawed | Me at the zoo | 0:19 | MP4, 320×240, H.264 + AAC |
| `03-placeholder-video.mp4` | `https://www.youtube.com/watch?v=ScMzIvxBSi4` | YouTube / BenMarquezTX | Placeholder Video | 1:34 | MP4, 640×360, H.264 + AAC |
| `04-vimeo-player-preview.jpg` | `https://vimeo.com/76979871` | Vimeo | The New Vimeo Player (You Know, For Videos) | 1:02 | Только постер: видео защищено DRM (Widevine / Fairplay / PlayReady) и недоступно для скачивания |

Рядом с каждым видео лежит его превью `*-preview.jpg`. Открыть папку как
локальную галерею можно через `index.html` (файлы воспроизводятся прямо в
браузере; для Vimeo показывается постер и ссылка на онлайн-просмотр).

Примечания:

- Видео Big Buck Bunny распространяется Blender Foundation по лицензии Creative
  Commons Attribution 3.0; остальные ролики — публичные демонстрационные ссылки
  их авторов. Файлы собраны исключительно для локального показа проекта FindSport.
- `03-placeholder-video.mp4` перекодировано в H.264 для совместимости; при
  выгрузке аудиопоток исходника был недоступен, поэтому дорожка заменена тишиной.
- Для Vimeo-ролика `https://player.vimeo.com/video/76979871` плеер Vimeo отдаёт
  только DRM-потоки, поэтому в папке хранится постер и ссылка; на сайте ролик
  по-прежнему встраивается через `iframe`.
