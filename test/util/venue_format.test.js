const venue_format = require('../../src/util/venue_format');

const make_place = (overrides = {}) => ({
    id: 'place-id',
    displayName: { text: 'Some Venue' },
    userRatingCount: 50,
    ...overrides
});

const names_of = (venues) => venues.map((venue) => venue.displayName);

test('excludes closed businesses', () => {
    const places = [
        make_place({ displayName: { text: 'Closed' }, businessStatus: 'CLOSED_PERMANENTLY' }),
        make_place({ displayName: { text: 'Open' }, businessStatus: 'OPERATIONAL' })
    ];

    expect(names_of(venue_format.filter_and_format(places, 5))).toEqual(['Open']);
});

test('excludes venues with fewer than 10 ratings, including missing counts', () => {
    const places = [
        make_place({ displayName: { text: 'Too few' }, userRatingCount: 9 }),
        make_place({ displayName: { text: 'No count' }, userRatingCount: undefined }),
        make_place({ displayName: { text: 'Exactly enough' }, userRatingCount: 10 })
    ];

    expect(names_of(venue_format.filter_and_format(places, 5))).toEqual(['Exactly enough']);
});

test('caps the number of venues', () => {
    const places = Array.from({ length: 7 }, () => make_place());

    expect(venue_format.filter_and_format(places, 5)).toHaveLength(5);
});

test('returns an empty list when Google returns no places', () => {
    expect(venue_format.filter_and_format(undefined, 5)).toEqual([]);
});

test.each([
    ['PRICE_LEVEL_INEXPENSIVE', '€'],
    ['PRICE_LEVEL_MODERATE', '€€'],
    ['PRICE_LEVEL_EXPENSIVE', '€€€'],
    ['PRICE_LEVEL_VERY_EXPENSIVE', '€€€€'],
    ['PRICE_LEVEL_UNSPECIFIED', null],
    [undefined, null]
])('shows price level %s as %s', (priceLevel, symbol) => {
    expect(venue_format.format_place(make_place({ priceLevel })).priceLevel).toBe(symbol);
});

test('flattens the name, type and location', () => {
    const place = make_place({
        primaryTypeDisplayName: { text: 'Cafe' },
        location: { latitude: 52.373, longitude: 4.893 }
    });

    expect(venue_format.format_place(place)).toMatchObject({
        displayName: 'Some Venue',
        primaryTypeDisplayName: 'Cafe',
        location: { lat: 52.373, lng: 4.893 }
    });
});
