import uuid

import psycopg
from fastapi.testclient import TestClient

from rentra_api.main import app


def test_preferences_are_saved_per_authenticated_profile(signed_in_pair):
    user_a, user_b = signed_in_pair
    user_a_preferences = {
        "selections": {
            "tenant_type": ["bachelors", "family"],
            "pets": ["no"],
            "dietary": ["pure_veg_only"],
            "parties": [],
            "smoking": [],
            "alcohol": [],
            "curfew": [],
            "visitors": [],
            "terrace_access": [],
            "religious_events": [],
        },
        "priorities": {"tenant_type": "nice", "pets": "must"},
        "amenity_selections": {
            "pooja_room": [], "private_rooftop_terrace": [], "bike_parking": [],
            "car_parking": [], "ev_charging": [], "water_supply": ["yes"],
            "hot_water": [], "backup_power": [], "internet_fiber": [],
            "cooling": [], "security": [],
        },
        "amenity_priorities": {"water_supply": "must"},
    }
    user_b_preferences = {
        "selections": {
            "tenant_type": ["family"],
            "pets": ["yes"],
            "dietary": [],
            "parties": [],
            "smoking": [],
            "alcohol": [],
            "curfew": [],
            "visitors": [],
            "terrace_access": [],
            "religious_events": [],
        },
        "priorities": {"tenant_type": "must", "pets": "nice"},
        "amenity_selections": {
            "pooja_room": [], "private_rooftop_terrace": [], "bike_parking": [],
            "car_parking": ["no"], "ev_charging": [], "water_supply": [],
            "hot_water": [], "backup_power": [], "internet_fiber": [],
            "cooling": [], "security": [],
        },
        "amenity_priorities": {"car_parking": "nice"},
    }

    with TestClient(app) as client:
        saved = client.put(
            "/me/preferences",
            headers=user_a["headers"],
            json=user_a_preferences,
        )
        user_b_saved = client.put(
            "/me/preferences",
            headers=user_b["headers"],
            json=user_b_preferences,
        )
        user_a_read = client.get("/me/preferences", headers=user_a["headers"])
        user_b_read = client.get("/me/preferences", headers=user_b["headers"])

    assert saved.status_code == 200
    assert saved.json() == user_a_preferences
    assert user_b_saved.status_code == 200
    assert user_b_saved.json() == user_b_preferences
    assert user_a_read.status_code == 200
    assert user_a_read.json() == user_a_preferences
    assert user_b_read.status_code == 200
    assert user_b_read.json() == user_b_preferences


def test_preferences_reject_invalid_or_ambiguous_selections(signed_in_user):
    headers = signed_in_user["headers"]
    with TestClient(app) as client:
        exclusive_conflict = client.put(
            "/me/preferences",
            headers=headers,
            json={"tenant_type": ["all_allowed", "family"]},
        )
        multiple_single_choice = client.put(
            "/me/preferences",
            headers=headers,
            json={"selections": {"pets": ["yes", "no"]}},
        )
        unknown_group = client.put(
            "/me/preferences",
            headers=headers,
            json={"selections": {"roommates": ["any"]}},
        )
        unknown_priority = client.put(
            "/me/preferences",
            headers=headers,
            json={"priorities": {"roommates": "must"}},
        )

    assert exclusive_conflict.status_code == 422
    assert multiple_single_choice.status_code == 422
    assert unknown_group.status_code == 422
    assert unknown_priority.status_code == 422


def test_preferences_update_matching_rows_without_replacing_other_requirements(
    signed_in_user,
    test_database_url,
):
    with TestClient(app) as client:
        requirements = client.put(
            "/me/requirements",
            headers=signed_in_user["headers"],
            json={"attributes": {}, "numeric": {"bedrooms": {"value": 2, "importance": "must"}}},
        )
        preferences = client.put(
            "/me/preferences",
            headers=signed_in_user["headers"],
            json={
                "selections": {
                    "tenant_type": ["bachelors", "family"],
                    "pets": ["yes"],
                    "dietary": [],
                    "parties": [],
                    "smoking": [],
                    "alcohol": [],
                    "curfew": [],
                    "visitors": [],
                    "terrace_access": [],
                    "religious_events": [],
                },
                "priorities": {"tenant_type": "nice", "pets": "must"},
            },
        )
        replaced_other_requirements = client.put(
            "/me/requirements",
            headers=signed_in_user["headers"],
            json={"attributes": {}, "numeric": {"bedrooms": {"value": 3, "importance": "must"}}},
        )

    assert requirements.status_code == 200
    assert preferences.status_code == 200
    assert replaced_other_requirements.status_code == 200
    with psycopg.connect(test_database_url) as conn:
        numeric = conn.execute(
            "SELECT value, importance FROM app.requirement_numeric WHERE user_id = %s AND field = 'bedrooms'",
            (signed_in_user["id"],),
        ).fetchone()
        matching_rows = conn.execute(
            """SELECT attribute.key, option.label, requirement.importance
               FROM app.requirements AS requirement
               JOIN app.attributes AS attribute ON attribute.id = requirement.attribute_id
               JOIN app.attribute_options AS option ON option.id = requirement.option_id
               WHERE requirement.user_id = %s AND attribute.key IN ('tenant_type', 'pets')
               ORDER BY attribute.key, option.label""",
            (signed_in_user["id"],),
        ).fetchall()

    assert numeric == (3, "must")
    assert matching_rows == [
        ("pets", "yes", "must"),
        ("tenant_type", "bachelors", "nice"),
        ("tenant_type", "family", "nice"),
    ]


