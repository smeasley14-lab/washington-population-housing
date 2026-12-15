const fs = require('node:fs')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {resolve} = require('node:path')
const {parse} = require('csv-parse/sync')
const {SingleConnectionRuntime} = require('@malloydata/malloy')
const {DuckDBConnection} = require('@malloydata/db-duckdb')

process.chdir(__dirname)
const csv = file => parse(fs.readFileSync(file), {columns:true, bom:true, skip_empty_lines:true})
const key = r => r.county + '/' + r.year
const regionKey = r => r.region + '/' + r.year

function validate(rows, totals) {
  const lookup = new Map(csv('wa_county_regions.csv').map(r => [r.county, r]))
  assert.equal(lookup.size, 39)
  assert.equal(new Set([...lookup.values()].map(r => r.county_fips)).size, 39)
  const expected = new Map()
  const sums = new Map()
  for (const r of csv('wa_county_housing_2010_2025.csv')) {
    const {county, region, county_fips} = r
    assert.deepEqual(lookup.get(county), {county, region, county_fips})
    const year = Number(r.year)
    assert(Number.isInteger(year) && year >= 2010 && year <= 2025)
    const population = Number(r.population)
    const housing_units = Number(r.housing_units)
    assert(population > 0 && housing_units > 0)
    const zhvi_december_usd = r.zhvi_december_usd === '' ? null : Number(r.zhvi_december_usd)
    assert(zhvi_december_usd === null || zhvi_december_usd > 0)
    assert(!expected.has(key(r)), key(r))
    expected.set(key(r), {county, region, year, county_fips, population, housing_units, zhvi_december_usd})
    const s = sums.get(regionKey(r)) || {region, year, total_population:0, total_housing_units:0}
    s.total_population += population
    s.total_housing_units += housing_units
    sums.set(regionKey(r), s)
  }
  assert.equal(expected.size, 624)
  assert.equal(sums.size, 48)
  for (const row of rows) {
    assert.deepEqual(row, expected.get(key(row)), key(row))
    expected.delete(key(row))
  }
  for (const row of totals) {
    assert.deepEqual(row, sums.get(regionKey(row)), regionKey(row))
    sums.delete(regionKey(row))
  }
  assert.equal(expected.size + sums.size, 0)
  assert.equal(rows.filter(r => r.zhvi_december_usd === null).length, 16)
  console.log('Verified 39 counties, 624 county-years, 16 null ZHVI values and 48 region-year totals.')
}

async function build() {
  const connection = new DuckDBConnection('duckdb', ':memory:', __dirname)
  try {
    const runtime = new SingleConnectionRuntime({
      connection, urlReader: {readURL: url => fs.promises.readFile(url, 'utf8')}
    })
    const model = runtime.loadModel(pathToFileURL(resolve('export.malloy')))
    async function query(index) {
      const result = await model.loadQueryByIndex(index).run({rowLimit:1000})
      return result.data.toObject().map(row => Object.fromEntries(
        Object.entries(row).map(([k,v]) => [k, typeof v === 'bigint' ? Number(v) : v])
      ))
    }
    const rows = await query(0)
    validate(rows, await query(1))
    const json = JSON.stringify(rows)
    const outputs = {
      'county-year.json': json + '\n',
      'county-year.local.js': 'window.localCountyYears = ' + json + ';\n'
    }
    for (const [file, content] of Object.entries(outputs)) {
      if (process.argv.includes('--check')) {
        assert(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n') === content, 'Stale ' + file)
      } else fs.writeFileSync(file, content)
    }
    console.log(process.argv.includes('--check') ? 'Exports match Malloy.' : 'Wrote JSON and local file companion.')
  } finally {
    await connection.close()
  }
}
build().catch(error => { console.error(error); process.exitCode = 1 })
