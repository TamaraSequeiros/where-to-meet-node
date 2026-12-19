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

describe('decode_polyline', () => {
    test('decodes the example from Google\'s polyline documentation', () => {
        expect(geo.decode_polyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
            { lat: 38.5, lng: -120.2 },
            { lat: 40.7, lng: -120.95 },
            { lat: 43.252, lng: -126.453 }
        ]);
    });
});

describe('point_along_path', () => {
    const path = [{ lat: 0, lng: 0 }, { lat: 0, lng: 1 }, { lat: 0, lng: 3 }];

    test('finds the point at a fraction of the total length, across segments', () => {
        const point = geo.point_along_path(path, 0.5);
        expect(point.lat).toBeCloseTo(0);
        expect(point.lng).toBeCloseTo(1.5);
    });

    test('returns the ends for fractions 0 and 1', () => {
        expect(geo.point_along_path(path, 0)).toEqual({ lat: 0, lng: 0 });
        expect(geo.point_along_path(path, 1)).toEqual({ lat: 0, lng: 3 });
    });
});
