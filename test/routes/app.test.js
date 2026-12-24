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
