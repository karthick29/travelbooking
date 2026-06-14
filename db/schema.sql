CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_name text NOT NULL,
  driver_initials text NOT NULL,
  rating numeric(2, 1) NOT NULL DEFAULT 5.0,
  review_count integer NOT NULL DEFAULT 0,
  ride_date date NOT NULL,
  departure_time time NOT NULL,
  arrival_time time NOT NULL,
  duration_label text NOT NULL,
  fare_inr integer NOT NULL,
  seats_available integer NOT NULL CHECK (seats_available >= 0),
  car_model text NOT NULL,
  note text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  women_verified boolean NOT NULL DEFAULT false,
  score integer NOT NULL DEFAULT 0,
  origin_label text NOT NULL,
  destination_label text NOT NULL,
  origin_geog geography(Point, 4326) NOT NULL,
  destination_geog geography(Point, 4326) NOT NULL,
  route_geog geography(LineString, 4326)
);

CREATE INDEX IF NOT EXISTS rides_date_seats_idx
  ON rides (ride_date, seats_available);

CREATE INDEX IF NOT EXISTS rides_origin_geog_idx
  ON rides USING gist (origin_geog);

CREATE INDEX IF NOT EXISTS rides_destination_geog_idx
  ON rides USING gist (destination_geog);

CREATE INDEX IF NOT EXISTS rides_route_geog_idx
  ON rides USING gist (route_geog);
