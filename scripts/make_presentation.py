# -*- coding: utf-8 -*-
"""Сборка презентации FindSport по итогам недель 1-9 (pptx)."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION

REPO = r'C:\Users\Roman\СПО\FindSport'
SHOTS = os.path.join(REPO, 'design', 'screenshots')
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
    tf.text = 'FindSport · отчёт по неделям 1–9 · 12.10–12.12.2026'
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
        if opts.get('bullet', False):
            p.level = 0
            p.text = '•  ' + content
            p.runs[0].font.size = Pt(opts.get('size', size))
            p.runs[0].font.bold = opts.get('bold', bold)
            p.runs[0].font.color.rgb = opts.get('color', color)
            p.runs[0].font.name = FONT
    return box


def kpi(s, x, y, w, h, value, label, note=None, accent=PRIMARY, dark=False):
    c = card(s, x, y, w, h, fill=(NAVY if accent is None and dark else (WHITE if not dark else NAVY)),
             line=(None if (dark and accent is None) else LINE))
    if dark:
        c.fill.solid()
        c.fill.fore_color.rgb = NAVY
        c.line.fill.background()
    pad = Inches(0.24)
    text(s, x + pad, y + Inches(0.16), w - 2 * pad, Inches(0.24),
         [(label.upper(), {'size': 10.5, 'bold': True, 'color': MUTED2 if not dark else RGBColor(0x9F, 0xB2, 0xD4)})])
    text(s, x + pad, y + Inches(0.42), w - 2 * pad, Inches(0.5),
         [(value, {'size': 30, 'bold': True, 'color': accent if accent else WHITE})])
    if note:
        text(s, x + pad, y + Inches(0.95), w - 2 * pad, Inches(0.5),
             [(note, {'size': 11, 'color': MUTED if not dark else RGBColor(0x9F, 0xB2, 0xD4)})])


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


def table(s, x, y, w, h, data, widths, header_size=12, body_size=12, aligns=None, row_h=Inches(0.32)):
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
            cell.margin_top = Inches(0.02)
            cell.margin_bottom = Inches(0.02)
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
            run.font.bold = (r == 0)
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
text(s, MARGIN, Inches(2.25), Inches(11), Inches(1.3),
     [('Отчёт по проекту FindSport', {'size': 46, 'bold': True, 'color': WHITE}),
      ('Веб-платформа поиска спортивных мероприятий в Республике Беларусь',
       {'size': 19, 'color': RGBColor(0x9F, 0xB2, 0xD4), 'gap': 0})])
band = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, MARGIN, Inches(3.72), Inches(1.4), Pt(4))
band.fill.solid()
band.fill.fore_color.rgb = PRIMARY
band.line.fill.background()
band.shadow.inherit = False
text(s, MARGIN, Inches(4.05), Inches(11), Inches(0.9),
     [('Недели 1–9 · 12 октября — 12 декабря 2026', {'size': 17, 'bold': True, 'color': WHITE}),
      ('Команда: PM · QA · Java Developer · ветка feature_task_prototype_week9 · релиз v1.0.0',
       {'size': 13, 'color': RGBColor(0x9F, 0xB2, 0xD4), 'gap': 0})])
for i, (v, l) in enumerate([('171', 'задач закрыто'), ('117', 'автотестов'), ('92,7 %', 'требований ТЗ'), ('6', 'дефектов исправлено')]):
    x = MARGIN + i * Inches(3.05)
    c = card(s, x, Inches(5.25), Inches(2.75), Inches(1.05), fill=RGBColor(0x1E, 0x2E, 0x5A), line=None)
    text(s, x + Inches(0.22), Inches(5.4), Inches(2.4), Inches(0.45),
         [(v, {'size': 26, 'bold': True, 'color': WHITE})])
    text(s, x + Inches(0.22), Inches(5.87), Inches(2.4), Inches(0.3),
         [(l, {'size': 11.5, 'color': RGBColor(0x9F, 0xB2, 0xD4)})])

# ============================ 2. Что сделано ============================
s = slide('Что реализовано', 'Функциональные блоки платформы')
left = [
    'Кабинеты: пользователя, поставщика, модератора и администратора',
    'Каталог с поиском, фильтрами, сортировками и картой',
    'Заявки на мероприятия: подача, лимиты, отмена, обработка организатором',
    'Уведомления внутри платформы и по электронной почте',
]
right = [
    'Избранное и уведомление об изменениях карточки',
    'Отзывы с модерацией и рекомендации по интересам',
    'Админ-панель: показатели, реестры, экспорт CSV, настройки',
    'Локализация RU/EN, резервное копирование, мониторинг состояния',
]
bullets(s, MARGIN, Inches(1.45), Inches(6.0), Inches(3.2), left, size=16)
bullets(s, MARGIN + Inches(6.2), Inches(1.45), Inches(5.9), Inches(3.2), right, size=16)
band = card(s, MARGIN, Inches(4.85), CONTENT_W, Inches(1.85), fill=WHITE)
text(s, MARGIN + Inches(0.3), Inches(5.05), CONTENT_W - Inches(0.6), Inches(1.5),
     [('Техническая основа', {'size': 13, 'bold': True, 'color': PRIMARY}),
      ('Java 21 · Spring Boot · Spring Security · Spring Data JPA · PostgreSQL 17 (10 миграций Flyway) · '
       'Docker Compose · Swagger / OpenAPI · 83 операции API · 20 страниц интерфейса',
       {'size': 15, 'color': INK2, 'gap': 0})])

# ============================ 3. Показатели ============================
s = slide('Ключевые показатели проекта', 'Итог девяти недель')
kpis = [('100 %', 'выполнено задач', '171 из 171 задач календарного плана', PRIMARY),
        ('117', 'автотестов', 'интеграционные — на реальном PostgreSQL 17', GREEN),
        ('92,7 %', 'требований ТЗ закрыто', '121 выполнено полностью, 32 — частично', AMBER),
        ('6', 'дефектов исправлено', 'открытых блокирующих нет', RED)]
for i, (v, l, n, c) in enumerate(kpis):
    kpi(s, MARGIN + i * Inches(3.09), Inches(1.5), Inches(2.85), Inches(1.55), v, l, n, accent=c)
band = card(s, MARGIN, Inches(3.35), CONTENT_W, Inches(3.2), fill=WHITE)
rows = [('Календарный план', '171 задача за 9 недель (PM — 48, QA — 61, Java Developer — 62)'),
        ('Релизы', '9 feature-веток, 11 содержательных коммитов, тег v1.0.0'),
        ('Схема данных', '10 миграций Flyway, 20 таблиц, версия для оптимистичной блокировки'),
        ('Нагрузка', '2000 запросов при 50 соединениях: p95 — 366 мс, максимум — 610 мс'),
        ('Эксплуатация', 'Резервное копирование и восстановление БД и файлов, health и метрики')]
text(s, MARGIN + Inches(0.35), Inches(3.55), CONTENT_W - Inches(0.7), Inches(0.3),
     [('Что стоит за цифрами', {'size': 14, 'bold': True, 'color': PRIMARY})])
y = Inches(3.95)
for k, v in rows:
    text(s, MARGIN + Inches(0.35), y, Inches(3.0), Inches(0.3), [(k, {'size': 14, 'bold': True, 'color': INK})])
    text(s, MARGIN + Inches(3.45), y, CONTENT_W - Inches(3.9), Inches(0.3), [(v, {'size': 14, 'color': INK2})])
    y += Inches(0.5)

# ============================ 4. Задачи по неделям ============================
s = slide('Выполненные задачи по неделям', 'Календарный план недель 1–9')
data = [['Неделя', 'Период', 'S (XS/S/Low)', 'M (M/Mid)', 'L (L/High)', 'Всего'],
        ['1', '12–18.10', '8', '7', '1', '16'],
        ['2', '19–25.10', '4', '11', '2', '17'],
        ['3', '26.10–01.11', '6', '13', '1', '20'],
        ['4', '02–08.11', '4', '14', '3', '21'],
        ['5', '09–15.11', '4', '14', '3', '21'],
        ['6', '16–22.11', '4', '14', '3', '21'],
        ['7', '23–29.11', '4', '13', '3', '20'],
        ['8', '30.11–06.12', '4', '11', '2', '17'],
        ['9', '07–12.12', '4', '11', '3', '18'],
        ['', 'Итого', '42', '108', '21', '171']]
table(s, MARGIN, Inches(1.45), Inches(7.6), Inches(4.6), data,
      [Inches(0.9), Inches(1.7), Inches(1.3), Inches(1.1), Inches(1.1), Inches(1.0)],
      header_size=12, body_size=12.5,
      aligns=[PP_ALIGN.CENTER, PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER, PP_ALIGN.CENTER, PP_ALIGN.CENTER],
      row_h=Inches(0.36))
card(s, MARGIN + Inches(7.95), Inches(1.45), Inches(4.2), Inches(4.6), fill=WHITE)
bullets(s, MARGIN + Inches(8.2), Inches(1.7), Inches(3.75), Inches(4.2),
        ['Пик — недели 4–6: по 21 задаче (кабинет поставщика, каталог, заявки)',
         'В среднем 19 задач в неделю без отставания от графика',
         'Основной объём — задачи среднего размера: M/Mid — 108',
         'Крупные задачи (L/High — 21): модель данных, авторизация, модерация, поисковый API, заявки, приёмка'],
        size=15)

# ============================ 5. Динамика ============================
s = slide('Динамика выполнения задач', 'Распределение по категориям S / M / L')
chart_data = CategoryChartData()
chart_data.categories = ['Н1', 'Н2', 'Н3', 'Н4', 'Н5', 'Н6', 'Н7', 'Н8', 'Н9']
chart_data.add_series('S (мелкие)', (8, 4, 6, 4, 4, 4, 4, 4, 4))
chart_data.add_series('M (средние)', (7, 11, 13, 14, 14, 14, 13, 11, 11))
chart_data.add_series('L (крупные)', (1, 2, 1, 3, 3, 3, 3, 2, 3))
gf = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, MARGIN, Inches(1.45), Inches(8.4), Inches(4.6),
                        chart_data)
chart = gf.chart
chart.has_title = False
chart.font.size = Pt(12)
chart.font.name = FONT
chart.has_legend = True
chart.legend.position = XL_LEGEND_POSITION.BOTTOM
chart.legend.include_in_layout = False
plot = chart.plots[0]
plot.gap_width = 60
plot.overlap = -10
for series, color in zip(plot.series, (PRIMARY, GREEN, AMBER)):
    series.format.fill.solid()
    series.format.fill.fore_color.rgb = color
    series.format.line.fill.background()
value_axis = chart.value_axis
value_axis.maximum_scale = 16
value_axis.has_major_gridlines = True
card(s, MARGIN + Inches(8.75), Inches(1.45), Inches(3.4), Inches(4.6), fill=WHITE)
text(s, MARGIN + Inches(9.0), Inches(1.7), Inches(2.9), Inches(4.0),
     [('Что видно', {'size': 14, 'bold': True, 'color': PRIMARY}),
      ('Разброс нагрузки между неделями — всего 2,9 п. п.: от 9,4 % до 12,3 % в неделю.',
       {'size': 14.5, 'color': INK2}),
      ('Объём работ растёт к средине проекта и снижается на приёмке и передаче.',
       {'size': 14.5, 'color': INK2}),
      ('Крупные задачи приходятся на ключевые билды: модель данных, модерация, каталог, заявки, приёмка.',
       {'size': 14.5, 'color': INK2})])

# ============================ 6. Соответствие ТЗ ============================
s = slide('Соответствие техническому заданию', 'Проверены все 165 требований ТЗ')
for i, (v, l, n, c) in enumerate([('121', 'реализовано полностью', '73,3 % требований ТЗ', GREEN),
                                    ('32', 'реализовано частично', '19,4 % — есть конкретные недочёты', AMBER),
                                    ('3', 'не реализовано', '1,8 % — технический долг', RED),
                                    ('9', 'вне зоны исполнителя', '5,5 % — договор и внешние системы', MUTED2)]):
    kpi(s, MARGIN + i * Inches(3.09), Inches(1.5), Inches(2.85), Inches(1.6), v, l, n, accent=c)
band = card(s, MARGIN, Inches(3.4), CONTENT_W, Inches(0.85), fill=NAVY, line=None)
text(s, MARGIN + Inches(0.35), Inches(3.58), CONTENT_W - Inches(0.7), Inches(0.5),
     [('В закрытом виде требования закрыты на 92,7 % — 153 из 165. Полностью закрыты все функциональные блоки: '
       'регистрация и права, кабинеты, модерация, каталог, заявки, уведомления, отзывы, рекомендации, админ-панель.',
       {'size': 14.5, 'color': WHITE})])
data = [['Блок ТЗ', 'Всего', 'Реализовано', 'Частично', 'Нет'],
        ['4.2 Функционирование: регистрация, карточки, заявки', '17', '16', '1', '0'],
        ['4.7–4.9 Поиск, рекомендации, мероприятия и избранное', '18', '18', '0', '0'],
        ['4.3 Навигация · 4.6 Структура и страницы', '15', '15', '0', '0'],
        ['4.10 Профили · 4.14 Модерация', '14', '14', '0', '0'],
        ['4.5 Администрирование', '8', '5', '3', '0'],
        ['4.12 Режимы, нагрузка, мониторинг', '9', '2', '5', '2'],
        ['4.13 Информационная безопасность', '14', '11', '3', '0'],
        ['4.1 Система в целом · 4.11 Дизайн', '22', '12', '8', '0'],
        ['5 Наполнение · 6 Разработка · 7 Материалы · 8 Доп. требования', '39', '23', '8', '1'],
        ['3 Цели и автоматизация', '11', '9', '2', '0']]
table(s, MARGIN, Inches(4.4), CONTENT_W, Inches(2.3), data,
      [Inches(6.3), Inches(1.4), Inches(1.7), Inches(1.4), Inches(1.1)],
      header_size=11.5, body_size=11,
      aligns=[PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER, PP_ALIGN.CENTER, PP_ALIGN.CENTER],
      row_h=Inches(0.23))

# ============================ 7. Что не удалось ============================
s = slide('Что не удалось и почему', 'Честный разбор: три открытых требования и зоны риска')
card(s, MARGIN, Inches(1.45), Inches(7.4), Inches(2.5), fill=WHITE)
text(s, MARGIN + Inches(0.3), Inches(1.65), Inches(6.8), Inches(2.1),
     [('Не выполнено — 3 требования', {'size': 14, 'bold': True, 'color': RED}),
      ('п. 4.12.2 — плановые работы с предупреждением пользователей: нет ни механизма обслуживания, ни уведомления.',
       {'size': 14, 'color': INK2}),
      ('п. 4.12.3 — доступность 99,5 % в месяц: не измеряется, есть только health без SLI/SLO.',
       {'size': 14, 'color': INK2}),
      ('п. 8.4 — обучение администраторов (2 недели, 3 раза в неделю): материалы готовы, обучение не проводилось.',
       {'size': 14, 'color': INK2})])
card(s, MARGIN + Inches(7.7), Inches(1.45), Inches(4.45), Inches(2.5), fill=WHITE)
text(s, MARGIN + Inches(8.0), Inches(1.65), Inches(3.9), Inches(2.1),
     [('Вне зоны исполнителя — 9', {'size': 14, 'bold': True, 'color': MUTED}),
      ('Доменное имя, права и промышленный ввод — по договору.',
       {'size': 13.5, 'color': INK2}),
      ('Материалы и брендбук заказчика не передавались.',
       {'size': 13.5, 'color': INK2}),
      ('Внешние интеграции и онлайн-оплата — последующее развитие.',
       {'size': 13.5, 'color': INK2})])
card(s, MARGIN, Inches(4.15), CONTENT_W, Inches(2.5), fill=WHITE)
text(s, MARGIN + Inches(0.3), Inches(4.35), CONTENT_W - Inches(0.6), Inches(2.1),
     [('Закрыто частично — 32 требования: цена решения по сжатому объёму недель 6–9',
       {'size': 14, 'bold': True, 'color': AMBER}),
      ('Эксплуатация: нет регламента обслуживания, 1000 активных сессий не проверены, уведомления об инцидентах не автоматизированы, RTO/RPO не измерены.',
       {'size': 13.5, 'color': INK2}),
      ('Администрирование: справочники только на чтение, нет отдельного управления локализацией.',
       {'size': 13.5, 'color': INK2}),
      ('Качество: аудит WCAG 2.1 AA и автоматический контроль оформления кода не подключены.',
       {'size': 13.5, 'color': INK2}),
      ('Содержание и качество: нет серий мероприятий, наполнение синтетическое, покрытие кода не измеряется, CI/CD не настроен.',
       {'size': 13.5, 'color': INK2})])

# ============================ 8. Команда ============================
s = slide('Как сработала команда', 'Роли, ритм и ресурсы')
card(s, MARGIN, Inches(1.45), Inches(6.0), Inches(2.45), fill=WHITE)
text(s, MARGIN + Inches(0.3), Inches(1.65), Inches(5.4), Inches(2.1),
     [('Роли', {'size': 14, 'bold': True, 'color': PRIMARY}),
      ('PM — план, приоритеты, сверка с ТЗ, фиксация решений.',
       {'size': 14, 'color': INK2}),
      ('QA — критерии приёмки, контрольные примеры, реестр дефектов, протоколы.',
       {'size': 14, 'color': INK2}),
      ('Java Developer — реализация, миграции, тесты, документация, обслуживание.',
       {'size': 14, 'color': INK2})])
card(s, MARGIN + Inches(6.3), Inches(1.45), Inches(5.85), Inches(2.45), fill=WHITE)
text(s, MARGIN + Inches(6.6), Inches(1.65), Inches(5.3), Inches(2.1),
     [('Ритм', {'size': 14, 'bold': True, 'color': PRIMARY}),
      ('Неделя = билд = одна feature-ветка = отчёт и комплект скриншотов.',
       {'size': 14, 'color': INK2}),
      ('9 веток, 11 содержательных коммитов, релиз v1.0.0.',
       {'size': 14, 'color': INK2}),
      ('Порядок: план → миграции → домен → сервисы → API → интерфейс → тесты → скриншоты → отчёт → коммит.',
       {'size': 14, 'color': INK2})])
card(s, MARGIN, Inches(4.1), Inches(6.0), Inches(2.55), fill=WHITE)
text(s, MARGIN + Inches(0.3), Inches(4.3), Inches(5.4), Inches(2.2),
     [('Ресурсы', {'size': 14, 'bold': True, 'color': PRIMARY}),
      ('Docker Desktop и compose: PostgreSQL 17, Mailpit; JDK 21, Maven, IntelliJ.',
       {'size': 13.5, 'color': INK2}),
      ('JUnit 5 и Testcontainers на реальном PostgreSQL, Node.js, Chrome и puppeteer-core, Python и PyMuPDF.',
       {'size': 13.5, 'color': INK2}),
      ('Генератор данных: 2000 мероприятий, 20 поставщиков, демо-пользователь с заявками.',
       {'size': 13.5, 'color': INK2})])
card(s, MARGIN + Inches(6.3), Inches(4.1), Inches(5.85), Inches(2.55), fill=WHITE)
text(s, MARGIN + Inches(6.6), Inches(4.3), Inches(5.3), Inches(2.2),
     [('Чего не хватало', {'size': 14, 'bold': True, 'color': AMBER}),
      ('Таск-трекера: задачи вели в календарном плане и отчётах.',
       {'size': 13.5, 'color': INK2}),
      ('Реального SMTP, нагрузочного инструмента, CI и измерения покрытия.',
       {'size': 13.5, 'color': INK2}),
      ('Дизайн-макетов и материалов заказчика: свои дизайн-система и данные.',
       {'size': 13.5, 'color': INK2})])

# ============================ 9. Узкие места ============================
s = slide('Где оказались узкие места', 'Девять проблем и что с ними сделали')
data = [['Узкое место', 'Как проявилось', 'Что сделано', 'Риск'],
        ['Заявки появились только на 6-й неделе',
         'Одобрение правок пересоздавало предложения и рвало ссылки заявок',
         'Сопоставление по названию и цене, запрет удаления предложения с заявками, регресс-тест', 'Низкий'],
        ['Проверка интерфейса только вручную',
         'Ошибка скрипта панели модерации молча оставляла пустой очередь отзывов',
         'Автоматическая проверка синтаксиса статических страниц scripts/check_static_js.py', 'Низкий'],
        ['Нечем было наполнить демо-данные',
         'Генератор не создавал заявки, избранное и уведомления',
         'Добавлен демо-пользователь, исправлена ошибка с коллекцией предложений', 'Низкий'],
        ['Нет почтового сервиса',
         'Письма не доходят до пользователей, на демо не подтвердить e-mail',
         'Mailpit в разработке, SMTP по инструкции; риск вынесен в протокол приёмки', 'Средний'],
        ['Нет трекера задач',
         'Риск потери контекста между неделями и участниками',
         'План, отчёты и протоколы в репозитории, каждый билд — отдельная ветка', 'Средний'],
        ['Недели 6–9 одним заходом',
         'Сжатый объём: заявки, отзывы, админка, локализация, МФА, мониторинг, приёмка',
         'Приоритет по ТЗ: сначала функциональный блок, затем эксплуатация', 'Средний'],
        ['Нет материалов и макетов заказчика',
         'Наполнение и дизайн сделаны своими силами',
         'Собственная дизайн-система и генератор реалистичных данных', 'Средний']]
table(s, MARGIN, Inches(1.45), CONTENT_W, Inches(5.2), data,
      [Inches(2.9), Inches(3.9), Inches(4.2), Inches(1.1)],
      header_size=12, body_size=11.5,
      aligns=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER],
      row_h=Inches(0.62))

# ============================ 10. TRR ============================
s = slide('TRR по билдам: приёмка каждого билда', 'Формат: стенд на реальной базе, скриншоты, тесты, отчёт')
data = [['Билд', 'Цель', 'Что показали', 'Итог', 'Действие по итогам'],
        ['1 · 12–18.10', 'Каркас, роли, план', 'Сборка, compose с БД и почтой, требования, тест-план, правила Git', 'Принято', 'Зафиксированы роли и регламент коммитов'],
        ['2 · 19–25.10', 'Модель данных и API', 'Пять миграций, домен, репозитории со спецификациями, Swagger, развёртывание', 'Принято', 'Правила публикации и статусы — в отчёт'],
        ['3 · 26.10–01.11', 'Регистрация, вход, права', 'Формы, письма подтверждения, роли, блокировка попыток, аудит', 'Принято', 'Лимит частоты форм вынесен в конфигурацию'],
        ['4 · 02–08.11', 'Кабинет поставщика, модерация', 'Фото и документы, Diff-режим, журнал решений, архивирование', 'Принято', 'Зафиксирован риск для ссылок заявок'],
        ['5 · 09–15.11', 'Каталог, поиск, карта', 'Поиск с фильтрами, единая выдача, карта с метками, нагрузочный замер', 'Принято', 'Исправлены три дефекта по скриншотам'],
        ['6 · 16–22.11', 'Заявки, уведомления, избранное', 'Форма заявки, обработка заявок, лента уведомлений, письма', 'Принято', 'Исправлен скрытый дефект 4-й недели'],
        ['7 · 23–29.11', 'Отзывы, рекомендации, админка', 'Очередь отзывов, рекомендации, панель счётчиков, экспорт CSV, локализация, МФА', 'Принято', 'Добавлена автопроверка статических страниц'],
        ['8 · 30.11–06.12', 'Приёмка, нагрузка, копии', '2000 запросов при 50 соединениях, копия и восстановление, журнал замечаний', 'Принято', 'Шесть дефектов закрыты'],
        ['9 · 07–12.12', 'Передача проекта', 'Комплект документов, акт приёмки, релиз v1.0.0, отчёт по неделям 1–9', 'Принято', 'Передано в опытную эксплуатацию']]
table(s, MARGIN, Inches(1.45), CONTENT_W, Inches(5.25), data,
      [Inches(1.55), Inches(2.35), Inches(4.35), Inches(1.05), Inches(2.8)],
      header_size=11.5, body_size=10.5,
      aligns=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.LEFT],
      row_h=Inches(0.5))

# ============================ 11. Интерфейс: каталог ============================
s = slide('Каталог, поиск и карта', 'Билд 5 · неделя 5')
picture(s, os.path.join(SHOTS, 'week5', '02-catalog.png'), MARGIN, Inches(1.45), Inches(6.0), Inches(4.1))
picture(s, os.path.join(SHOTS, 'week5', '04-map.png'), MARGIN + Inches(6.3), Inches(1.45), Inches(5.85), Inches(4.1))
text(s, MARGIN, Inches(5.75), Inches(6.0), Inches(1.0),
     [('Каталог: единая выдача мероприятий, организаций и тренеров, панель фильтров со счётчиками.',
       {'size': 13.5, 'color': INK2})])
text(s, MARGIN + Inches(6.3), Inches(5.75), Inches(5.85), Inches(1.0),
     [('Карта: метки по населённому пункту адреса на собственном контуре Беларуси, без внешних сервисов.',
       {'size': 13.5, 'color': INK2})])

# ============================ 12. Интерфейс: заявки и админка ============================
s = slide('Заявки, отзывы и администрирование', 'Билды 6–7 · недели 6–7')
picture(s, os.path.join(SHOTS, 'week6', '02-account-bookings.png'), MARGIN, Inches(1.45), Inches(6.0), Inches(4.1))
picture(s, os.path.join(SHOTS, 'week7', '04-admin-dashboard.png'), MARGIN + Inches(6.3), Inches(1.45), Inches(5.85), Inches(4.1))
text(s, MARGIN, Inches(5.75), Inches(6.0), Inches(1.0),
     [('Личный кабинет: заявки со статусами и отменой, избранное, лента уведомлений.',
       {'size': 13.5, 'color': INK2})])
text(s, MARGIN + Inches(6.3), Inches(5.75), Inches(5.85), Inches(1.0),
     [('Админ-панель: показатели платформы, реестр заявок, выгрузка CSV и настройки.',
       {'size': 13.5, 'color': INK2})])

# ============================ 13. Перспективы ============================
s = slide('Перспективы', 'Что развиваем после передачи')
card(s, MARGIN, Inches(1.45), Inches(6.0), Inches(4.9), fill=WHITE)
text(s, MARGIN + Inches(0.35), Inches(1.7), Inches(5.3), Inches(0.4),
     [('Ближайшие шаги', {'size': 16, 'bold': True, 'color': PRIMARY})])
bullets(s, MARGIN + Inches(0.35), Inches(2.2), Inches(5.3), Inches(4.0),
        ['Токенная схема API и публичная версия для мобильных клиентов',
         'Управление справочниками и локализацией в админ-панели',
         'Серии и расписания мероприятий, отзывы организаторов, жалобы',
         'Расширение уведомлений: вложения, дайджесты, push',
         'Аналитика: воронка заявок, популярность видов спорта и локаций'],
        size=15)
card(s, MARGIN + Inches(6.3), Inches(1.45), Inches(5.85), Inches(4.9), fill=WHITE)
text(s, MARGIN + Inches(6.65), Inches(1.7), Inches(5.2), Inches(0.4),
     [('Эксплуатация и развитие', {'size': 16, 'bold': True, 'color': GREEN})])
bullets(s, MARGIN + Inches(6.65), Inches(2.2), Inches(5.2), Inches(4.0),
        ['CI/CD, измерение покрытия кода, проверка 1000 активных сессий',
         'Мониторинг по регламенту ТЗ: пороги 5xx, уведомления ответственным, SLO 99,5 %',
         'Онлайн-оплата, календари и внешние сервисы — по договору',
         'Обучение администраторов и промышленный ввод после приёмки',
         'Регламентное обслуживание и измерение RTO/RPO'],
        size=15)

# ============================ 14. Итог ============================
s = slide('Итог', 'Проект передан в опытную эксплуатацию', dark=True)
for i, (v, l) in enumerate([('171', 'задача закрыта'), ('117', 'автотестов зелёные'),
                             ('92,7 %', 'требований ТЗ закрыто'), ('0', 'блокирующих дефектов')]):
    x = MARGIN + i * Inches(3.09)
    c = card(s, x, Inches(1.6), Inches(2.85), Inches(1.35), fill=RGBColor(0x1E, 0x2E, 0x5A), line=None)
    text(s, x + Inches(0.25), Inches(1.75), Inches(2.4), Inches(0.5),
         [(v, {'size': 28, 'bold': True, 'color': WHITE})])
    text(s, x + Inches(0.25), Inches(2.3), Inches(2.4), Inches(0.35),
         [(l, {'size': 12, 'color': RGBColor(0x9F, 0xB2, 0xD4)})])
text(s, MARGIN, Inches(3.35), Inches(11.6), Inches(2.4),
     [('Что сделано', {'size': 15, 'bold': True, 'color': RGBColor(0x9F, 0xB2, 0xD4)}),
      ('За 9 недель — полностью функциональное ядро платформы: учётные записи и роли, кабинеты '
       'пользователя, поставщика, модератора и администратора, модерация с Diff-режимом и журналом решений, '
       'каталог с поиском и картой, заявки с лимитами и уведомлениями, избранное, отзывы, рекомендации, '
       'локализация RU/EN, резервное копирование и мониторинг.',
       {'size': 16, 'color': WHITE}),
      ('Что дальше', {'size': 15, 'bold': True, 'color': RGBColor(0x9F, 0xB2, 0xD4)}),
      ('Обучение администраторов и промышленный ввод — после приёмки; мониторинг по регламенту ТЗ, '
       'CI/CD, измерение покрытия кода и проверка 1000 активных сессий — ближайшие инженерные задачи.',
       {'size': 16, 'color': WHITE})])
text(s, MARGIN, Inches(6.15), Inches(11.6), Inches(0.5),
     [('Документы: documentation/FindSport_Report_Weeks_1-9.pdf · Retrospective_Weeks_1-9.md · '
       'Acceptance_Act.md · User_Guide.md · Admin_Guide.md · Deployment.md',
       {'size': 12, 'color': RGBColor(0x9F, 0xB2, 0xD4)})])

prs.save(OUT)
print('Презентация сохранена:', OUT, os.path.getsize(OUT), 'байт, слайдов:', len(prs.slides.__iter__.__self__._sldIdLst))
