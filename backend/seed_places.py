# One-off script: fetch cafés, restaurants and libraries near each neighborhood from
# OpenStreetMap (Overpass) and store the cleaned results in the "places" table.
# Run by hand:  python seed_places.py   (venv active, DATABASE_URL set in .env)
# Safe to re-run: each neighborhood's places are replaced only if all three fetches succeed.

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
PER_CATEGORY = 5       # how many to keep, per category
TIMEOUT_SECONDS = 60   # per server attempt
PAUSE_SECONDS = 2      # between requests, to go easy on the free servers
USER_AGENT = "SeoulCompanionApp/1.0 (student portfolio project)"


def build_query(amenity: str, lat: float, lon: float) -> str:
    # ["name"] makes Overpass return only places that have a name
    return f"""
    [out:json][timeout:50];
    node["amenity"="{amenity}"]["name"](around:{RADIUS_METERS},{lat},{lon});
    out {FETCH_LIMIT};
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
        results = {}
        for category, amenity in CATEGORIES.items():
            print(f"  fetching {category} ({amenity})...")
            elements = fetch_elements(build_query(amenity, lat, lon))
            time.sleep(PAUSE_SECONDS)
            if elements is None:
                print(f"  {category}: FAILED on every server")
                break
            results[category] = clean(elements)

        if len(results) != len(CATEGORIES):
            # at least one category failed: leave this neighborhood's existing rows alone
            summary.append(f"{name}: FAILED, existing data kept")
            continue

        # replace this neighborhood's places in one transaction
        try:
            cur.execute("DELETE FROM places WHERE neighborhood_id = %s;", (neighborhood_id,))
            for category, places in results.items():
                for p in places:
                    cur.execute(
                        """INSERT INTO places (neighborhood_id, osm_id, name, category, latitude, longitude)
                           VALUES (%s, %s, %s, %s, %s, %s);""",
                        (neighborhood_id, p["osm_id"], p["name"], category, p["lat"], p["lon"]),
                    )
            conn.commit()
        except Exception as e:
            conn.rollback()
            summary.append(f"{name}: DATABASE ERROR, existing data kept ({e})")
            continue

        counts = ", ".join(f"{c} {len(results[c])}" for c in CATEGORIES)
        summary.append(f"{name}: {counts}")

    cur.close()
    conn.close()

    print("\nSummary")
    for line in summary:
        print(" ", line)


def get_conn():
    return psycopg2.connect(DATABASE_URL)


if __name__ == "__main__":
    main()
