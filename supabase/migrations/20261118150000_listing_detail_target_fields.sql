BEGIN;

-- Preserve a private snapshot of answers and tenant requirements affected by
-- this product change. The inactive registry rows and options also remain in
-- place, so the migration does not hard-delete historical records.
CREATE TABLE app.listing_answer_archive_20261118 (
    archived_at timestamptz NOT NULL DEFAULT now(),
    listing_id uuid NOT NULL,
    attribute_key text NOT NULL,
    option_label text NOT NULL
);

CREATE TABLE app.requirement_archive_20261118 (
    archived_at timestamptz NOT NULL DEFAULT now(),
    user_id uuid NOT NULL,
    attribute_key text NOT NULL,
    option_label text NOT NULL,
    pick_rule text NOT NULL,
    importance text NOT NULL
);

REVOKE ALL ON app.listing_answer_archive_20261118 FROM PUBLIC, anon, authenticated, rentra_api;
REVOKE ALL ON app.requirement_archive_20261118 FROM PUBLIC, anon, authenticated, rentra_api;

-- Bulk conversion below is a schema migration, not owner editing. Prevent the
-- old child trigger from changing listing versions while rows are rewritten.
ALTER TABLE app.listing_answers DISABLE TRIGGER listing_answers_bump_listing_version;

INSERT INTO app.listing_answer_archive_20261118 (listing_id, attribute_key, option_label)
SELECT answer.listing_id, attribute.key, option.label
FROM app.listing_answers AS answer
JOIN app.attributes AS attribute ON attribute.id = answer.attribute_id
JOIN app.attribute_options AS option ON option.id = answer.option_id
WHERE attribute.key IN (
    'study_room', 'kitchen_appliances', 'elevator', 'yard_garden', 'laundry',
    'road_type', 'separate_living_room', 'wall_decor', 'floor_level', 'extras',
    'water_supply', 'hot_water', 'backup_power'
)
   OR (attribute.key = 'property_type' AND option.label = 'sharing_room_pg')
   OR (attribute.key = 'bathroom_attachment' AND option.label = 'mixed')
   OR (attribute.key = 'security' AND option.label = 'gated_compound');

INSERT INTO app.requirement_archive_20261118 (user_id, attribute_key, option_label, pick_rule, importance)
SELECT requirement.user_id, attribute.key, option.label, requirement.pick_rule, requirement.importance
FROM app.requirements AS requirement
JOIN app.attributes AS attribute ON attribute.id = requirement.attribute_id
JOIN app.attribute_options AS option
  ON option.attribute_id = requirement.attribute_id AND option.id = requirement.option_id
WHERE attribute.key IN (
    'study_room', 'kitchen_appliances', 'elevator', 'yard_garden', 'laundry',
    'road_type', 'separate_living_room', 'wall_decor', 'floor_level', 'extras',
    'water_supply', 'hot_water', 'backup_power'
)
   OR (attribute.key = 'property_type' AND option.label = 'sharing_room_pg')
   OR (attribute.key = 'bathroom_attachment' AND option.label = 'mixed')
   OR (attribute.key = 'security' AND option.label = 'gated_compound');

-- Keep a conversion set before replacing the old multi/single option answers.
CREATE TEMP TABLE listing_availability_to_yes ON COMMIT DROP AS
SELECT DISTINCT answer.listing_id, attribute.key AS attribute_key
FROM app.listing_answers AS answer
JOIN app.attributes AS attribute ON attribute.id = answer.attribute_id
WHERE attribute.key IN ('water_supply', 'hot_water', 'backup_power');

CREATE TEMP TABLE requirements_to_yes ON COMMIT DROP AS
SELECT requirement.user_id, requirement.attribute_id, attribute.key AS attribute_key,
       CASE WHEN bool_or(requirement.importance = 'must') THEN 'must' ELSE 'nice' END AS importance
FROM app.requirements AS requirement
JOIN app.attributes AS attribute ON attribute.id = requirement.attribute_id
WHERE attribute.key IN ('water_supply', 'hot_water', 'backup_power')
GROUP BY requirement.user_id, requirement.attribute_id, attribute.key;

DELETE FROM app.requirements AS requirement
USING app.attributes AS attribute
WHERE attribute.id = requirement.attribute_id
  AND (
      attribute.key IN (
          'study_room', 'kitchen_appliances', 'elevator', 'yard_garden', 'laundry',
          'road_type', 'separate_living_room', 'wall_decor', 'floor_level', 'extras',
          'water_supply', 'hot_water', 'backup_power'
      )
      OR EXISTS (
          SELECT 1 FROM app.attribute_options AS option
          WHERE option.attribute_id = requirement.attribute_id
            AND option.id = requirement.option_id
            AND ((attribute.key = 'property_type' AND option.label = 'sharing_room_pg')
              OR (attribute.key = 'bathroom_attachment' AND option.label = 'mixed')
              OR (attribute.key = 'security' AND option.label = 'gated_compound'))
      )
  );

