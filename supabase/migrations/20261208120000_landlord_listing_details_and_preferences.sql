BEGIN;

ALTER TABLE app.listings
    ADD COLUMN description text,
    ADD COLUMN location_label text,
    ADD CONSTRAINT listings_description_length_check
        CHECK (description IS NULL OR char_length(description) <= 3000),
    ADD CONSTRAINT listings_location_label_length_check
        CHECK (location_label IS NULL OR char_length(location_label) <= 180);

GRANT UPDATE (description, location_label) ON app.listings TO rentra_api;

INSERT INTO app.attribute_options (attribute_id, label, sort_order, is_exclusive)
SELECT attribute.id, 'none', COALESCE(MAX(option.sort_order), 0) + 1, true
FROM app.attributes AS attribute
LEFT JOIN app.attribute_options AS option ON option.attribute_id = attribute.id
WHERE attribute.key IN ('cooling', 'security')
GROUP BY attribute.id;

CREATE TABLE app.landlord_preferences (
    user_id uuid PRIMARY KEY REFERENCES app.profiles(id) ON DELETE CASCADE,
    preferences jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(preferences) = 'object'),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app.landlord_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY landlord_preferences_select_own ON app.landlord_preferences
    FOR SELECT TO rentra_api
    USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

CREATE POLICY landlord_preferences_insert_own ON app.landlord_preferences
    FOR INSERT TO rentra_api
    WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

CREATE POLICY landlord_preferences_update_own ON app.landlord_preferences
    FOR UPDATE TO rentra_api
    USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
    WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

REVOKE ALL ON app.landlord_preferences FROM PUBLIC, anon, authenticated, rentra_api;
GRANT SELECT, INSERT, UPDATE ON app.landlord_preferences TO rentra_api;

COMMENT ON TABLE app.landlord_preferences IS
    'Private default listing preference selections for each landlord profile. Listing answers are copied at creation and then edited per listing.';

COMMIT;
