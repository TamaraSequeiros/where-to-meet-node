const PRICE_LEVEL_SYMBOLS = {
    PRICE_LEVEL_INEXPENSIVE: '€',
    PRICE_LEVEL_MODERATE: '€€',
    PRICE_LEVEL_EXPENSIVE: '€€€',
    PRICE_LEVEL_VERY_EXPENSIVE: '€€€€'
};

const represent_price_level = (priceLevel) => PRICE_LEVEL_SYMBOLS[priceLevel] || null;

const is_closed = (place) => Boolean(place.businessStatus && place.businessStatus.startsWith('CLOSED'));

const has_enough_ratings = (place, minRatingCount = 10) =>
    Boolean(place.userRatingCount) && place.userRatingCount >= minRatingCount;

// Reshape a raw Places API place into the flatter shape the app returns
const format_place = (place) => {
    const formatted = { ...place };
    if (formatted.displayName) {
        formatted.displayName = formatted.displayName.text;
    }
    if (formatted.primaryTypeDisplayName) {
        formatted.primaryTypeDisplayName = formatted.primaryTypeDisplayName.text;
    }
    if (formatted.location) {
        formatted.location = {
            lat: formatted.location.latitude,
            lng: formatted.location.longitude
        };
    }
    formatted.priceLevel = represent_price_level(formatted.priceLevel);
    return formatted;
};

// Drops closed and under-reviewed places, formats the rest, and caps the count.
const filter_and_format = (places, maxCount) => {
    const venues = [];
    for (const place of places || []) {
        if (is_closed(place) || !has_enough_ratings(place)) {
            continue;
        }
        if (venues.length >= maxCount) {
            break;
        }
        venues.push(format_place(place));
    }
    return venues;
};

exports.is_closed = is_closed;
exports.has_enough_ratings = has_enough_ratings;
exports.format_place = format_place;
exports.filter_and_format = filter_and_format;
