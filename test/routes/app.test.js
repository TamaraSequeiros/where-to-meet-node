const request = require('supertest');
const app = require('../../src/routes/app');

test('answers unknown routes with a JSON 404', async () => {
    const res = await request(app).get('/nope');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
});

test('answers malformed JSON with a JSON 400', async () => {
    const res = await request(app).post('/where/middle').type('json').send('{"method":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });
});

test('logs the number of forwarded addresses without the addresses', async () => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});

    await request(app).get('/nope').set('X-Forwarded-For', '203.0.113.7, 10.0.0.1');

    expect(info.mock.calls).toEqual([['proxy_hops 2']]);
    info.mockRestore();
});
