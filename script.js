const searchForm = document.querySelector('#city-search');
const cityInput = document.querySelector('#city-name');
const searchButton = document.querySelector('#search-button');
const message = document.querySelector('#message');
const cityResults = document.querySelector('#city-results');
const cityList = document.querySelector('#city-list');
const cityOptionTemplate = document.querySelector('#city-option');
const weatherCard = document.querySelector('#current-weather');
const weatherTitle = document.querySelector('#weather-title');
const weatherSource = document.querySelector('#weather-source');
const temperatureUnit = document.querySelector('#temperature-unit');
const forecast = document.querySelector('#forecast');
const forecastDays = document.querySelector('#forecast-days');
const forecastDayTemplate = document.querySelector('#forecast-day');

const CURRENT_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'wind_speed_10m',
  'weather_code',
  'is_day',
];
const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
];
const FORECAST_DAYS = 7;
const MINUTE_MS = 60_000;
const CACHE_MAX_AGE = 30 * MINUTE_MS;
const TEMPERATURE_UNIT_KEY = 'weather:temperature-unit';

const WEATHER_CONDITIONS = [
  { codes: [0], description: 'صاف', symbol: '☀️' },
  { codes: [1, 2], description: 'کمی ابری', symbol: '🌤️' },
  { codes: [3], description: 'ابری', symbol: '☁️' },
  { codes: [45, 48], description: 'مه', symbol: '🌫️' },
  { codes: [51, 53, 55, 56, 57], description: 'نم‌نم باران', symbol: '🌦️' },
  { codes: [61, 63, 65, 66, 67], description: 'باران', symbol: '🌧️' },
  { codes: [71, 73, 75, 77], description: 'برف', symbol: '❄️' },
  { codes: [80, 81, 82], description: 'رگبار باران', symbol: '☔' },
  { codes: [85, 86], description: 'رگبار برف', symbol: '🌨️' },
  { codes: [95, 96, 99], description: 'رعد و برق', symbol: '⛈️' },
];
const UNKNOWN_CONDITION = { description: 'نامشخص', symbol: '؟' };
const UNKNOWN_COUNTRY = 'کشور نامشخص';
const REQUEST_ERROR = 'دریافت اطلاعات ممکن نشد. دوباره تلاش کنید.';
const CITY_SEARCH_ERROR = 'جست‌وجوی شهر انجام نشد. دوباره تلاش کنید.';
const WEATHER_REFRESH_ERROR = 'دریافت وضعیت هوا انجام نشد. دوباره تلاش کنید.';
const numberFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });
const weekdayFormat = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', timeZone: 'UTC' });
let useFahrenheit = readTemperaturePreference();
let displayedWeather = null;

// Distinguish failed requests from responses with unreadable data.
class WeatherRequestError extends Error {}

// Read JSON after confirming the network request and HTTP status succeeded.
async function requestJson(url) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new WeatherRequestError('Open-Meteo could not be reached', { cause: error });
  }
  if (!response.ok) {
    throw new WeatherRequestError(`Open-Meteo returned HTTP ${response.status}`);
  }
  return response.json();
}

// Resolve a Persian or English search term to usable location records.
async function findCities(cityName) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name: cityName, count: '5', language: 'fa' }).toString();
  const response = await requestJson(url);
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    throw new Error('Invalid geocoding response');
  }

  const cities = response.results === undefined ? [] : response.results;
  // Each selectable location needs a name and coordinates for a weather request.
  if (!Array.isArray(cities) || !cities.every(city => (
    typeof city?.name === 'string' && city.name.trim() &&
    Number.isFinite(city.latitude) && Number.isFinite(city.longitude)
  ))) {
    throw new Error('Invalid geocoding results');
  }
  return cities;
}

// Fetch current conditions and seven days in the selected location's timezone.
async function fetchWeather(city) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    current: CURRENT_FIELDS.join(','),
    daily: DAILY_FIELDS.join(','),
    timezone: 'auto',
    forecast_days: FORECAST_DAYS,
  }).toString();
  const response = await requestJson(url);
  if (!isWeatherResponse(response)) {
    throw new Error('Invalid weather response');
  }
  return response;
}

// Validate current measurements and aligned daily data from either source.
function isWeatherResponse(response) {
  const current = response?.current;
  // Incomplete readings cannot be rendered as measurements.
  if (!current || !CURRENT_FIELDS.every(field => Number.isFinite(current[field])) ||
      (current.is_day !== 0 && current.is_day !== 1)) {
    return false;
  }

  const daily = response.daily;
  // Keep date and measurement arrays aligned before rendering their entries by index.
  return isForecastSeries(daily?.time) && daily.time.every(isForecastDate) &&
    DAILY_FIELDS.every(field => isForecastSeries(daily[field]) && daily[field].every(Number.isFinite));
}

