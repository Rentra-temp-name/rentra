-- Private, per-user preference choices from the tenant preferences dialog.
CREATE TABLE app.tenant_preferences (
    user_id uuid PRIMARY KEY REFERENCES app.profiles(id) ON DELETE CASCADE,
    preferences jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(preferences) = 'object'),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app.tenant_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_preferences_select_own ON app.tenant_preferences
    FOR SELECT TO rentra_api
    USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

CREATE POLICY tenant_preferences_insert_own ON app.tenant_preferences
    FOR INSERT TO rentra_api
    WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

CREATE POLICY tenant_preferences_update_own ON app.tenant_preferences
    FOR UPDATE TO rentra_api
    USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
    WITH CHECK (user_id = nullif(current_setting('app.user_id', true), '')::uuid);

REVOKE ALL ON app.tenant_preferences FROM PUBLIC, anon, authenticated, rentra_api;
GRANT SELECT, INSERT, UPDATE ON app.tenant_preferences TO rentra_api;

COMMENT ON TABLE app.tenant_preferences IS
    'Private preference selections for each Rentra profile; only the owning authenticated user can read or write them through rentra_api.';
