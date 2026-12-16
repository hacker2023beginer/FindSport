-- Исправление географии Беларуси, базовый справочник видов спорта, точные координаты площадок
-- и таблицы Spring Session JDBC (ТЗ п. 4.1.13, 4.2.4, 4.4.6, 4.5.3, 4.7.10, 5.1).

-- 1. Обязательность координат центров областей
UPDATE region SET latitude = 53.900600, longitude = 27.559000 WHERE latitude IS NULL;
ALTER TABLE region ALTER COLUMN latitude SET NOT NULL;
ALTER TABLE region ALTER COLUMN longitude SET NOT NULL;

-- 2. Исправление ошибочных координат, областей и орфографии населенных пунктов РБ
UPDATE locality SET name_ru = 'Могилёв', latitude = 53.900700, longitude = 30.331400 WHERE name_ru = 'Могилев';
UPDATE locality SET latitude = 52.049500, longitude = 29.245600 WHERE name_ru = 'Мозырь';
UPDATE locality SET latitude = 52.111400, longitude = 26.102500 WHERE name_ru = 'Пинск';
UPDATE locality SET region_code = 'GOMEL', latitude = 52.069400, longitude = 27.736700 WHERE name_ru = 'Туров';
UPDATE locality SET region_code = 'MOGILEV', latitude = 53.809200, longitude = 30.971700 WHERE name_ru = 'Чаусы';
UPDATE locality SET name_ru = 'Шумилино', name_en = 'Shumilino', region_code = 'VITEBSK',
    latitude = 55.291700, longitude = 29.616700 WHERE name_ru = 'Шумино';
UPDATE locality SET name_en = 'Yanovichi', region_code = 'VITEBSK',
    latitude = 55.296100, longitude = 30.696900 WHERE name_ru = 'Яновичи';
UPDATE locality SET latitude = 53.132700, longitude = 26.013900 WHERE name_ru = 'Барановичи';
UPDATE locality SET latitude = 54.227900, longitude = 28.505000 WHERE name_ru = 'Борисов';
UPDATE locality SET latitude = 52.213800, longitude = 24.356400 WHERE name_ru = 'Кобрин';
UPDATE locality SET latitude = 53.883300, longitude = 25.299700 WHERE name_ru = 'Лида';
UPDATE locality SET latitude = 52.787600, longitude = 27.541500 WHERE name_ru = 'Солигорск';
UPDATE locality SET latitude = 53.027400, longitude = 27.559700 WHERE name_ru = 'Слуцк';
UPDATE locality SET latitude = 52.632900, longitude = 29.738900 WHERE name_ru = 'Светлогорск';
UPDATE locality SET latitude = 53.218900, longitude = 26.680600 WHERE name_ru = 'Несвиж';
UPDATE locality SET latitude = 53.480300, longitude = 26.742200 WHERE name_ru = 'Столбцы';
UPDATE locality SET latitude = 52.758600, longitude = 26.431400 WHERE name_ru = 'Ганцевичи';
UPDATE locality SET latitude = 54.479800, longitude = 26.395700 WHERE name_ru = 'Сморгонь';
UPDATE locality SET latitude = 54.910300, longitude = 26.706900 WHERE name_ru = 'Нарочь';
UPDATE locality SET latitude = 53.301100, longitude = 28.638600 WHERE name_ru = 'Осиповичи';
UPDATE locality SET latitude = 53.711400, longitude = 31.716900 WHERE name_ru = 'Кричев';

-- Замена глобальной уникальности названия на уникальность в пределах области (без учета регистра)
ALTER TABLE locality DROP CONSTRAINT IF EXISTS ux_locality_name_ru;
CREATE UNIQUE INDEX ux_locality_region_name ON locality (region_code, lower(name_ru));

