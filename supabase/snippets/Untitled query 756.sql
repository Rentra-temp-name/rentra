SELECT
  to_regclass('app.tenant_preferences') IS NOT NULL AS table_exists,
  COALESCE((
    SELECT relrowsecurity
    FROM pg_class
    WHERE oid = to_regclass('app.tenant_preferences')
  ), false) AS rls_enabled,
  (
    SELECT count(*) = 3
    FROM pg_policies
    WHERE schemaname = 'app'
      AND tablename = 'tenant_preferences'
      AND policyname IN (
        'tenant_preferences_select_own',
        'tenant_preferences_insert_own',
        'tenant_preferences_update_own'
      )
  ) AS all_three_policies_exist,
  has_table_privilege('rentra_api', 'app.tenant_preferences', 'SELECT') AS api_can_select,
  has_table_privilege('rentra_api', 'app.tenant_preferences', 'INSERT') AS api_can_insert,
  has_table_privilege('rentra_api', 'app.tenant_preferences', 'UPDATE') AS api_can_update;