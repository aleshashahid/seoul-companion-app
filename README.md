# Seoul Companion

Seoul Companion helps students plan a study-abroad stay in Seoul around their budget. You enter a budget, how long you're staying and what you're interested in. The app ranks programs, finds the best program and housing combinations that fit the budget, and matches you to neighborhoods with nearby cafés, food and study spots.

**Live site:** https://seoul-companion-app.netlify.app

## Data note

The programs, housing options and neighborhood scores are **sample data** entered by hand in the seed files (`backend/seed.sql`, `backend/seed_neighborhoods.sql`). Program and housing costs are illustrative estimates for demonstration purposes, not sourced from official university or housing agency data. Place listings (cafés, restaurants, libraries) come from OpenStreetMap.

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, deployed on Netlify (`frontend/netlify.toml`)
- **Backend:** Python, FastAPI, psycopg2 (raw SQL, no ORM)
- **Database:** PostgreSQL
- **Place data:** OpenStreetMap, through the Overpass API
- **Tests:** pytest

## Features

| Page | What it does | API endpoint |
|---|---|---|
| `/dashboard` (Browse) | Lists every program | `GET /programs` |
| `/recommend` | Ranks every program by how well it fits your budget, duration, interests and preferred areas. You can save the inputs as a profile. | `GET /recommend`, `POST /users` |
| `/optimizer` | Returns the top three program and housing combinations that fit within your total budget | `POST /optimize` |
| `/neighborhoods` | Ranks neighborhoods using sliders for nightlife, shopping, safety, transit and study environment | `GET /neighborhoods/match` |
| `/neighborhoods/[id]` | Lists up to five cafés, five restaurants and five libraries near a neighborhood, each with a map link | `GET /neighborhoods/{id}/places` |

## How the scoring works

All scoring lives in `backend/main.py`. Every score runs from 0 to 1, and the frontend shows it as a percentage.

### Program score (`/recommend`)

A weighted sum of four factors:

| Factor | Weight | How it's scored |
|---|---|---|
| Budget | 0.3 | Within budget: `1 − cost / budget`, so cheaper programs score higher. Over budget: `0.3 − (amount over / budget)`, floored at 0, so a program more than 30% over budget scores 0 on this factor. |
| Interests | 0.3 | The share of your interests that match the program's tags (case-insensitive). 0.5 if you give none. |
| Location | 0.2 | 1 if the program is in one of your preferred areas, otherwise 0. 0.5 if you give none. |
| Duration | 0.2 | `1 − |program months − your months| / your months`, floored at 0. |

### Optimizer (`/optimizer`)

The optimizer tries every program with every housing option. For each pair:

1. **Total cost** = program cost + housing monthly cost × the shorter of the program's length and your stay.
2. Pairs over your total budget are dropped.
3. **Housing fit:** your housing allowance is 40% of your monthly budget (total budget ÷ months × 0.4). Housing above the allowance scores 0.3. Housing within it scores `1 − (monthly cost / allowance) × 0.5`.
4. **Combined score** = program score × 0.7 + housing fit × 0.3.

It returns the three highest-scoring pairs, or a "no combination fits" error if none are within budget.

### Neighborhood match (`/neighborhoods`)

Each neighborhood has a 1–10 score for nightlife, shopping, safety, transit and study environment. Your slider values are the weights. The match is the weighted average of those scores, divided by 10. Sliders left at 0 are ignored. If every slider is at 0, each neighborhood scores 0.5.

## Why places are loaded ahead of time

Place listings are stored in the `places` table by a one-off script, `backend/seed_places.py`. The API only reads that table and never calls OpenStreetMap while a page loads. The public Overpass servers are free and run by volunteers, so any of them can be slow or down. Loading the data ahead of time means a slow or broken map server can't slow down or break the neighborhood pages.

The script:

- tries three Overpass servers in turn
- searches within 600 m of each neighborhood's center, and if every server fails, retries once at 300 m with fewer results
- keeps up to five named places per category
- saves each category separately, so one failed category doesn't discard the ones that worked
- skips categories that already have places, so it's safe to run again

## Running it locally

### Requirements

- Python 3.10 or newer
- Node.js 20.9 or newer (required by Next.js 16)
- A PostgreSQL database, local or hosted

### 1. Database

Create a database, then run the SQL files in `backend/` in this order:

```
1. schema.sql                 # users, programs, housing_options, scholarships tables
2. schema_neighborhoods.sql   # neighborhoods table
3. seed.sql                   # sample programs and housing
4. seed_neighborhoods.sql     # sample neighborhoods
5. add_coordinates.sql        # adds latitude/longitude to neighborhoods
6. schema_places.sql          # places table (needs neighborhoods to exist)
```

For example, with `psql`:

```bash
psql "$DATABASE_URL" -f schema.sql
```

Run the same command for each file, in the order above.

### 2. Backend

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate    macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` containing your database connection string:

```
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME
```

Fill the places table once. This needs internet access, and the script pauses 2 seconds between requests to go easy on the free servers:

```bash
python seed_places.py
```

Start the API:

```bash
uvicorn main:app --reload
```

It runs at http://localhost:8000.

### 3. Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env.local` pointing at the API:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Start the dev server:

```bash
npm run dev
```

Open http://localhost:3000.

The backend only accepts browser requests from the origins listed in `backend/main.py`: `http://localhost:3000` and the live Netlify site. If you run the frontend on another port or domain, add it to `allow_origins`.

## Tests

The scoring and optimizer logic has unit tests in `backend/test_scoring.py`. They don't need a database.

```bash
cd backend
python -m pytest test_scoring.py
```

## Attribution

Place data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). It was fetched with the [Overpass API](https://overpass-api.de/).
