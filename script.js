const fallbackPlaces = [
  { label: "Viluppuram, Tamil Nadu", placeId: "demo-viluppuram", lat: 11.9401, lng: 79.4861 },
  { label: "Trichy, Tamil Nadu", placeId: "demo-trichy", lat: 10.7905, lng: 78.7047 },
  { label: "Tiruchirappalli, Tamil Nadu", placeId: "demo-tiruchirappalli", lat: 10.7905, lng: 78.7047 },
  { label: "Chennai, Tamil Nadu", placeId: "demo-chennai", lat: 13.0827, lng: 80.2707 },
  { label: "Madurai, Tamil Nadu", placeId: "demo-madurai", lat: 9.9252, lng: 78.1198 },
  { label: "Pondicherry, India", placeId: "demo-pondicherry", lat: 11.9416, lng: 79.8083 },
  { label: "Coimbatore, Tamil Nadu", placeId: "demo-coimbatore", lat: 11.0168, lng: 76.9558 },
  { label: "Salem, Tamil Nadu", placeId: "demo-salem", lat: 11.6643, lng: 78.146 },
  { label: "Bengaluru, Karnataka", placeId: "demo-bengaluru", lat: 12.9716, lng: 77.5946 }
];

let rides = [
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

const state = {
  from: "Viluppuram, Tamil Nadu",
  to: "Trichy, Tamil Nadu",
  fromPlace: fallbackPlaces[0],
  toPlace: fallbackPlaces[1],
  date: "Today",
  seats: 1,
  sort: "recommended",
  womenOnly: false,
  selectedRide: null,
  route: null
};

const fromInput = document.querySelector("#fromInput");
const toInput = document.querySelector("#toInput");
const dateInput = document.querySelector("#dateInput");
const seatCount = document.querySelector("#seatCount");
const seatWord = document.querySelector("#seatWord");
const summaryRoute = document.querySelector("#summaryRoute");
const summaryDate = document.querySelector("#summaryDate");
const summaryFare = document.querySelector("#summaryFare");
const rideList = document.querySelector("#rideList");
const toast = document.querySelector("#toast");
const fareRange = document.querySelector("#fareRange");
const fareRangeValue = document.querySelector("#fareRangeValue");
const womenToggle = document.querySelector("#womenToggle");
const themeToggle = document.querySelector("#themeToggle");
const routeDistance = document.querySelector("#routeDistance");
const routeDuration = document.querySelector("#routeDuration");
const resultsHeading = document.querySelector("#resultsHeading");
const locationStatus = document.querySelector("#locationStatus");
const rideSearch = document.querySelector("#rideSearch");

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function shortCity(value) {
  return value.split(",")[0].trim() || value.trim() || "Selected city";
}

function formatDate(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  if (!year || !month || !day) {
    return value?.trim() || "Selected date";
  }

  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    day: "numeric",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
}

function normalizeDateForApi(value) {
  if (!value || String(value).toLowerCase() === "today") {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return value;
}

function normalizePlaceKey(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function resolveFallbackPlace(value) {
  const key = normalizePlaceKey(value);
  if (!key) {
    return null;
  }

  return (
    fallbackPlaces.find((place) => normalizePlaceKey(place.label) === key) ||
    fallbackPlaces.find((place) => normalizePlaceKey(place.label).startsWith(key)) ||
    fallbackPlaces.find((place) => normalizePlaceKey(place.label).includes(key)) ||
    null
  );
}

function selectedPlaceFromInput(input, currentPlace) {
  const value = input.value.trim();
  const fallback = resolveFallbackPlace(value);

  if (fallback) {
    return { ...fallback, label: value || fallback.label };
  }

  if (currentPlace && currentPlace.label === value) {
    return currentPlace;
  }

  return null;
}

function getVisibleRides() {
  const visible = rides
    .filter((ride) => Number(ride.seats) >= state.seats)
    .filter((ride) => !state.womenOnly || ride.womenVerified);

  return visible.sort((a, b) => {
    if (state.sort === "earliest") {
      return a.depart.localeCompare(b.depart);
    }

    if (state.sort === "fare") {
      return Number(a.fare) - Number(b.fare);
    }

    return Number(b.score || 0) - Number(a.score || 0);
  });
}

function updateSummary() {
  const from = shortCity(state.from);
  const to = shortCity(state.to);
  const fares = getVisibleRides().map((ride) => Number(ride.fare));
  const bestFare = fares.length ? Math.min(...fares) : 0;

  summaryRoute.innerHTML = `${escapeHTML(from)} &rarr; ${escapeHTML(to)}`;
  summaryDate.textContent = formatDate(state.date);
  summaryFare.textContent = bestFare ? `INR ${bestFare}` : "No rides";
  seatCount.textContent = state.seats;
  seatWord.textContent = state.seats === 1 ? "passenger" : "passengers";
  resultsHeading.textContent = `Curated rides for ${formatDate(state.date).toLowerCase()}`;
}

function updateRouteInsight(route) {
  if (!route) {
    return;
  }

  routeDistance.textContent = `${route.distanceKm} km`;
  routeDuration.textContent = route.durationLabel;
}

function renderRides() {
  const from = shortCity(state.from);
  const to = shortCity(state.to);
  const visibleRides = getVisibleRides();

  rideList.innerHTML = "";

  if (!visibleRides.length) {
    const empty = document.createElement("article");
    empty.className = "ride-card";
    empty.innerHTML = `
      <div class="ride-main">
        <div>
          <p class="eyebrow">No matching rides</p>
          <h3>Try fewer seats or widen the pickup radius.</h3>
        </div>
        <p class="ride-note">We still kept your ${escapeHTML(from)} to ${escapeHTML(to)} search ready.</p>
      </div>
    `;
    rideList.appendChild(empty);
    updateSummary();
    return;
  }

  visibleRides.forEach((ride) => {
    const card = document.createElement("article");
    const selected = state.selectedRide === ride.id || state.selectedRide === ride.driver;
    card.className = "ride-card";
    card.innerHTML = `
      <div class="ride-main">
        <div class="driver">
          <span class="avatar" aria-hidden="true">${escapeHTML(ride.initials)}</span>
          <div>
            <h3>${escapeHTML(ride.driver)}</h3>
            <p>${escapeHTML(ride.rating)} rating, ${escapeHTML(ride.reviews)} reviews</p>
          </div>
        </div>

        <div class="ride-route" aria-label="${escapeHTML(from)} to ${escapeHTML(to)}">
          <div>
            <div class="ride-time">${escapeHTML(ride.depart)}</div>
            <div class="ride-place">${escapeHTML(from)}</div>
          </div>
          <span class="route-rail" aria-hidden="true"></span>
          <div>
            <div class="ride-time">${escapeHTML(ride.duration)}</div>
            <div class="ride-place">Shared ride</div>
          </div>
          <span class="route-rail" aria-hidden="true"></span>
          <div>
            <div class="ride-time">${escapeHTML(ride.arrive)}</div>
            <div class="ride-place">${escapeHTML(to)}</div>
          </div>
        </div>

        <div class="ride-meta">
          <span>${escapeHTML(ride.car)}</span>
          <span>${escapeHTML(ride.seats)} seats left</span>
        </div>

        <p class="ride-note">${escapeHTML(ride.note)}</p>
        <div class="tags">
          ${ride.tags.map((tag, index) => `<span class="tag ${index === 0 ? "warm" : index === 2 ? "plum" : ""}">${escapeHTML(tag)}</span>`).join("")}
        </div>
      </div>

      <div class="ride-side">
        <div class="price">
          <strong>INR ${escapeHTML(ride.fare)}</strong>
          <span>per passenger</span>
        </div>
        <button class="book-button ${selected ? "is-selected" : ""}" type="button" data-ride-id="${escapeHTML(ride.id || ride.driver)}">
          ${selected ? "Reserved" : "Reserve"}
        </button>
      </div>
    `;

    rideList.appendChild(card);
  });

  updateSummary();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2800);
}

function setLocationStatus(message, tone = "neutral") {
  locationStatus.textContent = message;
  locationStatus.dataset.tone = tone;
}

async function searchRides() {
  const fromPlace = selectedPlaceFromInput(fromInput, state.fromPlace);
  const toPlace = selectedPlaceFromInput(toInput, state.toPlace);

  if (!fromPlace || !toPlace) {
    showToast("Select both locations from Google suggestions or the demo city list.");
    setLocationStatus("Select both locations so HopMitra can search by coordinates.", "warning");
    return;
  }

  state.fromPlace = fromPlace;
  state.toPlace = toPlace;
  state.from = fromInput.value.trim() || fromPlace.label;
  state.to = toInput.value.trim() || toPlace.label;
  state.date = dateInput.value || "Today";

  const button = rideSearch.querySelector(".primary-action");
  button.disabled = true;
  button.textContent = "Searching";
  setLocationStatus("Searching rides by coordinates...", "neutral");

  try {
    const response = await fetch("/api/rides/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from: state.fromPlace,
        to: state.toPlace,
        date: normalizeDateForApi(state.date),
        seats: state.seats
      })
    });

    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Ride search failed");
    }

    rides = payload.rides;
    state.route = payload.route;
    state.selectedRide = null;
    updateRouteInsight(payload.route);
    renderRides();
    setLocationStatus(
      `${payload.mode.routing === "google-routes" ? "Google Routes" : "Estimated route"} + ${payload.mode.database === "postgis" ? "PostGIS" : "demo rides"} active.`,
      "success"
    );
    showToast(`Found ${rides.length} rides from ${shortCity(state.from)} to ${shortCity(state.to)}.`);
  } catch (error) {
    const route = estimateRoute(state.fromPlace, state.toPlace);
    state.route = route;
    rides = rides.filter((ride) => Number(ride.seats) >= state.seats);
    updateRouteInsight(route);
    renderRides();
    setLocationStatus("Static demo search active. Connect the Express API for live PostGIS results.", "warning");
    showToast(`Estimated ${route.distanceKm} km from ${shortCity(state.from)} to ${shortCity(state.to)}.`);
  } finally {
    button.disabled = false;
    button.textContent = "Search";
  }
}