-- Store arbitrary ordinal floor choices outside the fixed option registry.
CREATE TABLE app.listing_floor_positions (
    listing_id uuid NOT NULL REFERENCES app.listings(id) ON DELETE CASCADE,
    position smallint NOT NULL CHECK (position BETWEEN 1 AND 50),
    floor_number smallint NOT NULL CHECK (floor_number BETWEEN 0 AND 200),
    PRIMARY KEY (listing_id, position),
    UNIQUE (listing_id, floor_number)
);

CREATE INDEX listing_floor_positions_listing_floor_idx
    ON app.listing_floor_positions (listing_id, floor_number);

ALTER TABLE app.listing_floor_positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY listing_floor_positions_select_visible_or_owner ON app.listing_floor_positions
    FOR SELECT TO rentra_api
    USING (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_floor_positions.listing_id
          AND (listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
            OR (listing.status = 'active' AND listing.suspended_at IS NULL))
    ));
CREATE POLICY listing_floor_positions_insert_owner ON app.listing_floor_positions
    FOR INSERT TO rentra_api
    WITH CHECK (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_floor_positions.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ));
CREATE POLICY listing_floor_positions_update_owner ON app.listing_floor_positions
    FOR UPDATE TO rentra_api
    USING (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_floor_positions.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_floor_positions.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ));
CREATE POLICY listing_floor_positions_delete_owner ON app.listing_floor_positions
    FOR DELETE TO rentra_api
    USING (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_floor_positions.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ));
REVOKE ALL ON app.listing_floor_positions FROM PUBLIC, anon, authenticated, rentra_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.listing_floor_positions TO rentra_api;

CREATE TABLE app.listing_rooftop_access (
    listing_id uuid PRIMARY KEY REFERENCES app.listings(id) ON DELETE CASCADE,
    access_mode text NOT NULL CHECK (access_mode IN ('open', 'restricted')),
    conditions text,
    CONSTRAINT listing_rooftop_access_conditions_check CHECK (
        (access_mode = 'open' AND conditions IS NULL)
        OR (access_mode = 'restricted' AND conditions IS NOT NULL
            AND btrim(conditions) <> '' AND char_length(conditions) <= 500)
    )
);

ALTER TABLE app.listing_rooftop_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY listing_rooftop_access_select_visible_or_owner ON app.listing_rooftop_access
    FOR SELECT TO rentra_api
    USING (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_rooftop_access.listing_id
          AND (listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
            OR (listing.status = 'active' AND listing.suspended_at IS NULL))
    ));
CREATE POLICY listing_rooftop_access_insert_owner ON app.listing_rooftop_access
    FOR INSERT TO rentra_api
    WITH CHECK (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_rooftop_access.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ));
CREATE POLICY listing_rooftop_access_update_owner ON app.listing_rooftop_access
    FOR UPDATE TO rentra_api
    USING (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_rooftop_access.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_rooftop_access.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ));
CREATE POLICY listing_rooftop_access_delete_owner ON app.listing_rooftop_access
    FOR DELETE TO rentra_api
    USING (EXISTS (
        SELECT 1 FROM app.listings AS listing
        WHERE listing.id = listing_rooftop_access.listing_id
          AND listing.owner_id = nullif(current_setting('app.user_id', true), '')::uuid
    ));
REVOKE ALL ON app.listing_rooftop_access FROM PUBLIC, anon, authenticated, rentra_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.listing_rooftop_access TO rentra_api;

ALTER TABLE app.listings
    ADD COLUMN extras_text text,
    ADD CONSTRAINT listings_extras_text_length_check
        CHECK (extras_text IS NULL OR char_length(extras_text) <= 1000);
GRANT UPDATE (extras_text) ON app.listings TO rentra_api;

-- Replace old values on the three binary amenities with availability only.
-- Existing selected source/type choices become Yes; prior explicit No remains No.
UPDATE app.attribute_options AS option
SET is_active = false, sort_order = sort_order + 10
FROM app.attributes AS attribute
WHERE option.attribute_id = attribute.id
  AND attribute.key IN ('water_supply', 'hot_water', 'backup_power');

UPDATE app.attributes
SET type = 'yes_no', pick_rule = 'yes_no'
WHERE key IN ('water_supply', 'hot_water', 'backup_power');

INSERT INTO app.attribute_options (attribute_id, label, sort_order, is_exclusive)
SELECT attribute.id, seed.label, seed.sort_order, false
FROM app.attributes AS attribute
CROSS JOIN (VALUES ('yes', 1), ('no', 2)) AS seed(label, sort_order)
WHERE attribute.key IN ('water_supply', 'hot_water', 'backup_power');

