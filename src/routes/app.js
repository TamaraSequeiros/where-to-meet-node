const express = require('express');
const cors = require('cors');
const where = require('./where');
const places = require('./places');
const address = require('./address');
const rate_limit = require('../util/rate_limit');

const app = express();

// How many proxies Render puts in front of us. Too low and all users share one
// rate limit; too high and clients can fake their address.
app.set('trust proxy', 2);

app.use(cors());

app.use(function (req, res, next) {
    console.log('Request URL:', req.originalUrl);
    next();
});

app.use(['/where', '/places'], rate_limit.venue_searches);
app.use('/address', rate_limit.address_suggestions);
app.use(express.json({ limit: '10kb' }));

app.use('/where', where);
app.use('/places', places);
app.use('/address', address);

// Unknown routes
app.use(function (req, res) {
    res.status(404).json({ error: 'Not found' });
});

// Central error handler — must be registered last, and must keep all 4 args
// so Express recognizes it as an error handler.
app.use(function (err, req, res, next) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

module.exports = app;
