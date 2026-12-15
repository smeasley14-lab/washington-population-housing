# Growing Washington

Gonzaga MSBA 604 · Population, housing supply and home values across Washington’s 39 counties, 2010–2025.

## View and rebuild

Open `index.html` with both generated files beside it. Plotly 2.35.2 loads from cdn.plot.ly and requires internet access. No database, application server or API key is needed to view the dashboard.

To regenerate data, install Node.js with npm (tested on Node 26.15.0 on Windows). Run these commands from the project root. In Windows PowerShell, use `npm.cmd` if script execution is restricted.

```sh
npm ci
npm run build
npm test
```

The build runs the two queries in `export.malloy` through the Malloy runtime and an in-memory DuckDB connection. The first query groups by county, region, year and FIPS. The second independently aggregates population and housing by region and year. The CSV parser in `build.cjs` provides independent checks. Only the first Malloy query supplies the dashboard records.

On GitHub Pages the dashboard fetches `./county-year.json` relative to the project URL before initializing any charts. When opening a local file directly, browsers restrict JSON requests, so the page loads `county-year.local.js` containing the same query result. Regenerate both files together. The corrected county geometry remains embedded in the HTML.

## Sources and model

- `wa_county_housing_2010_2025.csv` combines Washington State Office of Financial Management April 1 population and housing-unit estimates with December Zillow Home Value Index (ZHVI) observations. ZHVI estimates typical home values in the 35th–65th percentile range. It measures values rather than transaction prices.
- `wa_county_regions.csv` defines the project’s Western, Central and Eastern Washington assignments and county FIPS codes. Franklin and Benton are both in Central Washington.
- `WA_County_Boundaries.geojson` supplied the county polygons. The embedded copy uses clockwise exterior rings for Plotly. The data build leaves geography unchanged.
- `washington.malloy` defines the county-year source, year restriction, string FIPS and home-value dimensions, population and housing sums, and ZHVI average, minimum, maximum and observation count. At the unique county-year grain the average returns the single observed value or null. `validation.malloy` contains optional endpoint and county summary queries for the Malloy editor.

The browser sums population and units within each year and takes the unweighted median of observed county values. Growth equals 100 × (end / selected start − 1). The index starts at 100. The gap subtracts population growth from housing growth in percentage points. Missing ZHVI stays null. A missing endpoint makes that county’s appreciation unavailable.

## Validation

Both build and test compare each field against the source, check identifiers and regions, enforce 624 unique county-years and 16 missing ZHVI readings, and reconcile all 48 region-year totals. The queries allow one extra row to expose unexpected groups. `npm test` also checks both saved exports against a fresh run without writing them.

For a browser check, expect statewide population of 8,115,100 in 2025. Try Eastern Washington and change the baseline. Both growth indices should begin at 100. Check each map metric, hover a county, then click one county for A and another for B. The outlines should update on both maps without moving the page. The “What Stands Out?” summary compares the two growth rates using unrounded totals. Columbia should show unavailable appreciation from 2010 and a value from 2016 to 2025.

## Publish later with GitHub Pages

1. Rebuild and test. Commit the project files including both exports and `package-lock.json`. Leave `node_modules` ignored.
2. Push the project to the intended GitHub repository with `index.html` in the root.
3. In Settings → Pages, select **Deploy from a branch**, choose the publishing branch and **/(root)**, then save.
4. Open the published project URL. Confirm the JSON request succeeds in the browser Network panel and repeat the browser checks above. Rebuild and commit both outputs after model or source changes. Pages serves the generated files directly.