// Require one entry per forecast card.
function isForecastSeries(values) {
  return Array.isArray(values) && values.length === FORECAST_DAYS;
}

// Verify the city-local calendar date can be used to format the weekday.
function isForecastDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));
}

// Give matching coordinates one cache entry regardless of the search spelling.
function weatherCacheKey(city) {
  return `weather:forecast:${city.latitude},${city.longitude}`;
}

// Allow a live request if storage is unavailable, corrupt, or invalid.
function readCachedWeather(city) {
  try {
    const saved = JSON.parse(localStorage.getItem(weatherCacheKey(city)));
    if (Number.isFinite(saved?.receivedAt) && saved.receivedAt <= Date.now() &&
        isWeatherResponse(saved.response)) {
      return saved;
    }
  } catch {
    return null;
  }
  return null;
}

// Save the complete response and its receipt time for future searches.
function saveWeather(city, response) {
  try {
    const entry = { receivedAt: Date.now(), response };
    localStorage.setItem(weatherCacheKey(city), JSON.stringify(entry));
  } catch {
    // The live result can still be displayed when storage is blocked or full.
  }
}

// Use Celsius by default, including when browser storage is unavailable.
function readTemperaturePreference() {
  try {
    return localStorage.getItem(TEMPERATURE_UNIT_KEY) === 'F';
  } catch {
    return false;
  }
}

// Convert a Celsius measurement for display while leaving the API value intact.
function formatTemperature(celsius) {
  const value = useFahrenheit ? celsius * 9 / 5 + 32 : celsius;
  const unit = useFahrenheit ? '°F' : '°C';
  return `${numberFormat.format(value)} ${unit}`;
}

// Apply the saved preference to the displayed readings without requesting data.
function toggleTemperatureUnit() {
  if (!displayedWeather) return;

  useFahrenheit = !useFahrenheit;
  try {
    localStorage.setItem(TEMPERATURE_UNIT_KEY, useFahrenheit ? 'F' : 'C');
  } catch {
    // The selected unit can still be used for the current visit.
  }
  renderWeatherReadings(displayedWeather.city, displayedWeather.response);
}

// Use the statement's weather code groups for the text and symbol.
function weatherCondition(code) {
  return WEATHER_CONDITIONS.find(condition => condition.codes.includes(code)) ?? UNKNOWN_CONDITION;
}

// Keep the form and city buttons in the same pending state.
function setPending(pending) {
  searchButton.disabled = pending;
  for (const button of cityList.querySelectorAll('button')) {
    button.disabled = pending;
  }
}

// Create a keyboard-operable choice for each place with its geographic context.
function showCityChoices(cities) {
  for (const city of cities) {
    const option = cityOptionTemplate.content.cloneNode(true);
    const button = option.querySelector('button');
    option.querySelector('.city-name').textContent = city.name;
    option.querySelector('.city-province').textContent = city.admin1 || 'استان نامشخص';
    option.querySelector('.city-country').textContent = city.country || UNKNOWN_COUNTRY;
    // Keep the API location record with the button that selects it.
    button.addEventListener('click', () => selectCity(city, button));
    cityList.append(option);
  }
  cityResults.hidden = false;
}

// Replace the card's readings before showing it with the correct day or night style.
function showCurrentWeather(city, current) {
  const condition = weatherCondition(current.weather_code);
  document.querySelector('#weather-city').textContent = city.name;
  document.querySelector('#weather-country').textContent = city.country || UNKNOWN_COUNTRY;
  document.querySelector('#temperature').textContent = formatTemperature(current.temperature_2m);
  document.querySelector('#feels-like').textContent = formatTemperature(current.apparent_temperature);
  document.querySelector('#humidity').textContent = `${numberFormat.format(current.relative_humidity_2m)}٪`;
  document.querySelector('#wind').textContent = `${numberFormat.format(current.wind_speed_10m)} km/h`;
  document.querySelector('#weather-description').textContent = condition.description;
  document.querySelector('#weather-symbol').textContent = condition.symbol;
  weatherCard.classList.toggle('is-night', current.is_day === 0);
  weatherCard.hidden = false;
}

