ALTER TABLE app.profiles
    ADD COLUMN avatar_url text,
    ADD CONSTRAINT profiles_avatar_google_url_check
        CHECK (
            avatar_url IS NULL
            OR avatar_url ~ '^https://([A-Za-z0-9-]+\.)*googleusercontent\.com(/|[?#]|$)'
        );

COMMENT ON COLUMN app.profiles.avatar_url IS
    'Google OAuth profile photo URL copied from provider metadata; NULL when unavailable.';

-- The public profile function is only visible for users who own an active,
-- unsuspended listing. Replace its row shape so listing detail can show the
-- owner's current UI role and Google avatar without exposing the profile table.
DROP FUNCTION app.get_public_profile(uuid);

CREATE FUNCTION app.get_public_profile(p_id uuid)
RETURNS TABLE (
    display_name text,
    whatsapp text,
    active_role text,
    avatar_url text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = app, pg_temp
AS $$
    SELECT profile.display_name, profile.whatsapp, profile.active_role, profile.avatar_url
    FROM app.profiles AS profile
    WHERE profile.id = p_id
      AND profile.deletion_requested_at IS NULL
      AND EXISTS (
          SELECT 1
          FROM app.listings AS listing
          WHERE listing.owner_id = profile.id
            AND listing.status = 'active'
            AND listing.suspended_at IS NULL
      );
$$;

REVOKE ALL ON FUNCTION app.get_public_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app.get_public_profile(uuid) TO rentra_api;
