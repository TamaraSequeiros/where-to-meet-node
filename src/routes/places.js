const express = require('express');
const gm_places = require('../controller/gm_places');
const venue_format = require('../util/venue_format');
const validation = require('../util/validation');
const debug = require('../util/debug_log');

const router = express.Router();

router.post('/:nearby', async function(req, res) {
    try {
        const { lat, lng } = req.body;
        if (typeof lat !== 'number' || typeof lng !== 'number') {
            return res.status(400).json({ error: 'lat and lng are required and must be numbers' });
        }

        if (!validation.is_valid_location({ lat, lng })) {
            return res.status(400).json({ error: 'lat and lng must be valid coordinates' });
        }

        const places = await get_places(lat, lng);
        res.json(places);
    } catch (error) {
        console.error(error);
        res.status(error.status || 500).json({ error: error.message || 'Unable to fetch nearby places' });
    }
});

async function get_places(lat, lng) {
    const placesFoundNearby = await gm_places.get_nearby_places(lat, lng, 20); // max 20
    const venues = venue_format.filter_and_format(placesFoundNearby.places, 5);
    const response = { places: venues };
    debug.dir(response, { depth: null });
    return response;
}

module.exports = router;
