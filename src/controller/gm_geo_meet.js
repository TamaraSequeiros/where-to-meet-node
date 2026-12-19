// Finds real venues near the plain geographic midpoint of two locations,
// with no routing involved. Mirrors gm_bike_meet.js's venue-search shape so
// both meeting methods return the same { venues } response.

const gm_places = require('./gm_places');
const venue_format = require('../util/venue_format');
const geo = require('../util/geo');
const venue_ranking = require('../util/venue_ranking');

const MAX_CANDIDATES = 20;
const MAX_RESULTS = 5;

// How many meters of distance gap we're willing to trade for one extra star
// of rating. Tunable -- roughly matches the bike method's 2 minutes per star.
const RATING_PENALTY_METERS_PER_MISSING_STAR = 500;

const find_geographical_meeting_venues = async (locationA, locationB) => {
    const center = geo.geographic_midpoint(locationA, locationB);
    const radius = geo.search_radius_for(locationA, locationB);

    const result = await gm_places.get_nearby_places(center.lat, center.lng, MAX_CANDIDATES, radius);
    const candidates = venue_format.filter_and_format(result.places, MAX_CANDIDATES)
        .map((venue) => ({
            ...venue,
            distanceMetersFromFirstLocation: Math.round(geo.haversine_distance_meters(locationA, venue.location)),
            distanceMetersFromSecondLocation: Math.round(geo.haversine_distance_meters(locationB, venue.location))
        }));
    const venues = venue_ranking.rank_by_fairness_and_rating(candidates, {
        fairnessGap: (venue) => Math.abs(venue.distanceMetersFromFirstLocation - venue.distanceMetersFromSecondLocation),
        rating: (venue) => venue.rating,
        gapPerMissingStar: RATING_PENALTY_METERS_PER_MISSING_STAR
    }).slice(0, MAX_RESULTS);

    if (venues.length === 0) {
        throw new Error('Could not find any venues near the midpoint');
    }
    return venues;
};

exports.find_geographical_meeting_venues = find_geographical_meeting_venues;
