SELECT
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'app' AND table_name = 'listings'
      AND column_name = 'description'
  ) AS description_exists,
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'app' AND table_name = 'listings'
      AND column_name = 'location_label'
  ) AS location_label_exists,
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'app.listings'::regclass
      AND conname = 'listings_description_length_check'
  ) AS description_check_exists,
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'app.listings'::regclass
      AND conname = 'listings_location_label_length_check'
  ) AS location_check_exists,
  has_column_privilege('rentra_api', 'app.listings', 'description', 'UPDATE')
    AND has_column_privilege('rentra_api', 'app.listings', 'location_label', 'UPDATE')
    AS api_can_update_listing_details,
  (
    SELECT count(*) = 2
    FROM app.attributes a
    JOIN app.attribute_options o ON o.attribute_id = a.id
    WHERE a.key IN ('cooling', 'security')
      AND o.label = 'none' AND o.is_exclusive
  ) AS exclusive_none_options_exist,
  to_regclass('app.landlord_preferences') IS NOT NULL
    AS landlord_preferences_table_exists,
  COALESCE((
    SELECT relrowsecurity FROM pg_class
    WHERE oid = to_regclass('app.landlord_preferences')
  ), false) AS landlord_preferences_rls_enabled,
  (
    SELECT count(*) = 3 FROM pg_policies
    WHERE schemaname = 'app' AND tablename = 'landlord_preferences'
      AND policyname IN (
        'landlord_preferences_select_own',
        'landlord_preferences_insert_own',
        'landlord_preferences_update_own'
      )
  ) AS landlord_preferences_policies_exist,
  has_table_privilege('rentra_api', 'app.landlord_preferences', 'SELECT')
    AND has_table_privilege('rentra_api', 'app.landlord_preferences', 'INSERT')
    AND has_table_privilege('rentra_api', 'app.landlord_preferences', 'UPDATE')
    AS api_can_use_landlord_preferences;