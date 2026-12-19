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

// Google's encoded polyline format:
// https://developers.google.com/maps/documentation/utilities/polylinealgorithm
const decode_polyline = (encoded) => {
    const points = [];
    let index = 0;
    let lat = 0;
    let lng = 0;
    const next_value = () => {
        let result = 0;
        let shift = 0;
        let byte;
        do {
            byte = encoded.charCodeAt(index++) - 63;
            result |= (byte & 0x1f) << shift;
            shift += 5;
        } while (byte >= 0x20);
        return (result & 1) ? ~(result >> 1) : (result >> 1);
    };
    while (index < encoded.length) {
        lat += next_value();
        lng += next_value();
        points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return points;
};

// Returns the point reached after travelling `fraction` (0..1) of the path's
// length, interpolating linearly within the segment where that happens.
const point_along_path = (points, fraction) => {
    const segment_lengths = points.slice(1).map((point, i) => haversine_distance_meters(points[i], point));
    let remaining = fraction * segment_lengths.reduce((sum, length) => sum + length, 0);
    for (let i = 0; i < segment_lengths.length; i++) {
        if (remaining <= segment_lengths[i]) {
            const t = segment_lengths[i] === 0 ? 0 : remaining / segment_lengths[i];
            return {
                lat: points[i].lat + t * (points[i + 1].lat - points[i].lat),
                lng: points[i].lng + t * (points[i + 1].lng - points[i].lng)
            };
        }
        remaining -= segment_lengths[i];
    }
    return points[points.length - 1];
};

exports.haversine_distance_meters = haversine_distance_meters;
exports.geographic_midpoint = geographic_midpoint;
exports.search_radius_for = search_radius_for;
exports.decode_polyline = decode_polyline;
exports.point_along_path = point_along_path;
