# HopMitra Travel Search

## Run locally

```bash
npm install
cp .env.example .env
npm start
```

Open `http://127.0.0.1:4173/`.

## Google integration

Set these in `.env`:

```bash
GOOGLE_MAPS_BROWSER_KEY=your_browser_key
GOOGLE_MAPS_SERVER_KEY=your_server_key
```

- `GOOGLE_MAPS_BROWSER_KEY` is exposed to the browser and should be restricted to your web origins.
- `GOOGLE_MAPS_SERVER_KEY` stays private on the server and should be restricted to the Routes API.

The frontend loads Google Places Autocomplete for the `From` and `To` fields when the browser key is present. The backend calls Google Routes API when the server key is present.

## PostgreSQL + PostGIS

Create a database, enable the schema, and seed demo rides:

```bash
createdb hopmitra
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql
```

Ride search uses PostGIS geography indexes with pickup/dropoff radiuses:

```bash
PICKUP_RADIUS_METERS=15000
DROPOFF_RADIUS_METERS=15000
```

Without Google keys or PostGIS, the app still runs in demo mode with local city coordinates and mock rides.
