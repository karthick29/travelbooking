import "dotenv/config";

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const port = Number(process.env.PORT || 4173);

const pickupRadiusMeters = Number(process.env.PICKUP_RADIUS_METERS || 15000);
const dropoffRadiusMeters = Number(process.env.DROPOFF_RADIUS_METERS || 15000);

const { Pool } = pg;
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false
    })
  : null;

const fallbackRides = [
  {
    id: "demo-kavya",
    driver: "Kavya Raman",
    initials: "KR",
    rating: "4.9",
    reviews: 128,
    depart: "07:20",
    arrive: "10:20",
    duration: "3h 00m",
    fare: 520,
    seats: 2,
    car: "Hyundai Verna",
    note: "Pickup near Viluppuram Junction. One quick tea stop before Perambalur.",
    tags: ["Instant book", "ID verified", "Quiet ride"],
    womenVerified: true,
    score: 98
  },
  {
    id: "demo-arjun",
    driver: "Arjun Selvam",
    initials: "AS",
    rating: "4.8",
    reviews: 94,
    depart: "08:05",
    arrive: "11:15",
    duration: "3h 10m",
    fare: 480,
    seats: 1,
    car: "Maruti Baleno",
    note: "Compact luggage only. Drop-off close to Trichy Central bus stand.",
    tags: ["Lowest fare", "Fuel split", "Verified car"],
    womenVerified: false,
    score: 91
  },
  {
    id: "demo-nisha",
    driver: "Nisha Iqbal",
    initials: "NI",
    rating: "5.0",
    reviews: 72,
    depart: "09:30",
    arrive: "12:25",
    duration: "2h 55m",
    fare: 610,
    seats: 3,
    car: "Toyota Innova",
    note: "Comfort seats, extra luggage room, flexible city drop near Srirangam.",
    tags: ["Women verified", "Extra luggage", "Top rated"],
    womenVerified: true,
    score: 96
  },
  {
    id: "demo-muthu",
    driver: "Muthu Prakash",
    initials: "MP",
    rating: "4.7",
    reviews: 63,
    depart: "13:10",
    arrive: "16:25",
    duration: "3h 15m",
    fare: 560,
    seats: 2,
    car: "Honda City",
    note: "Afternoon ride with pickup at the bypass and music kept low.",
    tags: ["Verified car", "2 seats", "Flexible pickup"],
    womenVerified: false,
    score: 88
  }
];

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/api/config", (_request, response) => {
  response.json({
    googleMapsBrowserKey: process.env.GOOGLE_MAPS_BROWSER_KEY || "",
    region: process.env.GOOGLE_MAPS_REGION || "in",
    language: process.env.GOOGLE_MAPS_LANGUAGE || "en",
    hasDatabase: Boolean(pool),
    hasRoutesKey: Boolean(process.env.GOOGLE_MAPS_SERVER_KEY)
  });
});

app.get("/api/health", async (_request, response) => {
  const database = await checkDatabase();
  response.json({
    ok: true,
    database,
    routes: Boolean(process.env.GOOGLE_MAPS_SERVER_KEY)
  });
});

app.post("/api/rides/search", async (request, response) => {
  try {
    const search = normalizeSearch(request.body);
    const route = await computeRoute(search.from, search.to);
    const rides = await findRides(search);

    response.json({
      route,
      rides: rides.length ? rides : filterFallbackRides(search),
      mode: {
        database: pool ? "postgis" : "demo",
        routing: process.env.GOOGLE_MAPS_SERVER_KEY ? "google-routes" : "estimated"
      }
    });
  } catch (error) {
    response.status(error.status || 500).json({
      error: error.message || "Unable to search rides"
    });
  }
});

app.get("*", (_request, response) => {
  response.sendFile(path.join(__dirname, "index.html"));
});

app.listen(port, () => {
  console.log(`HopMitra running at http://127.0.0.1:${port}`);
});

function normalizeSearch(body) {
  const from = normalizePlace(body?.from, "from");
  const to = normalizePlace(body?.to, "to");
  const seats = Math.max(1, Math.min(Number(body?.seats || 1), 6));
  const date = normalizeDate(body?.date);

  return { from, to, seats, date };
}

function normalizePlace(place, fieldName) {
  const lat = Number(place?.lat);
  const lng = Number(place?.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    const error = new Error(`Select a valid ${fieldName} location with coordinates.`);
    error.status = 400;
    throw error;
  }

  return {
    label: String(place?.label || place?.name || fieldName).trim(),
    placeId: String(place?.placeId || ""),
    lat,
    lng
  };
}

function normalizeDate(value) {
  if (!value || value === "Today") {
    return new Date().toISOString().slice(0, 10);
  }

  return String(value).slice(0, 10);
}

