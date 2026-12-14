BEGIN;

ALTER TABLE app.profiles
    ADD COLUMN bio text,
    ADD COLUMN avatar_path text,
    ADD CONSTRAINT profiles_bio_length_check
        CHECK (bio IS NULL OR char_length(bio) <= 500),
    ADD CONSTRAINT profiles_avatar_path_check
        CHECK (avatar_path IS NULL OR avatar_path ~ ('^' || id::text || '/[0-9a-f-]+[.](jpg|png|webp)$'));

COMMENT ON COLUMN app.profiles.bio IS 'Public profile biography, limited to 500 characters.';
COMMENT ON COLUMN app.profiles.avatar_path IS 'Owner uploaded avatar path in the public profile-avatars bucket.';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('profile-avatars', 'profile-avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP FUNCTION app.get_public_profile(uuid);

CREATE FUNCTION app.get_public_profile(p_id uuid)
RETURNS TABLE (
    profile_id uuid,
    display_name text,
    whatsapp text,
    active_role text,
    avatar_url text,
    avatar_path text,
    bio text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = app, pg_temp
AS $$
    SELECT profile.id, profile.display_name, profile.whatsapp, profile.active_role,
           profile.avatar_url, profile.avatar_path, profile.bio
    FROM app.profiles AS profile
    WHERE profile.id = p_id
      AND profile.deletion_requested_at IS NULL
      AND EXISTS (
          SELECT 1 FROM app.listings AS listing
          WHERE listing.owner_id = profile.id
            AND listing.status = 'active'
            AND listing.suspended_at IS NULL
      );
$$;

REVOKE ALL ON FUNCTION app.get_public_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app.get_public_profile(uuid) TO rentra_api;

CREATE FUNCTION app.get_public_profile_preferences(p_id uuid)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = app, pg_temp
AS $$
    SELECT preferences.preferences
    FROM app.landlord_preferences AS preferences
    WHERE preferences.user_id = p_id
      AND EXISTS (
          SELECT 1 FROM app.profiles AS profile
          JOIN app.listings AS listing ON listing.owner_id = profile.id
          WHERE profile.id = p_id
            AND profile.deletion_requested_at IS NULL
            AND listing.status = 'active'
            AND listing.suspended_at IS NULL
      );
$$;

REVOKE ALL ON FUNCTION app.get_public_profile_preferences(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app.get_public_profile_preferences(uuid) TO rentra_api;

CREATE FUNCTION app.get_public_profile_listing_counts(p_id uuid)
RETURNS TABLE (active_count bigint, other_count bigint)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = app, pg_temp
AS $$
    SELECT count(*) FILTER (WHERE listing.status = 'active'),
           count(*) FILTER (WHERE listing.status IN ('rented', 'sold_out', 'unavailable'))
    FROM app.listings AS listing
    JOIN app.profiles AS profile ON profile.id = listing.owner_id
    WHERE profile.id = p_id
      AND profile.deletion_requested_at IS NULL
      AND listing.status IN ('active', 'rented', 'sold_out', 'unavailable')
      AND listing.suspended_at IS NULL
      AND EXISTS (
          SELECT 1 FROM app.listings AS active_listing
          WHERE active_listing.owner_id = profile.id
            AND active_listing.status = 'active'
            AND active_listing.suspended_at IS NULL
      );
$$;

REVOKE ALL ON FUNCTION app.get_public_profile_listing_counts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app.get_public_profile_listing_counts(uuid) TO rentra_api;

COMMIT;