// Render one card per day using the same condition mapping as the current card.
function showForecast(daily) {
  const cards = document.createDocumentFragment();
  for (const [index, date] of daily.time.entries()) {
    const card = forecastDayTemplate.content.cloneNode(true);
    const day = card.querySelector('time');
    day.dateTime = date;
    // Format date-only values in UTC so the viewer's timezone cannot move the weekday.
    day.textContent = index === 0 ? 'امروز' : weekdayFormat.format(new Date(date));

    const condition = weatherCondition(daily.weather_code[index]);
    card.querySelector('.forecast-symbol').textContent = condition.symbol;
    card.querySelector('.forecast-description').textContent = condition.description;
    card.querySelector('.forecast-high').textContent = formatTemperature(daily.temperature_2m_max[index]);
    card.querySelector('.forecast-low').textContent = formatTemperature(daily.temperature_2m_min[index]);
    card.querySelector('.forecast-rain').textContent = `${numberFormat.format(daily.precipitation_probability_max[index])}٪`;
    cards.append(card);
  }
  forecastDays.replaceChildren(cards);
  forecast.hidden = false;
}

// Hide both weather sections until data for the selected city is ready.
function hideWeather() {
  displayedWeather = null;
  weatherCard.hidden = true;
  forecast.hidden = true;
}

// Render both sections and reflect the selected unit on the toggle.
function renderWeatherReadings(city, response) {
  temperatureUnit.setAttribute('aria-pressed', useFahrenheit);
  showCurrentWeather(city, response.current);
  showForecast(response.daily);
}

// Replace all weather sections and identify the source when readings are saved.
function showWeather(city, response, source = '') {
  displayedWeather = { city, response };
  weatherSource.textContent = source;
  weatherSource.hidden = !source;
  renderWeatherReadings(city, response);
  message.textContent = '';
}

// Load weather and report whether any readings were displayed.
async function loadWeather(city) {
  hideWeather();
  const cached = readCachedWeather(city);
  if (cached) {
    const age = Date.now() - cached.receivedAt;
    if (age < CACHE_MAX_AGE) {
      const minutes = numberFormat.format(Math.floor(age / MINUTE_MS));
      showWeather(city, cached.response, `داده از حافظهٔ موقت · دریافت‌شده ${minutes} دقیقه پیش`);
      return true;
    }
  }

  message.textContent = 'در حال دریافت وضعیت هوا…';
  let response;
  try {
    response = await fetchWeather(city);
  } catch (error) {
    if (!(error instanceof WeatherRequestError)) throw error;

    if (cached) showWeather(city, cached.response, 'داده‌ی قدیمی');
    message.textContent = WEATHER_REFRESH_ERROR;
    return cached !== null;
  }

  saveWeather(city, response);
  showWeather(city, response);
  return true;
}

// Fetch weather for an explicit choice and return focus to it if the request fails.
async function selectCity(city, button) {
  if (searchButton.disabled) return;

  setPending(true);
  let focusTarget = button;
  try {
    if (await loadWeather(city)) focusTarget = weatherTitle;
  } catch {
    message.textContent = REQUEST_ERROR;
  } finally {
    setPending(false);
    focusTarget.focus();
  }
}

// Handle both button and Enter submissions without navigating away.
async function search(event) {
  event.preventDefault();
  if (searchButton.disabled) return;

  const cityName = cityInput.value.trim();
  if (!cityName) {
    cityInput.setAttribute('aria-invalid', 'true');
    message.textContent = 'نام شهر را وارد کنید.';
    cityInput.focus();
    return;
  }

  cityInput.removeAttribute('aria-invalid');
  cityResults.hidden = true;
  cityList.replaceChildren();
  hideWeather();
  setPending(true);
  message.textContent = 'در حال جست‌وجوی شهر…';
  let focusTarget = cityInput;
  try {
    const cities = await findCities(cityName);
    if (cities.length === 0) {
      message.textContent = 'شهری با این نام پیدا نشد';
    } else if (cities.length === 1) {
      if (await loadWeather(cities[0])) focusTarget = weatherTitle;
    } else {
      showCityChoices(cities);
      message.textContent = '';
      focusTarget = cityList.querySelector('button');
    }
  } catch (error) {
    message.textContent = error instanceof WeatherRequestError ? CITY_SEARCH_ERROR : REQUEST_ERROR;
  } finally {
    setPending(false);
    focusTarget.focus();
  }
}

// Remove the validation prompt when the user enters a city name.
function clearInputError() {
  if (cityInput.hasAttribute('aria-invalid') && cityInput.value.trim()) {
    cityInput.removeAttribute('aria-invalid');
    message.textContent = '';
  }
}

searchForm.addEventListener('submit', search);
cityInput.addEventListener('input', clearInputError);
temperatureUnit.addEventListener('click', toggleTemperatureUnit);
