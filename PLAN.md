# هوای شهر من implementation plan

The [project statement](STATEMENTS/ie-midterm-weather.pdf) is the source of truth. Increments 1–3 deliver the required app. Increments 4–6 add the three bonus features listed in §1.6. Increment 7 verifies and publishes the submission. Each increment builds on the previous one and runs from a fresh checkout of its commit.

## Run and verify each increment

From the repository root, run `make serve` with Make and Python 3 installed. Open <http://127.0.0.1:8000/> in a browser. Stop the server with Ctrl+C. Use the same URL when checking persistence, because browser storage is scoped to the origin. A live weather check needs access to Open-Meteo from the browser.

The starting checkout serves a Persian RTL page titled `هوای شهر من`. In DevTools Network, reload and check for HTTP 200 on the document, `style.css`, and `script.js`. Check that the title and heading render and that the Console shows no app errors. Use this smoke check at each increment, then run the new checklist and recheck earlier flows affected by the change. Clear the site's storage when starting a clean-state test. Use the [browser test data](#browser-test-data) for exact response shapes, values, delays, and failures.

## 1. Search for a city and see its current weather

**Adds** a Persian RTL search form, city selection, an inline message area, and a live current-weather card. This is the first end-to-end user flow. (§§1.1–1.3.3, 1.4, 1.6, 1.8)

