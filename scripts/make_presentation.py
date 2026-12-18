# -*- coding: utf-8 -*-
"""Сборка презентации FindSport по итогам недель 1-9 и ревизии production-ready (pptx)."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION

REPO = r'C:\Users\Roman\СПО\FindSport'
SHOTS = os.path.join(REPO, 'design', 'screenshots', 'final')
OUT = os.path.join(REPO, 'documentation', 'FindSport_Report_Weeks_1-9.pptx')

INK = RGBColor(0x0B, 0x15, 0x26)
INK2 = RGBColor(0x1D, 0x2A, 0x3F)
PRIMARY = RGBColor(0x1B, 0x4D, 0xE4)
GREEN = RGBColor(0x0E, 0x7C, 0x5A)
AMBER = RGBColor(0xB5, 0x47, 0x08)
RED = RGBColor(0xB4, 0x23, 0x18)
MUTED = RGBColor(0x56, 0x61, 0x73)
MUTED2 = RGBColor(0x66, 0x73, 0x8A)
LINE = RGBColor(0xE2, 0xE8, 0xF0)
BG = RGBColor(0xF4, 0xF7, 0xFB)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
NAVY = RGBColor(0x16, 0x24, 0x4A)

FONT = 'Segoe UI'
W, H = Inches(13.333), Inches(7.5)
MARGIN = Inches(0.62)
CONTENT_W = W - 2 * MARGIN

prs = Presentation()
prs.slide_width, prs.slide_height = W, H
BLANK = prs.slide_layouts[6]

page_no = 0


def slide(title, kicker=None, dark=False):
    global page_no
    page_no += 1
    s = prs.slides.add_slide(BLANK)
    bg = s.background.fill
    bg.solid()
    bg.fore_color.rgb = NAVY if dark else BG
    if kicker:
        box = s.shapes.add_textbox(MARGIN, Inches(0.34), CONTENT_W, Inches(0.26))
        tf = box.text_frame
        tf.text = kicker
        tf.paragraphs[0].runs[0].font.size = Pt(12)
        tf.paragraphs[0].runs[0].font.bold = True
        tf.paragraphs[0].runs[0].font.color.rgb = PRIMARY if not dark else RGBColor(0x9F, 0xB2, 0xD4)
        tf.paragraphs[0].runs[0].font.name = FONT
    box = s.shapes.add_textbox(MARGIN, Inches(0.58), CONTENT_W, Inches(0.62))
    tf = box.text_frame
    tf.text = title
    run = tf.paragraphs[0].runs[0]
    run.font.size = Pt(30)
    run.font.bold = True
    run.font.color.rgb = WHITE if dark else INK
    run.font.name = FONT
    line = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, MARGIN, Inches(1.18), Inches(0.9), Pt(3.5))
    line.fill.solid()
    line.fill.fore_color.rgb = PRIMARY
    line.line.fill.background()
    line.shadow.inherit = False
    footer = s.shapes.add_textbox(MARGIN, Inches(7.02), CONTENT_W, Inches(0.28))
    tf = footer.text_frame
    tf.text = 'FindSport · отчёт по неделям 1–9 · 12.10–12.12.2026 · ревизия production-ready 19.12.2026'
    tf.paragraphs[0].runs[0].font.size = Pt(9)
    tf.paragraphs[0].runs[0].font.color.rgb = MUTED2
    tf.paragraphs[0].runs[0].font.name = FONT
    num = s.shapes.add_textbox(W - Inches(1.2), Inches(7.02), Inches(0.58), Inches(0.28))
    tf = num.text_frame
    tf.text = str(page_no)
    tf.paragraphs[0].alignment = PP_ALIGN.RIGHT
    tf.paragraphs[0].runs[0].font.size = Pt(9)
    tf.paragraphs[0].runs[0].font.color.rgb = MUTED2
    tf.paragraphs[0].runs[0].font.name = FONT
    return s


def card(s, x, y, w, h, fill=WHITE, line=LINE, radius=True):
    sh = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE, x, y, w, h)
    sh.adjustments[0] = 0.045
    sh.fill.solid()
    sh.fill.fore_color.rgb = fill
    if line is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = line
        sh.line.width = Pt(1)
    sh.shadow.inherit = False
    return sh


def text(s, x, y, w, h, lines, size=16, color=INK2, bold=False, gap=6, align=PP_ALIGN.LEFT):
    box = s.shapes.add_textbox(x, y, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    for index, line in enumerate(lines):
        p = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        if isinstance(line, tuple):
            content, opts = line
        else:
            content, opts = line, {}
        p.text = content
        p.alignment = opts.get('align', align)
        p.space_after = Pt(opts.get('gap', gap))
        run = p.runs[0]
        run.font.size = Pt(opts.get('size', size))
        run.font.bold = opts.get('bold', bold)
        run.font.color.rgb = opts.get('color', color)
        run.font.name = FONT
    return box


def kpi(s, x, y, w, h, value, label, note=None, accent=PRIMARY, dark=False):
    c = card(s, x, y, w, h, fill=(NAVY if accent is None and dark else (WHITE if not dark else NAVY)),
             line=(None if (dark and accent is None) else LINE))
    if dark:
        c.fill.solid()
        c.fill.fore_color.rgb = NAVY
        c.line.fill.background()
    pad = Inches(0.24)
    text(s, x + pad, y + Inches(0.14), w - 2 * pad, Inches(0.24),
         [(label.upper(), {'size': 10.5, 'bold': True, 'color': MUTED2 if not dark else RGBColor(0x9F, 0xB2, 0xD4)})])
    text(s, x + pad, y + Inches(0.38), w - 2 * pad, Inches(0.5),
         [(value, {'size': 28, 'bold': True, 'color': accent if accent else WHITE})])
    if note:
        text(s, x + pad, y + Inches(0.9), w - 2 * pad, Inches(0.55),
             [(note, {'size': 10.5, 'color': MUTED if not dark else RGBColor(0x9F, 0xB2, 0xD4)})])


def bullets(s, x, y, w, h, items, size=15, color=INK2):
    box = s.shapes.add_textbox(x, y, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    for index, item in enumerate(items):
        p = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        p.text = '•  ' + item
        p.space_after = Pt(9)
        run = p.runs[0]
        run.font.size = Pt(size)
        run.font.color.rgb = color
        run.font.name = FONT
    return box


def table(s, x, y, w, h, data, widths, header_size=12, body_size=12, aligns=None, row_h=Inches(0.32),
          first_col_bold=False):
    shape = s.shapes.add_table(len(data), len(data[0]), x, y, w, h)
    tbl = shape.table
    for index, col in enumerate(widths):
        tbl.columns[index].width = col
    for r, row in enumerate(data):
        tbl.rows[r].height = row_h
        for c, value in enumerate(row):
            cell = tbl.cell(r, c)
            cell.text = str(value)
            cell.margin_left = Inches(0.08)
            cell.margin_right = Inches(0.08)
            cell.margin_top = Inches(0.03)
            cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if r == 0:
                cell.fill.fore_color.rgb = INK
            else:
                cell.fill.fore_color.rgb = WHITE if r % 2 else RGBColor(0xF8, 0xFA, 0xFD)
            p = cell.text_frame.paragraphs[0]
            p.alignment = (aligns[c] if aligns else PP_ALIGN.LEFT)
            if not p.runs:
                p.add_run()
                p.runs[0].text = str(value)
            run = p.runs[0]
            run.font.size = Pt(header_size if r == 0 else body_size)
            run.font.bold = (r == 0) or (first_col_bold and c == 0)
            run.font.color.rgb = WHITE if r == 0 else INK2
            run.font.name = FONT
    return tbl


def picture(s, path, x, y, w, h):
    from PIL import Image
    iw, ih = Image.open(path).size
    ratio = iw / ih
    box_ratio = w / h
    if ratio >= box_ratio:
        pw, ph = w, int(w / ratio)
    else:
        ph, pw = h, int(h * ratio)
    px = x + int((w - pw) / 2)
    py = y + int((h - ph) / 2)
    frame = card(s, px - Inches(0.06), py - Inches(0.06), pw + Inches(0.12), ph + Inches(0.12), fill=WHITE)
    s.shapes.add_picture(path, px, py, pw, ph)
    return frame


def two_shots(title, kicker, left_file, left_cap, right_file, right_cap, note=None):
    s = slide(title, kicker)
    pic_w, pic_h = Inches(5.86), Inches(3.4)
    left_x = MARGIN
    right_x = MARGIN + Inches(6.23)
    picture(s, os.path.join(SHOTS, left_file), left_x, Inches(1.5), pic_w, pic_h)
    picture(s, os.path.join(SHOTS, right_file), right_x, Inches(1.5), pic_w, pic_h)
    text(s, left_x, Inches(5.1), pic_w, Inches(1.1),
         [(left_cap, {'size': 13.5, 'color': INK2})])
    text(s, right_x, Inches(5.1), pic_w, Inches(1.1),
         [(right_cap, {'size': 13.5, 'color': INK2})])
    if note:
        card(s, MARGIN, Inches(6.22), CONTENT_W, Inches(0.58), fill=WHITE)
        text(s, MARGIN + Inches(0.22), Inches(6.34), CONTENT_W - Inches(0.44), Inches(0.36),
             [(note, {'size': 12.5, 'color': MUTED})])
    return s


# ============================ 1. Титул ============================
s = prs.slides.add_slide(BLANK)
bg = s.background.fill
bg.solid()
bg.fore_color.rgb = NAVY
mark = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, MARGIN, Inches(0.55), Inches(0.62), Inches(0.62))
mark.adjustments[0] = 0.22
mark.fill.solid()
mark.fill.fore_color.rgb = PRIMARY
mark.line.fill.background()
mark.shadow.inherit = False
text(s, MARGIN, Inches(0.63), Inches(0.62), Inches(0.45),
     [('F.', {'size': 22, 'bold': True, 'color': WHITE, 'align': PP_ALIGN.CENTER})])
text(s, MARGIN + Inches(0.78), Inches(0.6), Inches(5), Inches(0.4),
     [('FindSport', {'size': 22, 'bold': True, 'color': WHITE})])
text(s, MARGIN, Inches(2.15), Inches(11), Inches(1.35),
     [('Отчёт по проекту FindSport', {'size': 46, 'bold': True, 'color': WHITE}),
      ('Веб-платформа поиска спортивных мероприятий, организаций и тренеров в Республике Беларусь',
       {'size': 19, 'color': RGBColor(0x9F, 0xB2, 0xD4), 'gap': 0})])
band = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, MARGIN, Inches(3.7), Inches(1.4), Pt(4))
band.fill.solid()
band.fill.fore_color.rgb = PRIMARY
band.line.fill.background()
band.shadow.inherit = False
text(s, MARGIN, Inches(4.02), Inches(11), Inches(0.95),
     [('Недели 1–9 · 12 октября — 12 декабря 2026 · ревизия production-ready 19.12.2026',
       {'size': 17, 'bold': True, 'color': WHITE}),
      ('Команда: PM · QA · Java Developer · React SPA · релиз v1.0.0 · ветка feature/production-review',
       {'size': 13, 'color': RGBColor(0x9F, 0xB2, 0xD4), 'gap': 0})])
for i, (v, l) in enumerate([('13', 'миграций Flyway (V1–V13)'), ('128', 'автотестов бэкенда'),
                            ('20', 'тестов фронтенда'), ('0', 'открытых дефектов')]):
    x = MARGIN + i * Inches(3.05)
    card(s, x, Inches(5.25), Inches(2.75), Inches(1.1), fill=RGBColor(0x1E, 0x2E, 0x5A), line=None)
    text(s, x + Inches(0.22), Inches(5.38), Inches(2.4), Inches(0.45),
         [(v, {'size': 26, 'bold': True, 'color': WHITE})])
    text(s, x + Inches(0.22), Inches(5.86), Inches(2.4), Inches(0.32),
         [(l, {'size': 11, 'color': RGBColor(0x9F, 0xB2, 0xD4)})])

# Титульный слайд — номер 1, чтобы номера на остальных совпадали с фактическими.
page_no = 1

# ============================ 2. Что реализовано ============================
s = slide('Что реализовано', 'Функциональные блоки платформы')
left = [
    'Кабинеты пользователя, поставщика, модератора и администратора',
    'Каталог с поиском, фасетными фильтрами, сортировками и картой Leaflet/OpenStreetMap',
    'Заявки на мероприятия: подача, лимиты, отмена, подтверждение и отклонение с причиной',
    'Уведомления внутри платформы (SSE) и по электронной почте',
]
right = [
    'Избранное, отзывы с премодерацией и персональные рекомендации',
    'Справочник 150 городов и райцентров РБ с автоподстановкой области и координат',
    'Медиа: JPG/PNG/WebP до 5 МБ, PDF/DOCX до 20 МБ, YouTube/Vimeo/Google Drive',
    'Локализация RU/EN, резервное копирование, health и Prometheus-метрики',
]
bullets(s, MARGIN, Inches(1.45), Inches(6.0), Inches(3.3), left, size=15.5)
bullets(s, MARGIN + Inches(6.2), Inches(1.45), Inches(5.9), Inches(3.3), right, size=15.5)
card(s, MARGIN, Inches(4.85), CONTENT_W, Inches(1.85), fill=WHITE)
text(s, MARGIN + Inches(0.3), Inches(5.05), CONTENT_W - Inches(0.6), Inches(1.5),
     [('Технологическая основа', {'size': 13, 'bold': True, 'color': PRIMARY}),
      ('Java 21 · Spring Boot 3.5 · PostgreSQL 17 · Flyway (13 миграций, V1–V13) · React 19 + TypeScript + Vite + '
       'Tailwind CSS · Radix UI · TanStack Query · Leaflet/OpenStreetMap · Docker Compose',
       {'size': 15, 'color': INK2, 'gap': 0})])

# ============================ 3. Показатели и демо-данные ============================
s = slide('Ключевые показатели и демонстрационные данные', 'Стенд наполнен и проверен на чистой базе')
for i, (v, l, n, c) in enumerate([
        ('150', 'городов и райцентров', 'справочник V13 (GeoNames + RU)', PRIMARY),
        ('120', 'демо-мероприятий', '+ черновик и карточка на модерации', GREEN),
        ('45', 'медиаматериалов', '30 JPEG · 10 видео · 5 PDF', AMBER),
        ('100 %', 'интерфейса RU/EN', '20 тестов фронтенда, 0 ошибок', RED)]):
    kpi(s, MARGIN + i * Inches(3.09), Inches(1.5), Inches(2.85), Inches(1.65), v, l, n, accent=c)
card(s, MARGIN, Inches(3.45), CONTENT_W, Inches(3.15), fill=WHITE)
text(s, MARGIN + Inches(0.35), Inches(3.62), CONTENT_W - Inches(0.7), Inches(0.3),
     [('Что стоит за цифрами', {'size': 14, 'bold': True, 'color': PRIMARY})])
rows = [
    ('Демо-данные по умолчанию', 'SEED_ENABLED=true: стенд наполнен сразу после запуска на любой машине; в промышленной среде — SEED_ENABLED=false'),
    ('Справочник населённых пунктов', 'V13__localities_dictionary.sql: русские названия, область и координаты; выбор только из списка, нормализация «ё/е»'),
    ('Контур Беларуси', 'GADM 4.1 (624 точки) на Java и TypeScript: точка вне страны отклоняется API и не ставится на карте'),
    ('Демо-учётные записи', 'user@findsport.by · moderator@findsport.by · seed-provider-0@example.by · admin@findsport.by'),
]
y = Inches(4.02)
for k, v in rows:
    text(s, MARGIN + Inches(0.35), y, Inches(2.7), Inches(0.32), [(k, {'size': 13, 'bold': True, 'color': INK})])
    text(s, MARGIN + Inches(3.15), y, CONTENT_W - Inches(3.5), Inches(0.5), [(v, {'size': 13, 'color': INK2})])
    y += Inches(0.61)

# ============================ 4. Исправленные дефекты ============================
s = slide('Исправлено в ревизии production-ready', 'Шесть дефектов, найденных и закрытых до передачи')
data = [['Область', 'Что было', 'Что сделано', 'Проверка'],
        ['Регистрация', 'Имя пользователя / название можно было не указывать',
         'Обязательное поле на клиенте и @NotBlank на сервере (422 displayName)',
         'UI + интеграционный тест'],
        ['Контакты', 'Тумблеры «показывать телефон/e-mail» включались без контакта',
         'Тумблеры блокируются и сбрасываются; проверки phonePublicAllowed / emailPublicAllowed',
         'UI + тесты API'],
        ['Заявки', 'Сквозные сценарии заявок не прогонялись в браузере',
         'Подача → отмена → отклонение с причиной → уведомления в ленте и письма Mailpit',
         'Браузер + e-mail'],
        ['Города', 'Свободный ввод и неполный справочник населённых пунктов',
         'V13: 150 городов и райцентров; выбор только из списка, автоподстановка области и координат',
         'UI + API'],
        ['Карта', 'Плашка Leaflet в углу и возможность точки вне Беларуси',
         'attribution отключён, подпись под картой; maxBounds и контур GADM на клиенте и сервере',
         'UI + API'],
        ['Демо-данные', 'Seed выключен, ключи user-email/moderator-email не связывались, нет медиа',
         'Seed включён по умолчанию, ключи исправлены, генерируются фото, видео и PDF',
         'Чистый запуск']]
table(s, MARGIN, Inches(1.42), CONTENT_W, Inches(4.95), data,
      [Inches(1.55), Inches(3.2), Inches(5.05), Inches(2.293)],
      header_size=11.5, body_size=10.3, first_col_bold=True, row_h=Inches(0.66))
text(s, MARGIN, Inches(6.52), CONTENT_W, Inches(0.4),
     [('Дополнительно: нормализация «ё/е» в Combobox и ReferenceResolver, клубы и школы в демо-наборе — организации, '
       'документация и скрипты запуска синхронизированы.', {'size': 11.5, 'color': MUTED})])

# ============================ 5. Главная и каталог ============================
two_shots('Новый SPA: главная и каталог', 'React 19 · TypeScript · Vite · Tailwind CSS · Radix UI',
          '01-home.png', 'Главная: быстрый поиск по тексту, виду спорта, области и дате, популярные виды спорта и рекомендации.',
          '02-catalog.png', 'Каталог: фасетные фильтры со счётчиками, карточки событий, организаций и тренеров, сортировка и URL-синхронизация.',
          'Адаптивная вёрстка проверена на 1600×900 и 390×844: мобильное меню-шторка, одноколоночные формы и карточки.')

# ============================ 6. Карточка мероприятия ============================
two_shots('Карточка мероприятия: фото, видео и документы', 'Демонстрационные медиа на 20 опубликованных карточках',
          '03-event.png', 'Галерея постеров, ключевые параметры, тарифы в BYN, свободные места и форма заявки.',
          '04-event-media.png', 'Встроенное видео YouTube/Vimeo/Google Drive, документы PDF/DOCX и мини-карта площадки.',
          'Ограничения: JPG/PNG/WebP до 5 МБ с очисткой EXIF; PDF/DOCX до 20 МБ с запретом VBA-макросов.')

# ============================ 7. Карта и справочник ============================
two_shots('Карта и справочник населённых пунктов', 'Leaflet + OpenStreetMap · 150 городов и райцентров РБ',
          '05-map.png', 'Кластеризация меток, поиск в видимой области (bbox), фильтры каталога и подпись источников под картой вместо плашки.',
          '08-city-dictionary.png', 'Ввод населённого пункта только из справочника: поиск по RU/EN, подсказка области и автоподстановка координат.',
          'Валидация адреса и координат дублируется на сервере: ReferenceResolver и BelarusOutline (GADM 4.1).')

# ============================ 8. Заявки и модерация ============================
two_shots('Кабинеты поставщика и модератора', 'Заявки участников и премодерация изменений',
          '09-provider-bookings.png', 'Заявки участников: статусы, контакты, подтверждение и отклонение с обязательной причиной.',
          '10-moderation.png', 'Модерация: очередь карточек, автоматические проверки и Diff «было → стало» с расшифровкой справочников.',
          'Сквозной сценарий заявки проверен в браузере: подача → отмена пользователем → отклонение организатором → уведомления и письма.')

# ============================ 9. Админ-панель и уведомления ============================
two_shots('Администрирование и личный кабинет', 'Показатели, реестры, настройки и лента уведомлений',
          '11-admin.png', 'Админ-панель: KPI, графики Recharts, реестры заявок и отзывов, экспорт CSV, справочники, настройки и MFA.',
          '13-account-notifications.png', 'Личный кабинет: лента уведомлений о статусах заявок, решениях модератора и изменениях мероприятий.',
          'Экспорт CSV начинается с UTF-8 BOM и защищён от CSV-инъекций; настройки платформы применяются без перезапуска.')

# ============================ 10. Архитектура и качество ============================
s = slide('Архитектура и качество', 'Проверяемая сборка на реальном PostgreSQL 17')
for i, (v, l, n, c) in enumerate([
        ('128 / 128', 'тестов бэкенда', 'JUnit 5 + Testcontainers, 0 падений', GREEN),
        ('20 / 20', 'тестов фронтенда', 'Vitest + React Testing Library', PRIMARY),
        ('13', 'миграций Flyway', 'V1–V13, ddl-auto: validate', AMBER),
        ('0', 'нарушений Checkstyle', 'JaCoCo ~90 % строк, ESLint + tsc', RED)]):
    kpi(s, MARGIN + i * Inches(3.09), Inches(1.45), Inches(2.85), Inches(1.55), v, l, n, accent=c)
card(s, MARGIN, Inches(3.2), CONTENT_W, Inches(3.45), fill=WHITE)
data = [['Слой', 'Реализация'],
        ['Backend', 'Java 21 · Spring Boot 3.5 · Spring Security 6 · Spring Session JDBC · JPA + Specifications · MapStruct · Bucket4j + Caffeine · Flyway · Thymeleaf · Springdoc OpenAPI 3'],
        ['Frontend', 'React 19 · TypeScript 5 · Vite 6 · Tailwind CSS v4 · Radix UI · TanStack Query · React Router v7 · Leaflet/OSM · Recharts · i18next (RU/EN) · Sonner'],
        ['Данные и медиа', 'PostgreSQL 17 (pg_trgm, tsvector, нормализация «ё/е») · JPG/PNG/WebP ≤ 5 МБ с очисткой EXIF · PDF/DOCX ≤ 20 МБ без VBA-макросов · YouTube/Vimeo/Google Drive'],
        ['Безопасность и эксплуатация', 'BCrypt · CSRF · CSP и защитные заголовки · MFA TOTP (AES-256-GCM, QR, резервные коды) · rate limiting · health/Prometheus · backup/restore'],
        ['CI/CD и проверки', 'GitHub Actions: frontend + backend + Docker build · Testcontainers PostgreSQL 17 · Checkstyle · JaCoCo · k6 нагрузочный профиль']]
table(s, MARGIN + Inches(0.12), Inches(3.32), CONTENT_W - Inches(0.24), Inches(3.2), data,
      [Inches(2.15), Inches(9.7)], header_size=11, body_size=10.2, first_col_bold=True, row_h=Inches(0.58))

# ============================ 11. Проверка ключевых требований ============================
s = slide('Проверка ключевых требований', 'Что подтверждено в ходе ревизии production-ready')
data = [['Требование ТЗ', 'Проверка', 'Результат'],
        ['4.2.2 Регистрация и e-mail', 'Обязательное имя, подтверждение по ссылке из письма, блокировка после 5 неудачных попыток', 'Соответствует'],
        ['4.2.6 · 4.4.6 Адрес и город', 'Город только из справочника V13, автоподстановка области и координат, нормализация «ё/е»', 'Соответствует'],
        ['4.2.9–4.2.11 Заявки', 'Подача, лимит мест, отмена, подтверждение и отклонение с причиной, уведомления в ленте и на e-mail', 'Соответствует'],
        ['4.1.7 Медиа', 'JPG/PNG/WebP ≤ 5 МБ с очисткой EXIF, PDF/DOCX ≤ 20 МБ без макросов, видео YouTube/Vimeo/Google Drive', 'Соответствует'],
        ['4.7.10 Карта', 'Leaflet/OpenStreetMap, кластеризация, bbox-поиск, без плашки атрибуции, точка только в пределах Беларуси', 'Соответствует'],
        ['4.5 Администрирование', 'KPI, реестры, CSV с BOM и защитой от инъекций, справочники, настройки платформы, MFA', 'Соответствует'],
        ['4.12–4.13 Эксплуатация и безопасность', 'Health/Prometheus, backup/restore, роли и сессии, CSRF, CSP, rate limiting, MFA', 'Соответствует'],
        ['4.1.6 Локализация', 'RU/EN: интерфейс, ошибки API, письма и уведомления; ё/е-нормализация поиска и справочника', 'Соответствует']]
table(s, MARGIN, Inches(1.42), CONTENT_W, Inches(4.2), data,
      [Inches(2.75), Inches(7.1), Inches(2.243)],
      header_size=11, body_size=10.2, first_col_bold=True, row_h=Inches(0.46))
card(s, MARGIN, Inches(5.82), CONTENT_W, Inches(0.85), fill=NAVY, line=None)
text(s, MARGIN + Inches(0.3), Inches(5.96), CONTENT_W - Inches(0.6), Inches(0.6),
     [('Итог проверок: 128 / 128 тестов бэкенда, 20 / 20 тестов фронтенда, 15 UI-проверок и 7 проверок заявок в Chromium — '
       'все пройдены, открытых блокирующих дефектов нет.',
       {'size': 13.5, 'color': WHITE})])

# ============================ 12. Узкие места ============================
s = slide('Узкие места и решения', 'Что мешало демонстрации и надёжности — и как это закрыто')
data = [['Узкое место', 'Как проявилось', 'Что сделано', 'Риск'],
        ['Демо-данные не видны на стенде', 'SEED_ENABLED=false; ключи user-email/moderator-email не связывались с конфигурацией',
         'Seed включён по умолчанию, ключи исправлены, генератор создаёт фото, видео и PDF', 'Низкий'],
        ['Свободный ввод города и координаты вне РБ', '«Мухосранск» и точка в Литве принимались API',
         'Справочник V13, ReferenceResolver, контур GADM 4.1 на Java и TypeScript, maxBounds карты', 'Низкий'],
        ['Контакты и обязательность имени', 'Тумблеры публикации включались без контакта, имя при регистрации было необязательным',
         '@NotBlank displayName, phonePublicAllowed / emailPublicAllowed, блокировка тумблеров в форме', 'Низкий'],
        ['Заявки не проверялись в браузере', 'Ошибки могли скрываться за интеграционными тестами',
         'Сквозной прогон подачи, отмены, отклонения с причиной, уведомлений и писем в Mailpit', 'Низкий'],
        ['Карта: плашка и выход за пределы', 'Плашка Leaflet в углу, произвольная точка вне страны',
         'attribution отключён, подпись под картой, проверка клика по контуру и серверная валидация', 'Низкий'],
        ['Историческая база без медиа', 'Старая БД не получала постеры и видео после обновления',
         'Генератор дополняет медиа при media.count() == 0; «ё/е» нормализуется в поиске и адресах', 'Низкий']]
table(s, MARGIN, Inches(1.42), CONTENT_W, Inches(4.8), data,
      [Inches(2.55), Inches(3.5), Inches(4.4), Inches(1.643)],
      header_size=11, body_size=10, first_col_bold=True, row_h=Inches(0.64),
      aligns=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER])
text(s, MARGIN, Inches(6.35), CONTENT_W, Inches(0.4),
     [('Регрессионные проверки: ValidationFixesIntegrationTests, SyntheticDataGeneratorTests, сквозные сценарии Chromium и письма Mailpit.',
       {'size': 11.5, 'color': MUTED})])

# ============================ 13. Перспективы ============================
s = slide('Перспективы', 'Что развиваем после передачи')
card(s, MARGIN, Inches(1.45), Inches(6.0), Inches(4.9), fill=WHITE)
text(s, MARGIN + Inches(0.35), Inches(1.7), Inches(5.3), Inches(0.4),
     [('Ближайшие шаги', {'size': 16, 'bold': True, 'color': PRIMARY})])
bullets(s, MARGIN + Inches(0.35), Inches(2.2), Inches(5.3), Inches(4.0),
        ['Токенная схема API и публичный API для мобильных клиентов',
         'Управление справочниками и локализацией в админ-панели',
         'Серии и расписания мероприятий, жалобы и отзывы организаторов',
         'Расширение уведомлений: вложения, дайджесты, push',
         'Аналитика: воронка заявок, популярность видов спорта и локаций'],
        size=15)
card(s, MARGIN + Inches(6.3), Inches(1.45), Inches(5.85), Inches(4.9), fill=WHITE)
text(s, MARGIN + Inches(6.65), Inches(1.7), Inches(5.2), Inches(0.4),
     [('Эксплуатация и развитие', {'size': 16, 'bold': True, 'color': GREEN})])
bullets(s, MARGIN + Inches(6.65), Inches(2.2), Inches(5.2), Inches(4.0),
        ['CI/CD, измерение покрытия кода, проверка 1000 активных сессий',
         'SLO 99,5 %, пороги 5xx и автоматические уведомления ответственным',
         'Онлайн-оплата, внешние календари и интеграции — по договору',
         'Обучение администраторов и промышленный ввод после приёмки',
         'Регламентное обслуживание, измерение RTO/RPO и регулярные учения'],
        size=15)

# ============================ 14. Итог ============================
s = slide('Итог', 'Проект передан в опытную эксплуатацию', dark=True)
for i, (v, l) in enumerate([('13', 'миграций Flyway'), ('128', 'тестов бэкенда'),
                            ('150', 'городов в справочнике'), ('0', 'открытых дефектов')]):
    x = MARGIN + i * Inches(3.09)
    card(s, x, Inches(1.55), Inches(2.85), Inches(1.35), fill=RGBColor(0x1E, 0x2E, 0x5A), line=None)
    text(s, x + Inches(0.25), Inches(1.68), Inches(2.4), Inches(0.5),
         [(v, {'size': 28, 'bold': True, 'color': WHITE})])
    text(s, x + Inches(0.25), Inches(2.22), Inches(2.4), Inches(0.35),
         [(l, {'size': 12, 'color': RGBColor(0x9F, 0xB2, 0xD4)})])
text(s, MARGIN, Inches(3.3), Inches(11.6), Inches(2.6),
     [('Что сделано', {'size': 15, 'bold': True, 'color': RGBColor(0x9F, 0xB2, 0xD4)}),
      ('За 9 недель создана веб-платформа: учётные записи и роли, кабинеты пользователя, поставщика, модератора и '
       'администратора, модерация с Diff-режимом, каталог с поиском и картой, заявки с лимитами и уведомлениями, '
       'избранное, отзывы, рекомендации, локализация RU/EN, справочник 150 городов РБ и демонстрационные медиа.',
       {'size': 16, 'color': WHITE}),
      ('Что дальше', {'size': 15, 'bold': True, 'color': RGBColor(0x9F, 0xB2, 0xD4)}),
      ('Ревизия production-ready закрыла шесть дефектов и подтвердила сквозные сценарии в браузере. Следующие шаги — '
       'обучение администраторов, промышленный ввод, CI/CD и SLO-мониторинг по регламенту ТЗ.',
       {'size': 16, 'color': WHITE})])
text(s, MARGIN, Inches(6.15), Inches(11.6), Inches(0.5),
     [('Документы: documentation/FindSport_Report_Weeks_1-9.pdf · Final_Report_Weeks_1-9.md · Acceptance_Act.md · '
       'User_Guide.md · Admin_Guide.md · Deployment.md · Pitch.md',
       {'size': 12, 'color': RGBColor(0x9F, 0xB2, 0xD4)})])

prs.save(OUT)
print('Презентация сохранена:', OUT, os.path.getsize(OUT), 'байт, слайдов:', len(prs.slides.__iter__.__self__._sldIdLst))