-- Дополнительные крупные города Беларуси
INSERT INTO locality (name_ru, name_en, region_code, latitude, longitude) VALUES
    ('Новополоцк', 'Novopolotsk', 'VITEBSK', 55.531800, 28.659000),
    ('Молодечно', 'Molodechno', 'MINSK_REGION', 54.316700, 26.854000),
    ('Жлобин', 'Zhlobin', 'GOMEL', 52.892600, 30.024000),
    ('Калинковичи', 'Kalinkovichi', 'GOMEL', 52.128600, 29.327800),
    ('Дзержинск', 'Dzerzhinsk', 'MINSK_REGION', 53.683200, 27.137900),
    ('Волковыск', 'Volkovysk', 'GRODNO', 53.156100, 24.451400),
    ('Горки', 'Gorki', 'MOGILEV', 54.286200, 30.986300)
ON CONFLICT DO NOTHING;

-- 3. Базовый системный справочник видов спорта (ТЗ п. 4.5.3, 5.1)
INSERT INTO sport (code, name_ru, name_en) VALUES
    ('running',      'Бег',              'Running'),
    ('football',     'Футбол',           'Football'),
    ('basketball',   'Баскетбол',        'Basketball'),
    ('volleyball',   'Волейбол',         'Volleyball'),
    ('swimming',     'Плавание',         'Swimming'),
    ('cycling',      'Велоспорт',        'Cycling'),
    ('tennis',       'Теннис',           'Tennis'),
    ('yoga',         'Йога',             'Yoga'),
    ('martial-arts', 'Единоборства',     'Martial Arts'),
    ('skiing',       'Лыжный спорт',     'Skiing'),
    ('fitness',      'Фитнес',           'Fitness'),
    ('hockey',       'Хоккей',           'Hockey'),
    ('athletics',    'Лёгкая атлетика',  'Athletics'),
    ('triathlon',    'Триатлон',         'Triathlon')
ON CONFLICT (code) DO NOTHING;

-- 4. Точные координаты площадки на мероприятиях и профилях поставщиков (ТЗ п. 4.7.10, 7.6)
ALTER TABLE event ADD COLUMN latitude NUMERIC(9, 6);
ALTER TABLE event ADD COLUMN longitude NUMERIC(9, 6);
ALTER TABLE event ADD CONSTRAINT ck_event_coords CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude >= 51 AND latitude <= 56.5 AND longitude >= 23 AND longitude <= 33.5));

ALTER TABLE provider ADD COLUMN latitude NUMERIC(9, 6);
ALTER TABLE provider ADD COLUMN longitude NUMERIC(9, 6);
ALTER TABLE provider ADD CONSTRAINT ck_provider_coords CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude >= 51 AND latitude <= 56.5 AND longitude >= 23 AND longitude <= 33.5));

-- 5. Хранилище сессий Spring Session JDBC (мгновенный отзыв сессий, горизонтальное масштабирование)
CREATE TABLE SPRING_SESSION (
    PRIMARY_ID            CHAR(36)     NOT NULL,
    SESSION_ID            CHAR(36)     NOT NULL,
    CREATION_TIME         BIGINT       NOT NULL,
    LAST_ACCESS_TIME      BIGINT       NOT NULL,
    MAX_INACTIVE_INTERVAL INT          NOT NULL,
    EXPIRY_TIME           BIGINT       NOT NULL,
    PRINCIPAL_NAME        VARCHAR(254),
    CONSTRAINT SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
);

CREATE UNIQUE INDEX SPRING_SESSION_IX1 ON SPRING_SESSION (SESSION_ID);
CREATE INDEX SPRING_SESSION_IX2 ON SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX SPRING_SESSION_IX3 ON SPRING_SESSION (PRINCIPAL_NAME);

CREATE TABLE SPRING_SESSION_ATTRIBUTES (
    SESSION_PRIMARY_ID CHAR(36)     NOT NULL,
    ATTRIBUTE_NAME     VARCHAR(200) NOT NULL,
    ATTRIBUTE_BYTES    BYTEA        NOT NULL,
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID)
        REFERENCES SPRING_SESSION (PRIMARY_ID) ON DELETE CASCADE
);