DELETE FROM app.listing_answers AS answer
USING app.attributes AS attribute
WHERE attribute.id = answer.attribute_id
  AND attribute.key IN ('water_supply', 'hot_water', 'backup_power');

INSERT INTO app.listing_answers (listing_id, attribute_id, option_id)
SELECT DISTINCT migrated.listing_id, attribute.id, option.id
FROM listing_availability_to_yes AS migrated
JOIN app.attributes AS attribute ON attribute.key = migrated.attribute_key
JOIN app.attribute_options AS option
  ON option.attribute_id = attribute.id AND option.label = 'yes' AND option.is_active;

INSERT INTO app.requirements (user_id, attribute_id, option_id, pick_rule, importance)
SELECT migrated.user_id, attribute.id, option.id, 'yes_no', migrated.importance
FROM requirements_to_yes AS migrated
JOIN app.attributes AS attribute ON attribute.key = migrated.attribute_key
JOIN app.attribute_options AS option
  ON option.attribute_id = attribute.id AND option.label = 'yes' AND option.is_active;

-- Deactivate removed attributes and choices instead of deleting referenced rows.
UPDATE app.attributes
SET is_active = false, required_at_publish = false
WHERE key IN (
    'study_room', 'kitchen_appliances', 'elevator', 'yard_garden', 'laundry',
    'road_type', 'separate_living_room', 'wall_decor', 'floor_level', 'extras'
);

UPDATE app.attribute_options AS option
SET is_active = false
FROM app.attributes AS attribute
WHERE option.attribute_id = attribute.id
  AND (
      attribute.key IN (
          'study_room', 'kitchen_appliances', 'elevator', 'yard_garden', 'laundry',
          'road_type', 'separate_living_room', 'wall_decor', 'floor_level', 'extras'
      )
      OR (attribute.key = 'property_type' AND option.label = 'sharing_room_pg')
      OR (attribute.key = 'bathroom_attachment' AND option.label = 'mixed')
      OR (attribute.key = 'security' AND option.label = 'gated_compound')
  );

-- Keep the choices that still exist, with the new floor-position relation.
INSERT INTO app.listing_floor_positions (listing_id, position, floor_number)
SELECT answer.listing_id, 1,
       CASE option.label WHEN 'ground' THEN 0 WHEN 'first' THEN 1 WHEN 'second' THEN 2 END::smallint
FROM app.listing_answers AS answer
JOIN app.attributes AS attribute ON attribute.id = answer.attribute_id AND attribute.key = 'floor_level'
JOIN app.attribute_options AS option ON option.id = answer.option_id
WHERE option.label IN ('ground', 'first', 'second')
ON CONFLICT (listing_id, position) DO NOTHING;

-- Floor levels now live only in listing_floor_positions. Answers with
-- non-numeric labels (top/penthouse) remain in the private archive above.
DELETE FROM app.listing_answers AS answer
USING app.attributes AS attribute
WHERE attribute.id = answer.attribute_id AND attribute.key = 'floor_level';

UPDATE app.attribute_options AS option
SET is_active = false
FROM app.attributes AS attribute
WHERE option.attribute_id = attribute.id AND attribute.key = 'floor_level';

-- Historical rooftop Yes implied open access; preserve that behavior until the
-- owner edits it and chooses a specific access setting.
INSERT INTO app.listing_rooftop_access (listing_id, access_mode, conditions)
SELECT answer.listing_id, 'open', NULL
FROM app.listing_answers AS answer
JOIN app.attributes AS attribute ON attribute.id = answer.attribute_id
JOIN app.attribute_options AS option ON option.id = answer.option_id
WHERE attribute.key = 'private_rooftop_terrace' AND option.label = 'yes'
ON CONFLICT (listing_id) DO NOTHING;

ALTER TABLE app.listing_answers ENABLE TRIGGER listing_answers_bump_listing_version;

CREATE TRIGGER listing_floor_positions_bump_listing_version
AFTER INSERT OR UPDATE OR DELETE ON app.listing_floor_positions
FOR EACH ROW EXECUTE FUNCTION app.bump_listing_version_from_child();
CREATE TRIGGER listing_rooftop_access_bump_listing_version
AFTER INSERT OR UPDATE OR DELETE ON app.listing_rooftop_access
FOR EACH ROW EXECUTE FUNCTION app.bump_listing_version_from_child();

-- Ensure V1 publish checks use only active registry choices and require the
-- new floor selector and rooftop configuration when applicable.
CREATE OR REPLACE FUNCTION app.publish_listing(p_listing_id uuid)
RETURNS app.listings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = app, pg_temp
AS $$
DECLARE
    user_id uuid;
    listing app.listings%ROWTYPE;
    missing_items text[] := ARRAY[]::text[];
    missing_attributes text[];
    missing_numeric text[];
