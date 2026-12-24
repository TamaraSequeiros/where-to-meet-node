const { rateLimit } = require('express-rate-limit');

const MINUTE_MS = 60 * 1000;
const message = { error: 'Too many requests. Please try again later.' };

const venue_searches = rateLimit({ windowMs: 10 * MINUTE_MS, limit: 30, message });
const address_suggestions = rateLimit({ windowMs: 5 * MINUTE_MS, limit: 150, message });

exports.venue_searches = venue_searches;
exports.address_suggestions = address_suggestions;
