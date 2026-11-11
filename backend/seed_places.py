# One-off script: fetch cafés, restaurants and libraries near each neighborhood from
# OpenStreetMap (Overpass) and store the cleaned results in the "places" table.
# Run by hand:  python seed_places.py   (venv active, DATABASE_URL set in .env)
# Safe to re-run: each (neighborhood, category) that already has rows is skipped, and each
# category is saved on its own as soon as its fetch succeeds, so one failure can't discard
# the categories that worked.

import os
import time

import psycopg2
import requests
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")

# matched by name, not id, because ids differ between databases (local vs. Supabase)
NEIGHBORHOOD_NAMES = ["Hongdae", "Sinchon", "Gangnam", "Itaewon", "Seongsu", "Jamsil"]

# Public Overpass servers, tried in order. Free and volunteer-run, so any of them can be down.
OVERPASS_SERVERS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

# our category name -> OpenStreetMap "amenity" tag value
CATEGORIES = {"cafe": "cafe", "food": "restaurant", "study": "library"}

RADIUS_METERS = 600
FETCH_LIMIT = 20       # how many results to ask Overpass for, per category
# lighter fallback, used only when a category fails on every server at the normal radius
# (dense areas like Hongdae can be too heavy at 600 m): a quarter of the area, fewer results
FALLBACK_RADIUS_METERS = 300
FALLBACK_FETCH_LIMIT = 10
PER_CATEGORY = 5       # how many to keep, per category
TIMEOUT_SECONDS = 60   # per server attempt
PAUSE_SECONDS = 2      # between requests, to go easy on the free servers
USER_AGENT = "SeoulCompanionApp/1.0 (student portfolio project)"


def build_query(amenity: str, lat: float, lon: float,
                radius: int = RADIUS_METERS, limit: int = FETCH_LIMIT) -> str:
    # ["name"] makes Overpass return only places that have a name
    return f"""
    [out:json][timeout:50];
    node["amenity"="{amenity}"]["name"](around:{radius},{lat},{lon});
    out {limit};
    """


def fetch_elements(query: str) -> list[dict] | None:
    # try each server in turn; return the elements list, or None if every server failed
    for url in OVERPASS_SERVERS:
        try:
            response = requests.post(
                url,
                data={"data": query},
                headers={"User-Agent": USER_AGENT},
                timeout=TIMEOUT_SECONDS,
            )
        except requests.exceptions.RequestException as e:
            print(f"    {url}: {type(e).__name__}")
            continue

        if response.status_code != 200:
            print(f"    {url}: HTTP {response.status_code}")
            continue

        try:
            data = response.json()
        except ValueError:
            print(f"    {url}: reply was not JSON")
            continue

        # Overpass can return 200 with a "remark" (e.g. "runtime error: Query timed out")
        # and partial or empty results, so treat any remark as a failure
        if "remark" in data:
            print(f"    {url}: remark: {data['remark'][:120]}")
            continue

        return data.get("elements", [])

    return None


def clean(elements: list[dict]) -> list[dict]:
    # prefer the English name, fall back to the local name; round coordinates; keep the first few
    cleaned = []
    for el in elements:
        tags = el.get("tags", {})
        name = tags.get("name:en") or tags.get("name")
        if not name or "lat" not in el or "lon" not in el:
            continue
        cleaned.append({
            "osm_id": el["id"],
            "name": name,
            "lat": round(el["lat"], 5),
            "lon": round(el["lon"], 5),
        })
        if len(cleaned) >= PER_CATEGORY:
            break
    return cleaned


def find_neighborhood(cur, name: str):
    # returns (id, lat, lon), or None with a printed reason
    cur.execute("SELECT id, latitude, longitude FROM neighborhoods WHERE name = %s;", (name,))
    rows = cur.fetchall()
    if len(rows) == 0:
        print(f"{name}: SKIPPED, no neighborhood with this name")
        return None
    if len(rows) > 1:
        print(f"{name}: SKIPPED, {len(rows)} neighborhoods share this name")
        return None
    neighborhood_id, lat, lon = rows[0]
    if lat is None or lon is None:
        print(f"{name}: SKIPPED, no coordinates")
        return None
    return neighborhood_id, float(lat), float(lon)


def main():
    conn = get_conn()
    cur = conn.cursor()
    summary = []

    for name in NEIGHBORHOOD_NAMES:
        found = find_neighborhood(cur, name)
        if found is None:
            summary.append(f"{name}: skipped")
            continue
        neighborhood_id, lat, lon = found

        print(f"{name} (id {neighborhood_id}):")
        results = []  # one short description per category, for the summary

        for category, amenity in CATEGORIES.items():
            # per-category skip: only fetch what's missing
            cur.execute(
                "SELECT COUNT(*) FROM places WHERE neighborhood_id = %s AND category = %s;",
                (neighborhood_id, category),
            )
            existing = cur.fetchone()[0]
            conn.commit()  # end the read transaction so it doesn't sit open during network calls
            if existing > 0:
                print(f"  {category}: skipped, already has {existing}")
                results.append(f"{category} skipped ({existing} existing)")
                continue

            print(f"  fetching {category} ({amenity}) at {RADIUS_METERS} m...")
            elements = fetch_elements(build_query(amenity, lat, lon))
            time.sleep(PAUSE_SECONDS)
            used_fallback = False

            if elements is None:
                # every server failed: retry once with a lighter query, then give up for this run
                print(f"  {category}: failed on every server, retrying at {FALLBACK_RADIUS_METERS} m...")
                elements = fetch_elements(
                    build_query(amenity, lat, lon, FALLBACK_RADIUS_METERS, FALLBACK_FETCH_LIMIT)
                )
                time.sleep(PAUSE_SECONDS)
                used_fallback = True

            if elements is None:
                # fetch failed: delete nothing, keep going with the next category
                print(f"  {category}: FAILED, nothing changed")
                results.append(f"{category} FAILED")
                continue

            places = clean(elements)
            note = f" ({FALLBACK_RADIUS_METERS} m fallback)" if used_fallback else ""

            if not places:
                # a successful query with zero results is not an error: nothing to save
                print(f"  {category}: 0 found{note}")
                results.append(f"{category} 0{note}")
                continue

            # replace this neighborhood's rows for this category only, in one transaction
            try:
                cur.execute(
                    "DELETE FROM places WHERE neighborhood_id = %s AND category = %s;",
                    (neighborhood_id, category),
                )
                for p in places:
                    cur.execute(
                        """INSERT INTO places (neighborhood_id, osm_id, name, category, latitude, longitude)
                           VALUES (%s, %s, %s, %s, %s, %s);""",
                        (neighborhood_id, p["osm_id"], p["name"], category, p["lat"], p["lon"]),
                    )
                conn.commit()
            except Exception as e:
                conn.rollback()
                print(f"  {category}: DATABASE ERROR, nothing changed ({e})")
                results.append(f"{category} DATABASE ERROR")
                continue

            print(f"  {category}: saved {len(places)}{note}")
            results.append(f"{category} {len(places)}{note}")

        summary.append(f"{name}: " + ", ".join(results))

    cur.close()
    conn.close()

    print("\nSummary")
    for line in summary:
        print(" ", line)


def get_conn():
    return psycopg2.connect(DATABASE_URL)


if __name__ == "__main__":
    main()