async function checkDatabase() {
  if (!pool) {
    return "not-configured";
  }

  try {
    await pool.query("SELECT 1");
    return "connected";
  } catch {
    return "unavailable";
  }
}

async function findRides(search) {
  if (!pool) {
    return filterFallbackRides(search);
  }

  try {
    const result = await pool.query(
      `
        WITH search_points AS (
          SELECT
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS pickup,
            ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography AS dropoff
        )
        SELECT
          r.id,
          r.driver_name,
          r.driver_initials,
          r.rating,
          r.review_count,
          to_char(r.departure_time, 'HH24:MI') AS depart,
          to_char(r.arrival_time, 'HH24:MI') AS arrive,
          r.duration_label,
          r.fare_inr,
          r.seats_available,
          r.car_model,
          r.note,
          r.tags,
          r.women_verified,
          r.score,
          ST_Distance(r.origin_geog, sp.pickup) AS pickup_distance_m,
          ST_Distance(r.destination_geog, sp.dropoff) AS dropoff_distance_m
        FROM rides r
        CROSS JOIN search_points sp
        WHERE r.ride_date = $5::date
          AND r.seats_available >= $6
          AND (
            ST_DWithin(r.origin_geog, sp.pickup, $7)
            OR (r.route_geog IS NOT NULL AND ST_DWithin(r.route_geog, sp.pickup, $7))
          )
          AND (
            ST_DWithin(r.destination_geog, sp.dropoff, $8)
            OR (r.route_geog IS NOT NULL AND ST_DWithin(r.route_geog, sp.dropoff, $8))
          )
        ORDER BY r.score DESC, r.fare_inr ASC
        LIMIT 30
      `,
      [
        search.from.lng,
        search.from.lat,
        search.to.lng,
        search.to.lat,
        search.date,
        search.seats,
        pickupRadiusMeters,
        dropoffRadiusMeters
      ]
    );

    return result.rows.map(mapRideRow);
  } catch (error) {
    console.warn("PostGIS ride search failed, using demo rides:", error.message);
    return filterFallbackRides(search);
  }
}

function mapRideRow(row) {
  return {
    id: row.id,
    driver: row.driver_name,
    initials: row.driver_initials,
    rating: Number(row.rating).toFixed(1),
    reviews: Number(row.review_count),
    depart: row.depart,
    arrive: row.arrive,
    duration: row.duration_label,
    fare: Number(row.fare_inr),
    seats: Number(row.seats_available),
    car: row.car_model,
    note: row.note,
    tags: Array.isArray(row.tags) ? row.tags : [],
    womenVerified: Boolean(row.women_verified),
    score: Number(row.score || 0)
  };
}

function filterFallbackRides(search) {
  return fallbackRides.filter((ride) => ride.seats >= search.seats);
}

async function computeRoute(from, to) {
  if (!process.env.GOOGLE_MAPS_SERVER_KEY) {
    return estimateRoute(from, to);
  }

  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_MAPS_SERVER_KEY,
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline"
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
      destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      computeAlternativeRoutes: false,
      languageCode: process.env.GOOGLE_MAPS_LANGUAGE || "en-IN",
      regionCode: (process.env.GOOGLE_MAPS_REGION || "in").toUpperCase()
    })
  });

  if (!response.ok) {
    console.warn(`Google Routes API failed with ${response.status}; using estimated route.`);
    return estimateRoute(from, to);
  }

  const payload = await response.json();
  const route = payload.routes?.[0];

  if (!route) {
    return estimateRoute(from, to);
  }

  return {
    distanceMeters: route.distanceMeters,
    distanceKm: Math.round(route.distanceMeters / 1000),
    durationSeconds: parseDuration(route.duration),
    durationLabel: formatDuration(parseDuration(route.duration)),
    encodedPolyline: route.polyline?.encodedPolyline || "",
    source: "google-routes"
  };
}

function estimateRoute(from, to) {
  const directKm = haversineKm(from, to);
  const roadKm = Math.max(1, Math.round(directKm * 1.28));
  const durationSeconds = Math.round((roadKm / 54) * 3600);

  return {
    distanceMeters: roadKm * 1000,
    distanceKm: roadKm,
    durationSeconds,
    durationLabel: formatDuration(durationSeconds),
    encodedPolyline: "",
    source: "estimated"
  };
}

function haversineKm(from, to) {
  const radiusKm = 6371;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radiusKm * Math.asin(Math.sqrt(a));
}

function toRadians(value) {
  return (value * Math.PI) / 180;
}

function parseDuration(duration) {
  if (!duration) {
    return 0;
  }

  return Number(String(duration).replace("s", "")) || 0;
}

function formatDuration(totalSeconds) {
  const minutes = Math.max(1, Math.round(totalSeconds / 60));
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  if (!hours) {
    return `${remainder}m`;
  }

  return `${hours}h ${String(remainder).padStart(2, "0")}m`;
}