- Submit the form through its button or Enter. Trim the input and make a browser `GET` using `fetch` and `async/await` to `https://geocoding-api.open-meteo.com/v1/search` with the encoded `name`, `count=5`, and `language=fa`. The browser talks directly to Open-Meteo without an account, API key, or app backend.
- For multiple results, show keyboard-operable choices with city, province (`admin1`), and country. Fetch weather using the selected city's latitude and longitude. For one result, load its weather immediately. Treat HTTP 200 with missing `results` or an empty array as no match and show `شهری با این نام پیدا نشد`.
- Use `https://api.open-meteo.com/v1/forecast` with the selected `latitude`, `longitude`, and `timezone=auto`. Request `current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day`. Display city and country, actual and apparent temperatures in °C, humidity in %, wind speed in km/h, and the Persian condition and symbol from the [weather code table](#weather-code-table) in a large card. Define the mapping once for reuse. Use `is_day` to toggle a CSS class on the current-weather card. Define both backgrounds in CSS.
- Keep feedback in the page, including a prompt for blank input. Disable search during a pending geocoding or forecast request and guard against repeat submissions and selections. Restore interaction when the request settles. Handle failed or unreadable responses with inline feedback so users can retry.

**Browser checklist**

- [ ] Fresh load shows the form at the top with a labeled text field and a search button. Tab reaches the field and button. Empty and whitespace-only submissions show a Persian prompt, keep the page in place, and send zero requests. Messages appear in the page without `alert()` dialogs.
- [ ] Submit `تبریز` with the button and `Tabriz` with Enter. Each sends one geocoding GET with the expected decoded name, `count=5`, and `language=fa`. Verify no page navigation or reload. The fixture lets you verify both spellings independently of live search results.
- [ ] Return one result. Verify the forecast request starts automatically and carries the coordinates in that result. Return two same-name cities in different regions. Read city, province, and country on each choice. Verify there is no forecast request until a choice is activated. Choose the second result with the keyboard, then repeat with a pointer and choose the first. Each forecast request uses the corresponding coordinates and the card identifies the selected city and country.
- [ ] Return HTTP 200 with `{}` and then with `{"results":[]}`. The exact no-city message appears both times and no forecast request follows. Search again successfully to verify recovery.
- [ ] Delay geocoding, then delay forecast. Check that the button is disabled during each wait. Try clicking and pressing Enter again, and try activating a second result while the first forecast is pending. Verify that request counts stay unchanged until the operation completes and that the button becomes usable again. Force an HTTP 503 and an unreadable body by setting the fixture body to `undefined`. Verify inline feedback and a successful retry after restoring the response.
- [ ] Compare the current card with the fixture values `0.3 °C`, `−3.5 °C`, `64%`, `6.4 km/h`, and `صاف` with its symbol, allowing localized digits and formatting. Set `is_day` to 0 and then back to 1 across requests. Verify the night and day backgrounds and inspect the toggled CSS class. Check each row of the code table in the card, including `123` for `نامشخص`. Confirm the UI copy is Persian and the document has `dir="rtl"`.

## 2. Add the seven-day forecast and responsive layout

**Adds** seven small forecast cards under the current-weather card, with day names in Persian and a layout that adapts to the 600 px breakpoint. (§§1.2.2, 1.3.4–1.3.5, 1.4)

- Extend the same forecast GET with `daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` and `forecast_days=7`. Read each day by the same index across `daily.time` and the four data arrays. Use the dates as city-local calendar dates when formatting weekdays in `fa-IR`. Label the first card `امروز`.
- Show the mapped symbol, maximum and minimum temperatures in °C, and precipitation probability in % on each card. Use the same weather code mapping as the current card, including the visible `نامشخص` fallback for an unlisted code.
- Lay out all seven cards in one row at 600 CSS px and up. Use Grid or Flexbox with a media query to stack the cards under 600 px and prevent page-level horizontal scrolling.

**Browser checklist**

- [ ] Search and pick a location. Verify one forecast GET with all the current and daily parameters, `timezone=auto`, and `forecast_days=7`. Verify exactly seven cards in returned date order below the main card. The first says `امروز`. For the fixture dates, the second says `چهارشنبه` and the final card says `دوشنبه`. Repeat with the browser set to a timezone west of UTC and verify the weekday labels stay the same.
- [ ] Compare each card's symbol, max, min, and precipitation against the arrays at that card's index. In the fixture, the first card has clouds, `6.1 °C`, `−3.2 °C`, and `0%`, and the second has rain, `6 °C`, `−0.9 °C`, and `3%`. Check the unknown code on the final card. Change city and use a different forecast; confirm both the current card and all seven forecast cards reflect the new response.
- [ ] In the device toolbar, set the viewport to 600 px and a wider desktop width. Verify one row of seven cards at each width. At 599 px and 375 px, verify a single column, no horizontal page scrolling, and usable search and selection controls. Inspect the media query and confirm the document remains RTL.

## 3. Cache forecast responses by coordinates

**Adds** a persistent 30-minute weather cache and an in-page indication of data age. This completes the required weather app. (§1.5)

- Store each successful forecast response and its receipt timestamp in `localStorage`. Build the key from latitude and longitude. When a location is resolved, use the saved forecast if it is younger than 30 minutes. Label it as cached and show its age in minutes. At 30 minutes or older, fetch a new forecast and replace the stored entry on success. Treat an unreadable entry as a miss and keep live weather usable when storage is unavailable.

**Browser checklist**

- [ ] Start with empty site storage. Load a city and confirm one forecast GET plus a stored record containing the forecast response and a current timestamp. The live result shows no cache-age label.
- [ ] Load the same coordinates again, then reload the page and find that location using the other spelling (`تبریز` or `Tabriz`). The typed search still uses geocoding. The forecast GET count stays unchanged. Both weather sections render from storage, and a Persian cache label gives the age in minutes. Use a 29-minute-old timestamp to check the fresh side of the boundary.
- [ ] Select a different city, including a same-name match at different coordinates. Verify a separate request and cache entry and confirm that neither location reuses the other's weather.
- [ ] In DevTools Application → Local Storage, set the saved timestamp to 30 minutes ago and search again. Verify a new forecast GET, updated data and timestamp, and no cache label on the live data. Repeat with an older entry. Corrupt the saved value, then retry and verify a successful request repairs the entry. With site storage blocked, verify a fresh search still displays live weather.

## 4. Recover from network failures with stale data · bonus

**Adds** specific inline request-failure feedback and a stale forecast fallback for the selected city's coordinates. (§1.6)

- Handle rejected `fetch` calls and responses with `response.ok === false` on both endpoints. If the forecast request fails and there is an expired entry for the selected coordinates, show it with `داده‌ی قدیمی` and the failure message. Preserve its original timestamp. A geocoding failure leaves the typed city unresolved, so report the failure and allow retry. Recover normally on the next successful request.

**Browser checklist**

- [ ] Simulate a rejected fetch and an HTTP 503 on geocoding, then repeat both on forecast. On a fresh location, verify a Persian failure message, no dialog, and a usable form after each failure. Restore a successful response and verify that weather renders and the message clears.
- [ ] Save a forecast, age it to 31 minutes, and fail the refresh for those coordinates. Verify the current and daily cards show the saved data with `داده‌ی قدیمی` and the failure message. Check that the cached timestamp stays the same. Fail a forecast for another city with no saved entry and verify that it receives only the error, with no stale cards attributed to that city. Restore success for the original city and verify replacement of its expired entry and removal of the stale label.

## 5. Switch between Celsius and Fahrenheit · bonus

**Adds** a temperature-unit button with a preference that survives reload. (§1.6)

- Default to Celsius on a fresh visit. Convert the current, apparent, daily minimum, and daily maximum temperatures client-side with `°F = °C × 9/5 + 32`. Keep forecast data in its original units and save the preference in `localStorage`. Apply it to live, fresh cached, and stale displays.

**Browser checklist**

- [ ] Check the Celsius default, activate the unit button by keyboard and pointer, and compare all temperature types with the formula. The fixture's `0.3 °C` becomes `32.54 °F` before display rounding. Check a negative apparent temperature and daily minimum as well. Unit labels change with the values. Humidity, wind, precipitation, and condition stay the same, and no request is sent when switching units in either direction. Switch back to Celsius and confirm the starting values return.
- [ ] Select Fahrenheit, reload, and load weather again. Verify °F on live and fresh cached results, and on a stale result after a failed refresh. Recheck that a toggle after any of those results makes no request and preserves the cache or stale indication.

## 6. Reopen the five most recent cities · bonus

**Adds** buttons under the form for up to five distinct cities whose weather was displayed, newest first. (§1.6)

- Record successful displays with city name, region, country, and coordinates. Reopen a city using the saved coordinates through the existing forecast and cache flow, bypassing geocoding. Use coordinates to identify repeat visits and move a revisited city to the front. Preserve the list across reloads and guard its buttons against overlapping requests.

**Browser checklist**

- [ ] Start with empty storage and view weather for six distinct locations. After the first view, check for one button directly below the form. After the sixth, verify the five most recently viewed cities appear in order. A no-match search, an unselected result, or a forecast failure without weather displayed adds no button.
- [ ] Revisit a city already in the list. Confirm that it moves to the front with no duplicate. Two same-name cities with different coordinates remain distinguishable. Reload and confirm the saved order and buttons remain available.
- [ ] Open a recent city by keyboard or pointer. Verify zero geocoding requests. With a fresh cache entry, verify zero forecast requests and a cache label. With an expired entry, verify one forecast request using the saved coordinates. Delay it and try to open another recent city. Verify the request count stays at one while it is pending. Force the refresh to fail and verify the stale fallback and inline error still work. Verify the saved temperature unit applies in each case.

## 7. Publish and verify the submission

**Adds** a public GitHub Pages deployment and the text file with submission links. The full app remains runnable locally. (§§1.7–1.10)

- In a public GitHub repository, place `index.html`, `style.css`, and `script.js` at the root. Select the repository's default branch and root as the Pages source. Keep implementation on a dedicated branch until the reviewed increment is integrated for publication.
- If Open-Meteo is temporarily unavailable during development, the statement allows copying its example responses into `data/search.json` and `data/forecast.json` and temporarily routing requests to those files. Fill in the abbreviated daily dates for a seven-day check. Restore both live endpoints before delivery. If the service is unavailable for more than half the three-day deadline, contact the course staff with an email subject starting with `[IE]` so they can review the deadline.
- Submit the live Pages URL and repository URL in a plain-text file alongside the other submission materials. Verify the last submission commit is before the deadline. Recheck the statement for FAQ updates before delivery.

**Browser and source checklist**

- [ ] Open the public repository and Pages URL in a signed-out browser. Both are accessible. Open the URL from the submission file, reload, and verify the root page loads its stylesheet and script. Verify that Pages is sourced from the default branch's root.
- [ ] Against live Open-Meteo, search a city in Persian and English, select a match, and verify current weather and seven forecast days. In Network confirm both live GET URLs, then repeat a location to check cache behavior. Run the earlier browser checklists locally for controlled edge cases and confirm that the deployed app uses the real service with no test hooks or fixture URLs.
- [ ] Review the three main files. Styles and scripts live in the external files. The code uses vanilla HTML, CSS, and JavaScript, native APIs, and `fetch` with `async/await`. Every CSS block and JavaScript function has an explanatory comment in Persian or English, with Persian comments written in Persian script. Confirm the public and repository URLs in the submission file and check the final commit timestamp.

## Weather code table

Use the statement's groups for both weather sections. Choose a recognizable symbol for each group. In the browser, vary the fixture's current code to check each group and inspect the shared mapping for every listed code.

| Code | Persian description |
| --- | --- |
| 0 | صاف |
| 1, 2 | کمی ابری |
| 3 | ابری |
| 45, 48 | مه |
| 51, 53, 55, 56, 57 | نم‌نم باران |
| 61, 63, 65, 66, 67 | باران |
| 71, 73, 75, 77 | برف |
| 80, 81, 82 | رگبار باران |
| 85, 86 | رگبار برف |
| 95, 96, 99 | رعد و برق |
| Other | نامشخص |

## Browser test data

For deterministic checks, paste this into the DevTools Console after the page has loaded. It substitutes responses for the two API hosts in the current tab and records each attempted request. Use `console.table(weatherTest.calls)` to inspect the recorded URLs. Reload to restore live fetch and paste the snippet again when a check needs controlled data after reload. Use DevTools Network for live-service checks.

```js
(() => {
  const liveFetch = window.fetch.bind(window);
  const tabriz = {
    id: 113646, name: 'تبریز', latitude: 38.08, longitude: 46.2919,
    country: 'ایران', admin1: 'آذربایجان شرقی', timezone: 'Asia/Tehran',
  };
  const test = window.weatherTest = {
    tabriz,
    calls: [],
    search: { body: { results: [tabriz] } },
    forecast: { body: {
      timezone: 'Asia/Tehran',
      current_units: {
        temperature_2m: '°C', apparent_temperature: '°C',
        relative_humidity_2m: '%', wind_speed_10m: 'km/h',
      },
      current: {
        time: '2026-11-10T09:15', temperature_2m: 0.3, apparent_temperature: -3.5,
        relative_humidity_2m: 64, wind_speed_10m: 6.4, weather_code: 0, is_day: 1,
      },
      daily_units: {
        temperature_2m_max: '°C', temperature_2m_min: '°C', precipitation_probability_max: '%',
      },
      daily: {
        time: [10, 11, 12, 13, 14, 15, 16].map(day => `2026-11-${day}`),
        weather_code: [2, 61, 3, 1, 45, 71, 123],
        temperature_2m_max: [6.1, 6, 8.1, 10.6, 11.9, 11.7, 12.3],
        temperature_2m_min: [-3.2, -0.9, -0.4, 1, 3.7, 4.8, 5.2],
        precipitation_probability_max: [0, 3, 10, 15, 20, 25, 30],
      },
    } },
  };

  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const endpoint = {
      'geocoding-api.open-meteo.com': 'search',
      'api.open-meteo.com': 'forecast',
    }[url.hostname];
    if (!endpoint) return liveFetch(input, options);
    const method = options?.method ?? (input instanceof Request ? input.method : 'GET');
    test.calls.push({ endpoint, method, url: url.href });
    const { body, delay = 0, reject = false, status = 200 } = test[endpoint];
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    if (reject) throw new TypeError('Simulated network failure');
    return new Response(JSON.stringify(body), {
      status, headers: { 'Content-Type': 'application/json' },
    });
  };
})();
```

- For two same-name results, use `weatherTest.search.body.results.push({ ...weatherTest.tabriz, id: 2, latitude: 36.44, longitude: 47.89, admin1: 'زنجان' })`. For a missing or empty result list, set `weatherTest.search.body` to `{}` or `{ results: [] }`. Restore it with `{ results: [weatherTest.tabriz] }`. For additional distinct cities, change the fixture's name and coordinates before each search.
- To hold a response, set `weatherTest.search.delay` or `weatherTest.forecast.delay` to `3000` and submit. Set it to `0` afterward. To simulate failures, set `.reject = true` or `.status = 503` on the relevant endpoint. Restore with `.reject = false` and `.status = 200`.
- For day/night and condition tests, edit `weatherTest.forecast.body.current.is_day` or `.weather_code`. For a visible change after a refresh, edit `.temperature_2m`. Once caching exists, use a different set of coordinates or age or clear the cache before requesting a changed response.

## Statement gaps and project decisions

- The introduction refers to the next seven days, while §1.3.4 labels its first card `امروز`. The forecast shows today and the following six days.
- §1.5 gives a fresh age of less than 30 minutes and describes refreshing older entries. The plan treats exactly 30 minutes as expired. §1.6 describes stale recovery for the same city. The app can identify that city once coordinates are available from selection or a recent-city button.
- The statement requires province and country in each choice and gives no behavior for missing fields or untranslated place names. Use a Persian placeholder for a missing geographic field and display the names returned by `language=fa` when a Persian translation is unavailable. Verify these cases by removing `admin1` from a fixture result and using an untranslated name in another. Both results must remain selectable.
- The statement specifies five recent cities and leaves repeat visits and persistence open. The plan keeps the five most recently viewed distinct locations and restores them on reload.
- §1.8 permits libraries and frameworks. The repository's existing `AGENTS.md` imposes the stricter vanilla-only rule. The three main application files satisfy the statement's file layout, and `Makefile` supplies local static hosting.