function attachGoogleAutocomplete(input, placeKey, config) {
  const autocomplete = new google.maps.places.Autocomplete(input, {
    componentRestrictions: { country: config.region || "in" },
    fields: ["place_id", "formatted_address", "name", "geometry"]
  });

  autocomplete.addListener("place_changed", () => {
    const place = autocomplete.getPlace();
    const location = place.geometry?.location;

    if (!location) {
      return;
    }

    state[placeKey] = {
      label: place.formatted_address || place.name || input.value,
      placeId: place.place_id || "",
      lat: location.lat(),
      lng: location.lng()
    };
    input.value = state[placeKey].label;
    setLocationStatus("Google Places Autocomplete ready.", "success");
  });
}

function loadGoogleMaps(config) {
  return new Promise((resolve, reject) => {
    if (!config.googleMapsBrowserKey) {
      reject(new Error("No browser key"));
      return;
    }

    if (window.google?.maps?.places) {
      resolve();
      return;
    }

    window.__hopMitraGoogleReady = () => resolve();

    const script = document.createElement("script");
    const params = new URLSearchParams({
      key: config.googleMapsBrowserKey,
      libraries: "places",
      callback: "__hopMitraGoogleReady",
      language: config.language || "en",
      region: config.region || "in"
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => reject(new Error("Google Maps script failed"));
    document.head.appendChild(script);
  });
}

async function initializeLocationSearch() {
  try {
    const runtimeConfig = window.HOPMITRA_CONFIG || {};
    const response = await fetch("/api/config");
    const config = { ...runtimeConfig, ...(await response.json()) };

    if (!config.googleMapsBrowserKey) {
      setLocationStatus("Demo city search active. Add GOOGLE_MAPS_BROWSER_KEY for Google Places.", "warning");
      return;
    }

    await loadGoogleMaps(config);
    attachGoogleAutocomplete(fromInput, "fromPlace", config);
    attachGoogleAutocomplete(toInput, "toPlace", config);
    setLocationStatus("Google Places Autocomplete ready.", "success");
  } catch {
    const config = window.HOPMITRA_CONFIG || {};

    if (!config.googleMapsBrowserKey) {
      setLocationStatus("Demo city search active. Google Places is not configured.", "warning");
      return;
    }

    try {
      await loadGoogleMaps(config);
      attachGoogleAutocomplete(fromInput, "fromPlace", config);
      attachGoogleAutocomplete(toInput, "toPlace", config);
      setLocationStatus("Google Places Autocomplete ready.", "success");
    } catch {
      setLocationStatus("Demo city search active. Google Places could not load.", "warning");
    }
  }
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
    source: "static-estimate"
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

function formatDuration(totalSeconds) {
  const minutes = Math.max(1, Math.round(totalSeconds / 60));
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  if (!hours) {
    return `${remainder}m`;
  }

  return `${hours}h ${String(remainder).padStart(2, "0")}m`;
}

rideSearch.addEventListener("submit", (event) => {
  event.preventDefault();
  searchRides();
});

fromInput.addEventListener("input", () => {
  state.fromPlace = resolveFallbackPlace(fromInput.value);
});

toInput.addEventListener("input", () => {
  state.toPlace = resolveFallbackPlace(toInput.value);
});

document.querySelector("#swapRoute").addEventListener("click", () => {
  const nextFromValue = toInput.value;
  const nextFromPlace = state.toPlace;
  toInput.value = fromInput.value;
  fromInput.value = nextFromValue;
  state.toPlace = state.fromPlace;
  state.fromPlace = nextFromPlace;
  state.from = fromInput.value;
  state.to = toInput.value;
  renderRides();
});

document.querySelector("#minusSeat").addEventListener("click", () => {
  state.seats = Math.max(1, state.seats - 1);
  renderRides();
});

document.querySelector("#plusSeat").addEventListener("click", () => {
  state.seats = Math.min(6, state.seats + 1);
  renderRides();
});

if (womenToggle) {
  womenToggle.addEventListener("change", (event) => {
    state.womenOnly = event.target.checked;
    renderRides();
  });
}

document.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".segment").forEach((item) => item.classList.remove("is-active"));
    button.classList.add("is-active");
    state.sort = button.dataset.sort;
    renderRides();
  });
});

rideList.addEventListener("click", (event) => {
  const button = event.target.closest(".book-button");
  if (!button) {
    return;
  }

  state.selectedRide = button.dataset.rideId;
  renderRides();
  showToast(`Ride reserved for ${state.seats} ${state.seats === 1 ? "seat" : "seats"}.`);
});

fareRange.addEventListener("input", (event) => {
  const center = Number(event.target.value);
  fareRangeValue.textContent = `INR ${center - 80} - ${center + 60}`;
});

document.querySelector("#publishButton").addEventListener("click", () => {
  const fare = document.querySelector("#publishFare").value.trim() || "INR 560";
  showToast(`Ride draft ready: ${shortCity(fromInput.value)} to ${shortCity(toInput.value)}, ${fare}.`);
});

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("high-contrast");
  });
}

renderRides();
initializeLocationSearch();
