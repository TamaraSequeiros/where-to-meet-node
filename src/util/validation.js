const MAX_ADDRESS_LENGTH = 200;

const is_valid_address = (address) =>
    typeof address === 'string' && address.trim() !== '' && address.length <= MAX_ADDRESS_LENGTH;

const is_in_range = (value, limit) => Number.isFinite(value) && Math.abs(value) <= limit;

const is_valid_location = (location) =>
    Boolean(location) && is_in_range(location.lat, 90) && is_in_range(location.lng, 180);

exports.MAX_ADDRESS_LENGTH = MAX_ADDRESS_LENGTH;
exports.is_valid_address = is_valid_address;
exports.is_valid_location = is_valid_location;
