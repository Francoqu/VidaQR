import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const QR_TOKEN = __ENV.QR_TOKEN || 'k7Xp9mQ2w';

export const errorRate = new Rate('errors');
export const publicLatency = new Trend('public_ficha_latency');

export const options = {
  stages: [
    { duration: '10s', target: 10 }, // Calentamiento
    { duration: '20s', target: 50 }, // Pico de escaneos
    { duration: '10s', target: 0 },  // Enfriamiento
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // Objetivo <= 3s en 3G
    errors: ['rate<0.05'],
  },
};

export default function () {
  const lang = Math.random() > 0.5 ? 'es' : 'en';
  const res = http.get(`${BASE_URL}/api/v1/publico/e/${QR_TOKEN}?lang=${lang}`);

  publicLatency.add(res.timings.duration);

  const ok = check(res, {
    'status 200 o 429 esperado': (r) => r.status === 200 || r.status === 429,
    'tiene Cache-Control no-store': (r) =>
      String(r.headers['Cache-Control'] || '').includes('no-store'),
  });

  errorRate.add(!ok);
  sleep(0.5);
}

export function handleSummary(data) {
  const p95 = data.metrics.http_req_duration?.values?.['p(95)'] ?? 0;
  const errPct = ((data.metrics.errors?.values?.rate ?? 0) * 100).toFixed(2);
  return {
    stdout: `\n=== VidaQR k6 Loadtest ===\np95: ${p95.toFixed(1)} ms\nErrores: ${errPct}%\n`,
  };
}
