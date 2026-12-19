const http_util = require('../util/http_util');

const BASE_OPTIONS = {
    url: 'https://routes.googleapis.com/directions/v2:computeRoutes',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': process.env.GOOGLE_API_KEY,
        'X-Goog-FieldMask': 'routes.staticDuration,' +
                            'routes.legs.steps.staticDuration,' +
                            'routes.legs.steps.startLocation,' +
                            'routes.legs.steps.endLocation'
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
    return { lat: location.latitude, lng: location.longitude };
};

const parse_seconds = (duration) => parseInt(duration.slice(0, -1));

const get_halfway_location = (steps, halfway_seconds) => {
    let step_end_seconds = 0;
    for (const step of steps) {
        const step_start_seconds = step_end_seconds;
        step_end_seconds += parse_seconds(step.staticDuration);
        if (step_end_seconds > halfway_seconds) {
            const start_is_closer = halfway_seconds - step_start_seconds < step_end_seconds - halfway_seconds;
            return (start_is_closer ? step.startLocation : step.endLocation).latLng;
        }
    }
    return null;
};

exports.bike_halfway_point = bike_halfway_point;
if (process.env['NODE_DEV'] == 'TEST') {
    module.exports.process_route = process_route;
}
