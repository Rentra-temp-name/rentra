-- Draft listings can be saved before the landlord fills in rent or drops a pin.
-- Publishing still requires a positive rent and a map point in app.publish_listing.
ALTER TABLE app.listings
    ALTER COLUMN point DROP NOT NULL;

ALTER TABLE app.listings
    DROP CONSTRAINT listings_rent_amount_positive_check,
    ADD CONSTRAINT listings_rent_amount_positive_check
        CHECK (rent_amount >= 0 AND rent_amount <> 'NaN'::numeric);

ALTER TABLE app.listings
    DROP CONSTRAINT listings_point_nepal_bounds_check,
    ADD CONSTRAINT listings_point_nepal_bounds_check CHECK (
        point IS NULL OR (
            extensions.st_x(point::extensions.geometry) <> 'NaN'::float8
            AND extensions.st_y(point::extensions.geometry) <> 'NaN'::float8
            AND extensions.st_x(point::extensions.geometry) BETWEEN 80.0 AND 88.3
            AND extensions.st_y(point::extensions.geometry) BETWEEN 26.3 AND 30.5
        )
    );
