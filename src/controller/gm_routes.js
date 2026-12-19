const http_util = require('../util/http_util');
const geo = require('../util/geo');

const BASE_OPTIONS = {
    url: 'https://routes.googleapis.com/directions/v2:computeRoutes',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': process.env.GOOGLE_API_KEY,
        'X-Goog-FieldMask': 'routes.staticDuration,' +
                            'routes.legs.steps.staticDuration,' +
                            'routes.legs.steps.polyline.encodedPolyline'
    }
};

const to_lat_lng = (location) => ({
    location: { latLng: { latitude: location.lat, longitude: location.lng } }
});

const bike_halfway_point = async (locationA, locationB) => {
    const options = {
        ...BASE_OPTIONS,
        data: {
            origin: to_lat_lng(locationA),
            destination: to_lat_lng(locationB),
            travelMode: 'BICYCLE'
        }
    };

    const response = await http_util.call(options);
    if (response.hasError) {
        console.dir(response, { depth: null });
        throw new Error('Error retrieving routes');
    }
    return process_route(response.data);
};

const process_route = (route_data) => {
    const route = route_data.routes && route_data.routes[0];
    if (!route) {
        throw new Error('No bicycle route found between these locations');
    }
    const halfway_seconds = parse_seconds(route.staticDuration) / 2;
    const location = get_halfway_location(route.legs[0].steps, halfway_seconds);
    if (!location) {
        throw new Error('Could not determine a halfway point along the route');
    }
    return location;
};

const parse_seconds = (duration) => parseInt(duration.slice(0, -1));

// Assumes a steady speed within a step, so the share of the step's time
// that has passed equals the share of its length.
const get_halfway_location = (steps, halfway_seconds) => {
    let step_end_seconds = 0;
    for (const step of steps) {
        const step_start_seconds = step_end_seconds;
        const step_seconds = parse_seconds(step.staticDuration);
        step_end_seconds += step_seconds;
        if (step_end_seconds > halfway_seconds) {
            const path = geo.decode_polyline(step.polyline.encodedPolyline);
            return geo.point_along_path(path, (halfway_seconds - step_start_seconds) / step_seconds);
        }
    }
    return null;
};

exports.bike_halfway_point = bike_halfway_point;
if (process.env['NODE_DEV'] == 'TEST') {
    module.exports.process_route = process_route;
}
