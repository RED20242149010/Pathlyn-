
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Map,
  AlertCircle,
} from "lucide-react";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

import "./Dashboard.css";
import LiveWeather from "./LiveWeather";
import Navbar from "./components/Navbar";

const API_BASE_URL = "http://localhost:8000";

// Khulna coordinates
const KHULNA_LATITUDE = 22.8456;
const KHULNA_LONGITUDE = 89.5403;

// Open-Meteo API
const WEATHER_API_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${KHULNA_LATITUDE}&longitude=${KHULNA_LONGITUDE}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m&hourly=precipitation_probability&timezone=Asia%2FDhaka`;

// Convert Open-Meteo weather data into the atmospheric
// options supported by the Risk Prediction page.
function determineAtmosphere(weatherCode, rainfall) {
  const code = Number(weatherCode);
  const rain = Number(rainfall) || 0;

  // Thunderstorm
  if ([95, 96, 99].includes(code)) {
    return "Monsoon Downpour";
  }

  // Heavy rain
  if ([65, 67, 82].includes(code) || rain >= 7.5) {
    return "Monsoon Downpour";
  }

  // Drizzle, rain, rain showers, freezing rain
  if (
    [51, 53, 55, 56, 57, 61, 63, 66, 80, 81].includes(code) ||
    rain > 0
  ) {
    return "Heavy Rain";
  }

  // Fog
  if ([45, 48].includes(code)) {
    return "Foggy";
  }

  // Clear sky
  if (code === 0) {
    return "Clear Sky";
  }

  // Partly cloudy, mostly cloudy, overcast
  if ([1, 2, 3].includes(code)) {
    return "Cloudy";
  }

  // Fallback
  return rain > 0 ? "Heavy Rain" : "Clear Sky";
}

function Dashboard() {
  const navigate = useNavigate();

  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const [notice, setNotice] = useState("");

  // LIVE WEATHER STATE
  const [weatherError, setWeatherError] = useState("");

  // CHECK CURRENT DJANGO USER
  useEffect(() => {
    let isMounted = true;

    const checkUser = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/me/`, {
          method: "GET",
          credentials: "include",
        });

        const data = await response.json();

        if (!isMounted) return;

        if (response.ok && data.success && data.authenticated) {
          localStorage.setItem("saferoute_username", data.username);
          localStorage.setItem("saferoute_logged_in", "true");
        } else if (response.status === 401) {
          localStorage.removeItem("saferoute_username");
          localStorage.removeItem("saferoute_logged_in");
        }
      } catch (error) {
        console.error("Could not check Django session:", error);
      }
    };

    checkUser();

    return () => {
      isMounted = false;
    };
  }, []);

  // FETCH LIVE WEATHER AND TRANSFER IT TO RISK PREDICTION
  useEffect(() => {
    let isMounted = true;
    let intervalId;

    const fetchLiveWeather = async () => {
      try {
        const response = await fetch(WEATHER_API_URL);

        if (!response.ok) {
          throw new Error("Unable to retrieve live weather.");
        }

        const data = await response.json();

        if (!data.current) {
          throw new Error("Weather information is unavailable.");
        }

        if (!isMounted) return;

        const current = data.current;

        // Rainfall is measured in millimeters.
        const rainfall = Number(
          current.rain ?? current.precipitation ?? 0
        );

        const atmosphericState = determineAtmosphere(
          current.weather_code,
          rainfall
        );

        // Find the current hour's rainfall probability.
        let rainfallProbability = null;

        if (
          data.hourly?.time &&
          data.hourly?.precipitation_probability
        ) {
          const currentHour = current.time?.slice(0, 13);

          const matchingIndex = data.hourly.time.findIndex(
            (time) => time.slice(0, 13) === currentHour
          );

          if (matchingIndex !== -1) {
            rainfallProbability =
              data.hourly.precipitation_probability[matchingIndex];
          }
        }

        // Weather information transferred to RiskPrediction.jsx.
        const weatherInformation = {
          temperature: current.temperature_2m,
          humidity: current.relative_humidity_2m,
          apparent_temperature: current.apparent_temperature,
          rainfall: rainfall,
          precipitation: current.precipitation,
          rain: current.rain,
          showers: current.showers,
          rainfall_probability: rainfallProbability,
          wind_speed: current.wind_speed_10m,
          weather_code: current.weather_code,
          atmospheric_state: atmosphericState,
          updated_at: current.time,
          location: "Khulna",
        };

        // Temporary browser storage, NOT Django database storage.
        sessionStorage.setItem(
          "saferoute_live_weather",
          JSON.stringify(weatherInformation)
        );

        setWeatherError("");

        console.log(
          "Live weather transferred to Risk Prediction:",
          weatherInformation
        );
      } catch (error) {
        console.error("Live weather error:", error);

        if (isMounted) {
          setWeatherError(
            "Live weather is temporarily unavailable."
          );
        }
      }
    };

    // Fetch immediately when Dashboard opens.
    fetchLiveWeather();

    // Refresh every 5 minutes.
    intervalId = setInterval(fetchLiveWeather, 5 * 60 * 1000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  // RISK PREDICTION NAVIGATION
  const handlePredictSafety = () => {
    setNotice("");
    navigate("/risk-prediction");
  };

  // OTHER MODULE NOTICE
  const handleModuleClick = (moduleName) => {
    setNotice(`${moduleName} module selected.`);
  };

  // INITIALIZE LEAFLET MAP
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const map = L.map(mapRef.current, {
      center: [22.8456, 89.5403],
      zoom: 13,
      scrollWheelZoom: true,
    });

    mapInstanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const createMarker = (color, label) =>
      L.divIcon({
        className: "custom-risk-marker",
        html: `
          <div style="
            background: ${color};
            color: white;
            padding: 6px 10px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 700;
            white-space: nowrap;
            border: 2px solid white;
            box-shadow: 0 2px 6px rgba(0,0,0,0.25);
          ">${label}</div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

    // SHIBBARI
    L.marker([22.8459, 89.5401], {
      icon: createMarker("#08a6c2", "Shibbari - ACTIVE MONITORING"),
    })
      .addTo(map)
      .bindPopup("<strong>Shibbari</strong><br/>Active monitoring");

    // GOLLAMARI
    L.marker([22.8250, 89.5150], {
      icon: createMarker("#ef476f", "Gollamari - HIGH RISK"),
    })
      .addTo(map)
      .bindPopup("<strong>Gollamari</strong><br/>High risk (demo data)");

    // RUPSHA
    L.marker([22.8170, 89.5680], {
      icon: createMarker("#f97316", "Rupsha - HIGH RISK"),
    })
      .addTo(map)
      .bindPopup("<strong>Rupsha</strong><br/>High risk (demo data)");

    // MOYLAPOTA
    L.marker([22.8425, 89.5480], {
      icon: createMarker("#0786f0", "Moylapota"),
    })
      .addTo(map)
      .bindPopup("<strong>Moylapota</strong><br/>Monitoring location");

    const resizeMap = () => map.invalidateSize();
    requestAnimationFrame(resizeMap);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // INSPECT MAP
  const handleInspectMap = () => {
    setNotice("");

    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([22.8456, 89.5403], 14);
      mapInstanceRef.current.invalidateSize();
    }
  };

  return (
    <div className="dashboard-page">

      {/* REUSABLE NAVBAR */}
      <Navbar />

      {/* MAIN DASHBOARD */}
      <main className="dashboard-main">
        <section className="left-column">

          {/* HERO */}
          <div className="dashboard-hero">
            <div className="hero-label">KHULNA OPERATIONS</div>

            <h1>Safe Route Dashboard</h1>

            <p>
              Monitoring structural hazards, heavy traffic congestions,
              and predicting risk levels in real-time across Khulna City.
            </p>
          </div>

          {/* NOTICE */}
          {notice && (
            <div className="dashboard-notice" role="status">
              <span>{notice}</span>

              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss notification"
              >
                ×
              </button>
            </div>
          )}

          {/* WEATHER CONNECTION WARNING */}
          {weatherError && (
            <div className="dashboard-notice" role="status">
              <span>{weatherError}</span>
            </div>
          )}

          {/* SUMMARY CARDS */}
          <div className="score-grid">
            <div className="score-card">
              <div className="score-title">CURRENT SAFETY SCORE</div>

              <div className="score-number-row">
                <span className="score-number">72</span>
                <span className="score-dot red" />
              </div>

              <div className="score-description">
                Classification: High Risk
              </div>
            </div>

            <div className="score-card">
              <div className="score-title">ACTIVE HOTSPOTS</div>

              <div className="score-number-row">
                <span className="score-number">3</span>
                <span className="score-dot orange" />
              </div>

              <div className="score-description">
                Shibbari, Gollamari, Rupsha
              </div>
            </div>
          </div>

          {/* SAFETY ALERT */}
          <div className="safety-alert">
            <div className="alert-circle">
              <AlertCircle size={20} />
            </div>

            <div className="alert-content">
              <strong>1 New Safety Alert Released</strong>

              <p>
                Extreme pavement damage reported near Gollamari Bridge.
                Exercise caution.
              </p>
            </div>
          </div>

          {/* QUICK ACTIONS */}
          <div className="quick-actions-card">
            <h3>Quick Actions</h3>

            <div className="quick-action-buttons">
              <button
                type="button"
                className="predict-button"
                onClick={handlePredictSafety}
              >
                <Plus size={17} />
                Predict Safety
              </button>

              <button
                type="button"
                className="inspect-button"
                onClick={handleInspectMap}
              >
                <Map size={17} />
                Inspect Map
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN */}
        <section className="right-column">

          {/* LEAFLET MAP */}
          <div className="map-card">
            <div className="map-header">
              <div className="map-title">
                <span className="map-live-dot" />
                <strong>Live Khulna Spatial Feeds</strong>
              </div>

              <span className="map-region">
                Region Center: Shibbari
              </span>
            </div>

            <div
              ref={mapRef}
              className="leaflet-map"
              aria-label="Map showing Khulna monitoring locations"
            />
          </div>

          {/* LIVE WEATHER */}
          <LiveWeather />

          {/* LOWER PANELS */}
          <div className="bottom-panels">

            {/* DIAGNOSTIC LOGS */}
            <div className="diagnostic-card">
              <h3>Recent Risk Diagnostic Logs</h3>

              <div className="diagnostic-row">
                <span className="diagnostic-location">
                  Moylapota Inter.
                </span>

                <span className="diagnostic-risk medium">
                  <i />
                  Risk: 42 (Mid)
                </span>
              </div>

              <div className="diagnostic-row">
                <span className="diagnostic-location">
                  Rupsha Highway
                </span>

                <span className="diagnostic-risk high">
                  <i />
                  Risk: 78 (High)
                </span>
              </div>

              <div className="diagnostic-row">
                <span className="diagnostic-location">
                  Gollamari Roundabout
                </span>

                <span className="diagnostic-risk high">
                  <i />
                  Risk: 72 (High)
                </span>
              </div>
            </div>

            {/* WEEKLY CHART */}
            <div className="chart-card">
              <h3>Risk Occurrence Rate (Weekly)</h3>

              <div className="chart-area">

                <div className="bar-group">
                  <div className="bar cyan bar-45" />
                  <span>M</span>
                </div>

                <div className="bar-group">
                  <div className="bar red-bar bar-78" />
                  <span>T</span>
                </div>

                <div className="bar-group">
                  <div className="bar cyan bar-55" />
                  <span>W</span>
                </div>

                <div className="bar-group">
                  <div className="bar red-bar bar-70" />
                  <span>T</span>
                </div>

                <div className="bar-group">
                  <div className="bar cyan bar-62" />
                  <span>F</span>
                </div>

                <div className="bar-group">
                  <div className="bar cyan bar-40" />
                  <span>S</span>
                </div>

                <div className="bar-group">
                  <div className="bar red-bar bar-88" />
                  <span>S</span>
                </div>

              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
