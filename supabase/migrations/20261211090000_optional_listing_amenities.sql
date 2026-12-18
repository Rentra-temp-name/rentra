-- Amenity answers are descriptive and should not block publishing a listing.
UPDATE app.attributes
SET required_at_publish = false
WHERE key IN (
    'furnishing',
    'bathroom_attachment',
    'pooja_room',
    'private_rooftop_terrace',
    'bike_parking',
    'car_parking',
    'ev_charging',
    'water_supply',
    'hot_water',
    'backup_power',
    'internet_fiber',
    'cooling',
    'security'
);
