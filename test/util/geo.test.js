const geo = require('../../src/util/geo');

const locationA = { lat: 52.3781275, lng: 4.899858 };

describe('haversine_distance_meters / search_radius_for', () => {
    test('computes a plausible distance between two nearby Amsterdam points', () => {
        const locationB = { lat: 52.3605618, lng: 4.8859511 };
        const meters = geo.haversine_distance_meters(locationA, locationB);
        // These two points are roughly 2km apart in reality.
        expect(meters).toBeGreaterThan(1500);
        expect(meters).toBeLessThan(2500);
    });

    test('search radius grows with distance but has a floor', () => {
        const close = { lat: 52.370, lng: 4.895 };
        expect(geo.search_radius_for(close, close)).toBe(1500.0);

        const far = { lat: 52.5, lng: 5.2 };
        const radius = geo.search_radius_for(locationA, far);
        expect(radius).toBeGreaterThan(1500.0);
    });
});

describe('geographic_midpoint', () => {
    test('averages lat/lng', () => {
        expect(geo.geographic_midpoint({ lat: 52.0, lng: 4.0 }, { lat: 52.4, lng: 4.8 }))
            .toEqual({ lat: 52.2, lng: 4.4 });
    });
});
