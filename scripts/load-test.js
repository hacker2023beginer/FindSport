#!/usr/bin/env node
/*
 * Нагрузочное тестирование публичного API FindSport (ТЗ п. 4.12.5, 6.8).
 *
 * Запуск:
 *   node scripts/load-test.js --url http://localhost:8080 --requests 600 --concurrency 20
 *
 * Сценарии: поиск по каталогу, карточка мероприятия, главная страница.
 * Скрипт печатает время ответа (p50/p95/p99/max), число запросов в секунду
 * и долю запросов, уложившихся в целевое время ответа (2 секунды).
 */
const args = process.argv.slice(2);

function option(name, fallback) {
    const index = args.indexOf('--' + name);
    return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const BASE = option('url', 'http://localhost:8080').replace(/\/$/, '');
const REQUESTS = Number(option('requests', 400));
const CONCURRENCY = Number(option('concurrency', 20));
const TARGET_MS = Number(option('target', 2000));

const SCENARIOS = [
    {name: 'Каталог: поиск по названию', url: '/api/v1/catalog?q=забег&size=20'},
    {name: 'Каталог: фильтры и сортировка', url: '/api/v1/catalog?city=Минск&sort=DATE&size=20'},
    {name: 'Список мероприятий', url: '/api/v1/events?size=20'},
    {name: 'Главная страница', url: '/api/v1/home'}
];

function percentile(values, p) {
    if (!values.length) {
        return 0;
    }
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.min(sorted.length - 1, Math.ceil(p / 100 * sorted.length) - 1);
    return sorted[index];
}

async function run() {
    console.log(`FindSport: нагрузочное тестирование ${BASE}`);
    console.log(`Запросов: ${REQUESTS}, параллельных соединений: ${CONCURRENCY}, `
        + `целевое время ответа: ${TARGET_MS} мс\n`);

    const started = Date.now();
    const timings = [];
    let failures = 0;
    let index = 0;

    async function worker() {
        while (index < REQUESTS) {
            const scenario = SCENARIOS[index % SCENARIOS.length];
            index += 1;
            const begin = performance.now();
            try {
                const response = await fetch(BASE + scenario.url, {headers: {'Accept': 'application/json'}});
                if (!response.ok) {
                    failures += 1;
                }
                await response.arrayBuffer();
            } catch (error) {
                failures += 1;
            }
            timings.push(performance.now() - begin);
        }
    }

    await Promise.all(Array.from({length: CONCURRENCY}, () => worker()));

    const seconds = (Date.now() - started) / 1000;
    const withinTarget = timings.filter(value => value <= TARGET_MS).length;
    console.log('Результат');
    console.log(`  Запросов выполнено:   ${timings.length}`);
    console.log(`  Ошибок ответа:        ${failures}`);
    console.log(`  Время прогона:        ${seconds.toFixed(2)} с`);
    console.log(`  Запросов в секунду:   ${(timings.length / seconds).toFixed(1)}`);
    console.log(`  Ответ p50:            ${percentile(timings, 50).toFixed(0)} мс`);
    console.log(`  Ответ p95:            ${percentile(timings, 95).toFixed(0)} мс`);
    console.log(`  Ответ p99:            ${percentile(timings, 99).toFixed(0)} мс`);
    console.log(`  Ответ max:            ${Math.max(...timings).toFixed(0)} мс`);
    console.log(`  Уложились в ${TARGET_MS} мс: ${(withinTarget / timings.length * 100).toFixed(1)} %`);

    const ok = failures === 0 && withinTarget / timings.length >= 0.95;
    console.log(`\nКритерий ТЗ п. 4.12.5 (не менее 95 % запросов быстрее ${TARGET_MS} мс): `
        + `${ok ? 'ВЫПОЛНЕН' : 'НЕ ВЫПОЛНЕН'}`);
    process.exit(ok ? 0 : 1);
}

run();