def test_tenant_priority_matches_landlord_listing(signed_in_pair, test_database_url):
    tenant, landlord = signed_in_pair
    listing_title = f"Local preference match {uuid.uuid4()}"
    with TestClient(app) as client:
        tenant_profile = client.put(
            "/me",
            headers=tenant["headers"],
            json={"display_name": "Tommy Tamang", "active_role": "tenant"},
        )
        landlord_profile = client.put(
            "/me",
            headers=landlord["headers"],
            json={"display_name": "Dommy Damang", "active_role": "landlord"},
        )
        preference_response = client.put(
            "/me/preferences",
            headers=tenant["headers"],
            json={
                "selections": {"pets": ["yes"]},
                "priorities": {"pets": "must"},
                "amenity_selections": {"water_supply": ["yes"]},
                "amenity_priorities": {"water_supply": "must"},
            },
        )
        location_response = client.put(
            "/me/locations",
            headers=tenant["headers"],
            json={
                "current_point": {"latitude": 27.72, "longitude": 85.32},
                "search_point": {"latitude": 27.72, "longitude": 85.32},
                "search_radius_km": 5,
            },
        )
        matching_listing_response = client.post(
            "/listings",
            headers=landlord["headers"],
            json={
                "title": listing_title,
                "rent_amount": 25000,
                "point": {"lat": 27.72, "lng": 85.32},
            },
        )
        nonmatching_listing_response = client.post(
            "/listings",
            headers=landlord["headers"],
            json={
                "title": listing_title + " (no pets)",
                "rent_amount": 24000,
                "point": {"lat": 27.721, "lng": 85.321},
            },
        )

    assert tenant_profile.status_code == 200
    assert tenant_profile.json()["display_name"] == "Tommy Tamang"
    assert landlord_profile.status_code == 200
    assert landlord_profile.json()["display_name"] == "Dommy Damang"
    assert preference_response.status_code == 200
    assert location_response.status_code == 200
    assert matching_listing_response.status_code == 201
    assert nonmatching_listing_response.status_code == 201
    matches_listing_id = matching_listing_response.json()["id"]
    misses_listing_id = nonmatching_listing_response.json()["id"]

    with psycopg.connect(test_database_url) as conn:
        options = {}
        attributes = {}
        for key in ("pets", "water_supply"):
            attributes[key], = conn.execute(
                "SELECT id FROM app.attributes WHERE key = %s", (key,)
            ).fetchone()
            options[key] = {
                label: option_id
                for option_id, label in conn.execute(
                    """SELECT option.id, option.label FROM app.attribute_options AS option
                       WHERE option.attribute_id = %s""", (attributes[key],)
                ).fetchall()
            }
        with conn.transaction():
            conn.execute("SELECT set_config('app.user_id', %s, true)", (landlord["id"],))
            conn.execute("SELECT set_config('app.actor', 'owner', true)")
            conn.execute(
                """INSERT INTO app.listing_answers (listing_id, attribute_id, option_id)
                   VALUES (%s, %s, %s), (%s, %s, %s), (%s, %s, %s), (%s, %s, %s)""",
                (matches_listing_id, attributes["pets"], options["pets"]["yes"],
                 misses_listing_id, attributes["pets"], options["pets"]["no"],
                 matches_listing_id, attributes["water_supply"], options["water_supply"]["yes"],
                 misses_listing_id, attributes["water_supply"], options["water_supply"]["no"]),
            )
            conn.execute(
                "UPDATE app.listings SET status = 'active' WHERE id = ANY(%s::uuid[])",
                ([matches_listing_id, misses_listing_id],),
            )

    with TestClient(app) as client:
        matches_response = client.get("/matches", headers=tenant["headers"])

    assert matches_response.status_code == 200
    payload = matches_response.json()
    perfect_ids = {listing["id"] for listing in payload["perfect"]}
    ranked_ids = {item["listing"]["id"] for item in payload["ranked"]}
    assert matches_listing_id in perfect_ids
    assert misses_listing_id in ranked_ids
