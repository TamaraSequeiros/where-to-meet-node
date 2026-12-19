// Finds real venues that are a fair, good bicycle meeting point for two
// people, replacing the old two-step "compute an abstract midpoint, then
// separately search for venues near it" flow.
//
// Real venues near the halfway point of the bike route are used as the
// candidate set directly. For each candidate we ask the Places API for a bicycle routing
// summary (real travel time) from both locations in parallel, then rank by
// a blend of fairness (how close the two travel times are) and venue
// quality (rating). We always return several ranked options rather than
// collapsing to a single "best" spot -- the app should let people choose.

const gm_places = require('./gm_places');
const gm_routes = require('./gm_routes');
const venue_format = require('../util/venue_format');
const geo = require('../util/geo');

const MAX_CANDIDATES = 20;
const MAX_RESULTS = 5;
const RADIUS_EXPANSION_MULTIPLIER = 2;

// How many minutes of fairness gap we're willing to trade for one extra star
// of rating when ranking candidates. Tunable -- not derived from anything.
const RATING_PENALTY_MINUTES_PER_MISSING_STAR = 2;

const parse_duration_seconds = (durationString) => {
    if (typeof durationString !== 'string' || !durationString.endsWith('s')) {
        return null;
    }
    const seconds = parseFloat(durationString.slice(0, -1));
    return Number.isFinite(seconds) ? seconds : null;
};

const extract_duration_seconds = (summary) => {
    if (!summary || !Array.isArray(summary.legs)) {
        return null;
    }
    return summary.legs.reduce((total, leg) => {
        const legSeconds = leg && parse_duration_seconds(leg.duration);
        return legSeconds == null ? total : total + legSeconds;
    }, 0);
};

// Builds a { placeId: durationSeconds } map from a searchNearby+routingSummaries
// response, where routingSummaries[i] corresponds to places[i].
const index_durations_by_place_id = (searchResult) => {
    const places = (searchResult && searchResult.places) || [];
    const summaries = (searchResult && searchResult.routingSummaries) || [];
    const durations = {};
    places.forEach((place, i) => {
        const seconds = extract_duration_seconds(summaries[i]);
        if (seconds != null) {
            durations[place.id] = seconds;
        }
    });
    return durations;
};

// Lower is "better". Blends the fairness gap (in minutes) with a penalty for
// venues rated below 5 stars, so a slightly less fair option can still win
// if it's meaningfully better rated.
const combined_score = (fairnessGapSeconds, rating) => {
    const fairnessGapMinutes = fairnessGapSeconds / 60;
    const ratingPenalty = (5 - (rating || 0)) * RATING_PENALTY_MINUTES_PER_MISSING_STAR;
    return fairnessGapMinutes + ratingPenalty;
};

// Ranks venues by a blend of fairness (bike time from A vs from B) and
// rating. Only includes venues we have a real bicycle duration for from
// both origins, that are open, and that have enough ratings to trust.
const merge_and_rank = (fromA, fromB) => {
    const durationsB = index_durations_by_place_id(fromB);
    const placesA = (fromA && fromA.places) || [];
    const summariesA = (fromA && fromA.routingSummaries) || [];

    const candidates = [];
    placesA.forEach((place, i) => {
        if (venue_format.is_closed(place) || !venue_format.has_enough_ratings(place)) {
            return;
        }
        const durationA = extract_duration_seconds(summariesA[i]);
        const durationB = durationsB[place.id];
        if (durationA == null || durationB == null) {
            return;
        }
        const fairnessGapSeconds = Math.abs(durationA - durationB);
        candidates.push({
            place,
            durationA,
            durationB,
            fairnessGapSeconds,
            score: combined_score(fairnessGapSeconds, place.rating)
        });
    });

    candidates.sort((x, y) => x.score - y.score);
    return candidates.map(({ place, durationA, durationB, fairnessGapSeconds, score }) => ({
        ...venue_format.format_place(place),
        bikeMinutesFromFirstLocation: Math.round(durationA / 60),
        bikeMinutesFromSecondLocation: Math.round(durationB / 60),
        fairnessGapMinutes: Math.round(fairnessGapSeconds / 60),
        score
    }));
};

const search_and_rank = async (center, radius, locationA, locationB) => {
    const [fromA, fromB] = await Promise.all([
        gm_places.get_nearby_places_routed(center.lat, center.lng, MAX_CANDIDATES, radius, locationA),
        gm_places.get_nearby_places_routed(center.lat, center.lng, MAX_CANDIDATES, radius, locationB)
    ]);
    return merge_and_rank(fromA, fromB);
};

const search_center = async (locationA, locationB) => {
    try {
        return { center: await gm_routes.bike_halfway_point(locationA, locationB), source: 'route' };
    } catch (error) {
        console.warn('Falling back to geographic midpoint: ' + error.message);
        return { center: geo.geographic_midpoint(locationA, locationB), source: 'geographic' };
    }
};

// Logged in production too: it shows how often even the fairest venue found
// is unfair, i.e. whether the search circle tends to be in the wrong place.
const log_fairness = (ranked, centerSource, radiusExpanded) => {
    console.info('bike_meet_fairness ' + JSON.stringify({
        minFairnessGapMinutes: Math.min(...ranked.map((venue) => venue.fairnessGapMinutes)),
        topFairnessGapMinutes: ranked[0].fairnessGapMinutes,
        centerSource,
        radiusExpanded
    }));
};

// Finds up to MAX_RESULTS real venues, reachable by bike from both
// locations, ranked by a blend of fairness and rating. Always returns a set
// of ranked options -- never collapses to a single "best" point -- so the
// app can let two people choose between them.
const find_bike_meeting_venues = async (locationA, locationB) => {
    const { center, source } = await search_center(locationA, locationB);
    const radius = geo.search_radius_for(locationA, locationB);

    let ranked = await search_and_rank(center, radius, locationA, locationB);
    let radiusExpanded = false;
    if (ranked.length < MAX_RESULTS) {
        const expanded = await search_and_rank(center, radius * RADIUS_EXPANSION_MULTIPLIER, locationA, locationB);
        if (expanded.length > ranked.length) {
            ranked = expanded;
            radiusExpanded = true;
        }
    }
    if (ranked.length === 0) {
        throw new Error('Could not find any venues reachable by bicycle from both locations');
    }
    log_fairness(ranked, source, radiusExpanded);
    return ranked.slice(0, MAX_RESULTS);
};

exports.find_bike_meeting_venues = find_bike_meeting_venues;
if (process.env['NODE_DEV'] == 'TEST') {
    module.exports.merge_and_rank = merge_and_rank;
    module.exports.combined_score = combined_score;
}
