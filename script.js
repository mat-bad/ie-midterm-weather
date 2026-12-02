const searchForm = document.querySelector('#city-search');
const cityInput = document.querySelector('#city-name');
const searchButton = document.querySelector('#search-button');
const message = document.querySelector('#message');
const cityResults = document.querySelector('#city-results');
const cityList = document.querySelector('#city-list');
const cityOptionTemplate = document.querySelector('#city-option');
const weatherCard = document.querySelector('#current-weather');
const weatherTitle = document.querySelector('#weather-title');

const CURRENT_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'wind_speed_10m',
  'weather_code',
  'is_day',
];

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
const numberFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

// Read the JSON from a successful Open-Meteo GET response.
async function requestJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo returned HTTP ${response.status}`);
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

// Fetch the selected location's current conditions using its local timezone.
async function fetchWeather(city) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    current: CURRENT_FIELDS.join(','),
    timezone: 'auto',
  }).toString();
  const response = await requestJson(url);
  const current = response?.current;
  // Incomplete readings cannot be rendered as measurements.
  if (!current || !CURRENT_FIELDS.every(field => Number.isFinite(current[field])) ||
      (current.is_day !== 0 && current.is_day !== 1)) {
    throw new Error('Invalid current weather response');
  }
  return response;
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
  document.querySelector('#temperature').textContent = `${numberFormat.format(current.temperature_2m)} °C`;
  document.querySelector('#feels-like').textContent = `${numberFormat.format(current.apparent_temperature)} °C`;
  document.querySelector('#humidity').textContent = `${numberFormat.format(current.relative_humidity_2m)}٪`;
  document.querySelector('#wind').textContent = `${numberFormat.format(current.wind_speed_10m)} km/h`;
  document.querySelector('#weather-description').textContent = condition.description;
  document.querySelector('#weather-symbol').textContent = condition.symbol;
  weatherCard.classList.toggle('is-night', current.is_day === 0);
  weatherCard.hidden = false;
}

// Use the same weather request and display for automatic and manual city selection.
async function loadWeather(city) {
  weatherCard.hidden = true;
  message.textContent = 'در حال دریافت وضعیت هوا…';
  const response = await fetchWeather(city);
  showCurrentWeather(city, response.current);
  message.textContent = '';
}

// Fetch weather for an explicit choice and return focus to it if the request fails.
async function selectCity(city, button) {
  if (searchButton.disabled) return;

  setPending(true);
  let focusTarget = button;
  try {
    await loadWeather(city);
    focusTarget = weatherTitle;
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
  weatherCard.hidden = true;
  setPending(true);
  message.textContent = 'در حال جست‌وجوی شهر…';
  let focusTarget = cityInput;
  try {
    const cities = await findCities(cityName);
    if (cities.length === 0) {
      message.textContent = 'شهری با این نام پیدا نشد';
    } else if (cities.length === 1) {
      await loadWeather(cities[0]);
      focusTarget = weatherTitle;
    } else {
      showCityChoices(cities);
      message.textContent = '';
      focusTarget = cityList.querySelector('button');
    }
  } catch {
    message.textContent = REQUEST_ERROR;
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
