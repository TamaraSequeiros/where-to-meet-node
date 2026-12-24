const express = require('express');
const gm_bike_meet = require('../controller/gm_bike_meet');
const gm_geo_meet = require('../controller/gm_geo_meet');
const gm_geocoding = require('../controller/gm_geocoding');
const validation = require('../util/validation');
const debug = require('../util/debug_log');

const router = express.Router();

class AppError extends Error {
   constructor(message, status = 500) {
      super(message);
      this.status = status;
   }
}

router.post('/:middle', async function(req, res) {
   try {
      const find_venues = venue_finder_for(req.body.method);
      const locations = await find_coordinates(req.body);
      debug.log('Requested locations: ' + JSON.stringify(locations) + ', with method: ' + req.body.method);

      const result = await calculate_middle(find_venues, locations[0], locations[1]);
      debug.log('Calculated middle result: ' + JSON.stringify(result));

      res.json(result);
   } catch (error) {
      console.error(error);
      res.status(error.status || 500).json({ error: error.message || 'Unable to calculate middle point' });
   }
});

async function find_coordinates(reqBody) {
   if (reqBody.locations) {
      if (!Array.isArray(reqBody.locations) || reqBody.locations.length !== 2) {
         throw new AppError('Expected exactly two locations', 400);
      }
      if (!reqBody.locations.every(validation.is_valid_location)) {
         throw new AppError('Each location needs a valid lat and lng', 400);
      }
      return reqBody.locations;

   } else if (reqBody.addresses) {
      if (!Array.isArray(reqBody.addresses) || reqBody.addresses.length !== 2) {
         throw new AppError('Expected exactly two addresses', 400);
      }
      if (!reqBody.addresses.every(validation.is_valid_address)) {
         throw new AppError(`Each address must be text of 1 to ${validation.MAX_ADDRESS_LENGTH} characters`, 400);
      }
      const [coord1, coord2] = await Promise.all([
         gm_geocoding.get_coordinates(reqBody.addresses[0]),
         gm_geocoding.get_coordinates(reqBody.addresses[1])
      ]);
      [coord1, coord2].forEach((coord, i) => {
         if (coord.hasError) {
            debug.log(coord.errorMessage);
            throw new AppError(`Could not geocode address ${i + 1}: "${reqBody.addresses[i]}"`, 422);
         }
      });
      return [coord1, coord2];

   } else {
      throw new AppError('Missing input: locations or addresses', 400);
   }
}

const VENUE_FINDERS_BY_METHOD = {
   geographical: gm_geo_meet.find_geographical_meeting_venues,
   route: gm_bike_meet.find_bike_meeting_venues
};

function venue_finder_for(method) {
   if (!Object.hasOwn(VENUE_FINDERS_BY_METHOD, method)) {
      throw new AppError(`Method ${method} not supported`, 400);
   }
   return VENUE_FINDERS_BY_METHOD[method];
}

async function calculate_middle(find_venues, origin, destination) {
   try {
      const venues = await find_venues(origin, destination);
      return { venues };
   } catch (error) {
      throw new AppError(error.message || 'Unable to find a meeting point', 502);
   }
}

module.exports = router;
