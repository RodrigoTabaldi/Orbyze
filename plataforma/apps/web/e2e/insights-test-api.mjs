import http from 'node:http';
const base = {
  periodStart: '2026-11-30T04:00:00.000Z',
  periodEnd: '2026-12-28T04:00:00.000Z',
  updatedAt: '2026-12-28T04:00:00.000Z',
  timeZone: 'America/Cuiaba',
};
http
  .createServer((req, res) => {
    const cookie = req.headers.cookie ?? '';
    let data;
    if (req.url === '/api/v1/me' && cookie.includes('admin=1'))
      data = {
        id: 'admin',
        displayName: 'Administrador',
        roles: ['admin'],
        emailVerified: true,
        emailMasked: 'a***@example.test',
      };
    else if (req.url === '/api/v1/insights')
      data = {
        ...base,
        source: 'Tentativas válidas do Orbyze Labs',
        topics: [{ name: 'Estudos', people: 10 }],
      };
    else if (req.url === '/api/v1/admin/insights' && cookie.includes('admin=1'))
      data = {
        ...base,
        weekly: [0, 1, 2, 3].map((n) => ({
          start: `2026-12-${String(1 + n * 7).padStart(2, '0')}T04:00:00Z`,
          end: `2026-12-${String(2 + n * 7).padStart(2, '0')}T04:00:00Z`,
          people: n + 1,
        })),
        rates: cookie.includes('empty=1')
          ? {
              completion: { numerator: 0, denominator: 0, rate: null },
              secondCase: { numerator: 0, denominator: 0, rate: null },
              return: { numerator: 0, denominator: 0, rate: null },
            }
          : {
              completion: { numerator: 60, denominator: 100, rate: 0.6 },
              secondCase: { numerator: 28, denominator: 40, rate: 0.7 },
              return: { numerator: 12, denominator: 48, rate: 0.25 },
            },
      };
    else {
      res.writeHead(401).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  })
  .listen(3091, '127.0.0.1');
