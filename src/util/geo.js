const BASE_RADIUS_METERS = 1500.0;
const RADIUS_DISTANCE_FACTOR = 0.15; // routes detour, so search wider than a straight line would suggest
const EARTH_RADIUS_METERS = 6371000;

const to_radians = (degrees) => degrees * Math.PI / 180;

// Great-circle distance between two {lat,lng} points, in meters.
const haversine_distance_meters = (a, b) => {
    const dLat = to_radians(b.lat - a.lat);
    const dLng = to_radians(b.lng - a.lng);
    const lat1 = to_radians(a.lat);
    const lat2 = to_radians(b.lat);
    const h = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
};

const geographic_midpoint = (a, b) => ({
    lat: (a.lat + b.lat) / 2,
    lng: (a.lng + b.lng) / 2
});

const search_radius_for = (locationA, locationB) => {
    const straightLineDistance = haversine_distance_meters(locationA, locationB);
    return Math.max(BASE_RADIUS_METERS, straightLineDistance * RADIUS_DISTANCE_FACTOR);
};

exports.haversine_distance_meters = haversine_distance_meters;
exports.geographic_midpoint = geographic_midpoint;
exports.search_radius_for = search_radius_for;
