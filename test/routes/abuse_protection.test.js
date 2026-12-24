const request = require('supertest');

const VENUE_SEARCH_LIMIT = 30;
const SUGGESTION_LIMIT = 150;
const TOO_MANY = { error: 'Too many requests. Please try again later.' };

const location = { lat: 52.37, lng: 4.89 };
const search_body = { method: 'geographical', addresses: ['Dam 1', 'Dam 2'] };
const suggestion_body = { address_string: 'Dam Squ' };

let app;
let gm_places;
let gm_geocoding;
let gm_geo_meet;

// A fresh app per test, so request counters start at zero.
beforeEach(() => {
    jest.resetModules();
    jest.doMock('../../src/controller/gm_places');
    jest.doMock('../../src/controller/gm_geocoding');
    jest.doMock('../../src/controller/gm_geo_meet');
    jest.doMock('../../src/controller/gm_bike_meet');
    gm_places = require('../../src/controller/gm_places');
    gm_geocoding = require('../../src/controller/gm_geocoding');
    gm_geo_meet = require('../../src/controller/gm_geo_meet');
    gm_places.complete_address.mockResolvedValue({ suggestions: [] });
    gm_places.get_nearby_places.mockResolvedValue({ places: [] });
    gm_geocoding.get_coordinates.mockResolvedValue(location);
    gm_geo_meet.find_geographical_meeting_venues.mockResolvedValue([]);
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'dir').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    app = require('../../src/routes/app');
});

afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
});

// The header as it arrives through the trusted proxies: anything the client
// sent itself comes first, then its real address, then the proxies' own.
const forwarded = (client, forged = []) => {
    const proxies = Array.from({ length: app.get('trust proxy') - 1 }, (_, i) => `10.0.0.${i + 1}`);
    return [...forged, client, ...proxies].join(', ');
};

const post = (path, body, forwardedFor = forwarded('203.0.113.7')) =>
    request(app).post(path).set('X-Forwarded-For', forwardedFor).send(body);

const post_times = async (count, path, body) => {
    const statuses = [];
    for (let i = 0; i < count; i++) {
        statuses.push((await post(path, body)).status);
    }
    return statuses;
};

describe('rate limits', () => {
    test('blocks venue searches over the limit, counting /where and /places together', async () => {
        const allowed = [
            ...await post_times(VENUE_SEARCH_LIMIT - 1, '/where/middle', search_body),
            ...await post_times(1, '/places/nearby', location)
        ];
        gm_geocoding.get_coordinates.mockClear();

        const blocked = await post('/where/middle', search_body);

        expect(new Set(allowed)).toEqual(new Set([200]));
        expect(blocked.status).toBe(429);
        expect(blocked.body).toEqual(TOO_MANY);
        expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
        expect(gm_geocoding.get_coordinates).not.toHaveBeenCalled();
        expect((await post('/places/nearby', location)).status).toBe(429);
    });

    test('blocks suggestions over the limit, but still allows venue searches', async () => {
        const allowed = await post_times(SUGGESTION_LIMIT, '/address/complete', suggestion_body);

        const blocked = await post('/address/complete', suggestion_body);

        expect(new Set(allowed)).toEqual(new Set([200]));
        expect(blocked.status).toBe(429);
        expect(blocked.body).toEqual(TOO_MANY);
        expect(gm_places.complete_address).toHaveBeenCalledTimes(SUGGESTION_LIMIT);
        expect((await post('/where/middle', search_body)).status).toBe(200);
    });

    test('allows requests again once the window has passed', async () => {
        jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'queueMicrotask'] });
        await post_times(VENUE_SEARCH_LIMIT, '/where/middle', search_body);
        expect((await post('/where/middle', search_body)).status).toBe(429);

        jest.setSystemTime(Date.now() + 10 * 60 * 1000 + 1000);

        expect((await post('/where/middle', search_body)).status).toBe(200);
    });

    test('counts clients separately and ignores forged addresses', async () => {
        await post_times(VENUE_SEARCH_LIMIT, '/where/middle', search_body);

        const forged = await post('/where/middle', search_body, forwarded('203.0.113.7', ['198.51.100.9']));
        const other_client = await post('/where/middle', search_body, forwarded('203.0.113.8'));

        expect(forged.status).toBe(429);
        expect(other_client.status).toBe(200);
    });
});

describe('input checks before calling Google', () => {
    const long_address = 'a'.repeat(201);

    test.each([
        ['an unsupported method', '/where/middle', { ...search_body, method: 'foo' }, 400],
        ['a built-in object property as method', '/where/middle', { ...search_body, method: 'constructor' }, 400],
        ['an oversized address', '/where/middle', { ...search_body, addresses: ['Dam 1', long_address] }, 400],
        ['a blank address', '/where/middle', { ...search_body, addresses: ['Dam 1', '  '] }, 400],
        ['an address that is not text', '/where/middle', { ...search_body, addresses: ['Dam 1', {}] }, 400],
        ['an out-of-range location', '/where/middle', { method: 'geographical', locations: [location, { lat: 91, lng: 0 }] }, 400],
        ['a missing location', '/where/middle', { method: 'geographical', locations: [location, null] }, 400],
        ['an oversized suggestion query', '/address/complete', { address_string: long_address }, 400],
        ['a blank suggestion query', '/address/complete', { address_string: '    ' }, 400],
        ['a suggestion location out of range', '/address/complete', { ...suggestion_body, lat: 0, lng: 181 }, 400],
        ['half a suggestion location', '/address/complete', { ...suggestion_body, lat: 52 }, 400],
        ['a nearby search out of range', '/places/nearby', { lat: -91, lng: 0 }, 400],
        ['an oversized body', '/where/middle', { ...search_body, padding: 'a'.repeat(11 * 1024) }, 413]
    ])('rejects %s', async (_, path, body, status) => {
        const res = await post(path, body);

        expect(res.status).toBe(status);
        expect(res.body).toEqual({ error: expect.any(String) });
        expect(gm_geocoding.get_coordinates).not.toHaveBeenCalled();
        expect(gm_geo_meet.find_geographical_meeting_venues).not.toHaveBeenCalled();
        expect(gm_places.complete_address).not.toHaveBeenCalled();
        expect(gm_places.get_nearby_places).not.toHaveBeenCalled();
    });

    test('accepts a 200-character address', async () => {
        const res = await post('/where/middle', { ...search_body, addresses: ['Dam 1', 'a'.repeat(200)] });

        expect(res.status).toBe(200);
    });
});
