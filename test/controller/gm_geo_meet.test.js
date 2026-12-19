const nock = require('nock');
const gm_geo_meet = require('../../src/controller/gm_geo_meet');

const HOST = 'https://places.googleapis.com';
const NEARBY_PATH = '/v1/places:searchNearby';

const locationA = { lat: 52.3781275, lng: 4.899858 };
const locationB = { lat: 52.3605618, lng: 4.8859511 };

const place = (overrides = {}) => ({
    id: 'default-id',
    displayName: { text: 'Some Venue' },
    location: { latitude: 52.37, longitude: 4.89 },
    userRatingCount: 50,
    businessStatus: 'OPERATIONAL',
    rating: 4.5,
    ...overrides
});

afterEach(() => {
    nock.cleanAll();
});

describe('find_geographical_meeting_venues', () => {
    test('drops closed and low-rated venues, ranking equally fair ones by rating', async () => {
        nock(HOST).post(NEARBY_PATH).reply(200, {
            places: [
                place({ id: 'p1', displayName: { text: 'Mediocre' }, rating: 3.5 }),
                place({ id: 'p2', displayName: { text: 'Best rated' }, rating: 4.9 }),
                place({ id: 'p3', displayName: { text: 'Too few ratings' }, userRatingCount: 5 }),
                place({ id: 'p4', displayName: { text: 'Closed' }, businessStatus: 'CLOSED_PERMANENTLY' })
            ]
        });

        const venues = await gm_geo_meet.find_geographical_meeting_venues(locationA, locationB);

        expect(venues.map((v) => v.displayName)).toEqual(['Best rated', 'Mediocre']);
        expect(typeof venues[0].score).toBe('number');
    });

    test('includes the straight-line distance from each location to the venue', async () => {
        nock(HOST).post(NEARBY_PATH).reply(200, {
            places: [place({ location: { latitude: locationA.lat, longitude: locationA.lng } })]
        });

        const [venue] = await gm_geo_meet.find_geographical_meeting_venues(locationA, locationB);

        expect(venue.distanceMetersFromFirstLocation).toBe(0);
        // locationA and locationB are about 2.2 km apart.
        expect(venue.distanceMetersFromSecondLocation).toBeGreaterThan(2000);
        expect(venue.distanceMetersFromSecondLocation).toBeLessThan(2400);
    });

    test('ranks a fair venue above a slightly better rated but lopsided one', async () => {
        const midpoint = { latitude: (locationA.lat + locationB.lat) / 2, longitude: (locationA.lng + locationB.lng) / 2 };
        nock(HOST).post(NEARBY_PATH).reply(200, {
            places: [
                place({ id: 'lopsided', rating: 4.8, location: { latitude: locationA.lat, longitude: locationA.lng } }),
                place({ id: 'fair', rating: 4.5, location: midpoint })
            ]
        });

        const venues = await gm_geo_meet.find_geographical_meeting_venues(locationA, locationB);

        expect(venues.map((v) => v.id)).toEqual(['fair', 'lopsided']);
    });

    test('considers every candidate, not just the first five returned', async () => {
        const midpoint = { latitude: (locationA.lat + locationB.lat) / 2, longitude: (locationA.lng + locationB.lng) / 2 };
        const atA = { latitude: locationA.lat, longitude: locationA.lng };
        nock(HOST).post(NEARBY_PATH).reply(200, {
            places: [
                ...['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => place({ id, location: atA })),
                place({ id: 'sixth-but-fair', location: midpoint })
            ]
        });

        const venues = await gm_geo_meet.find_geographical_meeting_venues(locationA, locationB);

        expect(venues[0].id).toBe('sixth-but-fair');
    });

    test('caps results at 5 venues', async () => {
        const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
        nock(HOST).post(NEARBY_PATH).reply(200, {
            places: names.map((name, i) => place({ id: `p${i}`, displayName: { text: name }, rating: 4.0 }))
        });

        const venues = await gm_geo_meet.find_geographical_meeting_venues(locationA, locationB);

        expect(venues.length).toBe(5);
    });

    test('throws when no venue is found near the midpoint', async () => {
        nock(HOST).post(NEARBY_PATH).reply(200, { places: [] });

        await expect(gm_geo_meet.find_geographical_meeting_venues(locationA, locationB))
            .rejects.toThrow('Could not find any venues near the midpoint');
    });
});
