import http from 'k6/http';
import { check, sleep } from 'k6';

// Нагрузочное тестирование FindSport (k6, ТЗ п. 4.12.1–4.12.2):
// целевой профиль: 500 одновременных пользователей, p95 < 2000 мс, ошибок < 1%.
// Запуск: k6 run -e BASE_URL=http://localhost:8080 scripts/load-test.k6.js

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '20s', target: 50 },
    { duration: '40s', target: 200 },
    { duration: '60s', target: 500 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const home = http.get(`${BASE_URL}/api/v1/home`);
  check(home, { 'home 200': (r) => r.status === 200 });

  const catalog = http.get(`${BASE_URL}/api/v1/catalog?page=0&size=20&sort=NEWEST`);
  check(catalog, { 'catalog 200': (r) => r.status === 200 });

  const map = http.get(`${BASE_URL}/api/v1/catalog/map`);
  check(map, { 'map 200': (r) => r.status === 200 });

  const sports = http.get(`${BASE_URL}/api/v1/sports`);
  check(sports, { 'sports 200': (r) => r.status === 200 });

  sleep(0.5);
}
