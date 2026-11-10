CREATE TABLE IF NOT EXISTS places (
    id SERIAL PRIMARY KEY,
    neighborhood_id INTEGER NOT NULL REFERENCES neighborhoods(id) ON DELETE CASCADE,
    osm_id BIGINT NOT NULL,                -- OpenStreetMap's own id for the place
    name VARCHAR(200) NOT NULL,
    category VARCHAR(20) NOT NULL CHECK (category IN ('cafe', 'food', 'study')),
    latitude DECIMAL(8,5) NOT NULL,        -- 5 decimals, about 1 m
    longitude DECIMAL(8,5) NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (neighborhood_id, osm_id)       -- the same place can't be stored twice for one neighborhood
);

CREATE INDEX IF NOT EXISTS idx_places_neighborhood ON places(neighborhood_id);