BEGIN
    BEGIN
        user_id := nullif(current_setting('app.user_id', true), '')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
        user_id := NULL;
    END;
    PERFORM 1 FROM app.profiles AS profile WHERE profile.id = user_id FOR SHARE;

    SELECT * INTO listing FROM app.listings
    WHERE id = p_listing_id AND owner_id = user_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'LISTING_NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    PERFORM set_config('app.actor', 'owner', true);
    IF listing.status <> 'draft' THEN
        RAISE EXCEPTION 'LISTING_NOT_DRAFT' USING ERRCODE = '23514';
    END IF;
    IF listing.suspended_at IS NOT NULL THEN
        RAISE EXCEPTION 'LISTING_SUSPENDED' USING ERRCODE = '23514';
    END IF;

    IF listing.title IS NULL OR btrim(listing.title) = '' THEN
        missing_items := missing_items || ARRAY['title'];
    END IF;
    IF listing.rent_amount IS NULL OR listing.rent_amount <= 0 THEN
        missing_items := missing_items || ARRAY['rent_amount'];
    END IF;
    IF listing.point IS NULL THEN
        missing_items := missing_items || ARRAY['point'];
    END IF;

    SELECT COALESCE(array_agg('attribute:' || attribute.key ORDER BY attribute.key), ARRAY[]::text[])
    INTO missing_attributes
    FROM app.attributes AS attribute
    WHERE attribute.is_active AND attribute.required_at_publish
      AND NOT EXISTS (
          SELECT 1
          FROM app.listing_answers AS answer
          JOIN app.attribute_options AS option
            ON option.id = answer.option_id AND option.is_active
          WHERE answer.listing_id = listing.id AND answer.attribute_id = attribute.id
      );
    missing_items := missing_items || missing_attributes;

    IF NOT EXISTS (
        SELECT 1 FROM app.listing_floor_positions AS floor_position
        WHERE floor_position.listing_id = listing.id
    ) THEN
        missing_items := missing_items || ARRAY['floor_positions'];
    END IF;

    IF EXISTS (
        SELECT 1 FROM app.listing_answers AS answer
        JOIN app.attributes AS attribute ON attribute.id = answer.attribute_id
        JOIN app.attribute_options AS option ON option.id = answer.option_id
        WHERE answer.listing_id = listing.id
          AND attribute.key = 'private_rooftop_terrace'
          AND option.label = 'yes'
    ) AND NOT EXISTS (
        SELECT 1 FROM app.listing_rooftop_access AS rooftop
        WHERE rooftop.listing_id = listing.id
    ) THEN
        missing_items := missing_items || ARRAY['rooftop_access'];
    END IF;

    IF EXISTS (
        SELECT 1 FROM app.listing_rooftop_access AS rooftop
        WHERE rooftop.listing_id = listing.id
    ) AND NOT EXISTS (
        SELECT 1 FROM app.listing_answers AS answer
        JOIN app.attributes AS attribute ON attribute.id = answer.attribute_id
        JOIN app.attribute_options AS option ON option.id = answer.option_id
        WHERE answer.listing_id = listing.id
          AND attribute.key = 'private_rooftop_terrace'
          AND option.label = 'yes'
    ) THEN
        missing_items := missing_items || ARRAY['rooftop_access_unexpected'];
    END IF;

    SELECT COALESCE(array_agg('numeric:' || required.field ORDER BY required.field), ARRAY[]::text[])
    INTO missing_numeric
    FROM unnest(ARRAY[
        'bedrooms', 'bathrooms_total', 'kitchen_count', 'balconies', 'total_floors'
    ]::text[]) AS required(field)
    WHERE NOT EXISTS (
        SELECT 1 FROM app.listing_numeric AS numeric_value
        WHERE numeric_value.listing_id = listing.id
          AND numeric_value.field = required.field
    );
    missing_items := missing_items || missing_numeric;

    IF NOT EXISTS (
        SELECT 1 FROM app.profiles AS profile
        WHERE profile.id = user_id AND profile.whatsapp IS NOT NULL
          AND btrim(profile.whatsapp) <> ''
    ) THEN
        missing_items := missing_items || ARRAY['whatsapp'];
    END IF;

    IF cardinality(missing_items) > 0 THEN
        RAISE EXCEPTION 'LISTING_PUBLISH_INCOMPLETE'
            USING ERRCODE = 'P0001', DETAIL = array_to_string(missing_items, ',');
    END IF;

    UPDATE app.listings SET status = 'active'
    WHERE id = listing.id AND owner_id = user_id RETURNING * INTO listing;
    PERFORM set_config('app.actor', '', true);
    RETURN listing;
END;
$$;

REVOKE ALL ON FUNCTION app.publish_listing(uuid) FROM PUBLIC, anon, authenticated, rentra_api;
GRANT EXECUTE ON FUNCTION app.publish_listing(uuid) TO rentra_api;

COMMIT;
