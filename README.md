# SERPCRAFT

**Scrape and parse search engine results. Get clean structured JSON back.**

![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![License](https://img.shields.io/badge/license-MIT-yellow)
![Build](https://img.shields.io/badge/build-passing-brightgreen)

---

Getting structured search results programmatically either requires expensive APIs or painful custom scrapers. serpcraft gives you a clean typed interface to Google, Bing, and DuckDuckGo from your terminal or directly in your Node.js project.

---

## Installation

```bash
git clone https://github.com/boluwatifeajayi/serpcraft
cd serpcraft
npm install
npm run build
```

---

## CLI Usage

### Basic search (Google, table output)

```bash
node dist/cli/index.js search "typescript tutorials"
```

```
┌───┬────────────────────────────────────────────────────┬──────────────────────┬──────────────────────────────────────────────────────────────────────────────────┬────────────┐
│ # │ Title                                              │ Domain               │ Description                                                                      │ Engine     │
├───┼────────────────────────────────────────────────────┼──────────────────────┼──────────────────────────────────────────────────────────────────────────────────┼────────────┤
│ 1 │ TypeScript: The Handbook - Official Documentation  │ typescriptlang.org   │ The TypeScript Handbook is intended to be a comprehensive guide to understanding  │ google     │
│ 2 │ TypeScript Tutorial - W3Schools                    │ w3schools.com        │ TypeScript is a strongly typed programming language that builds on JavaScript...  │ google     │
│ 3 │ Learn TypeScript – A Complete Beginner's Guide     │ freecodecamp.org     │ In this beginner's guide you will learn everything you need to know to get sta... │ google     │
└───┴────────────────────────────────────────────────────┴──────────────────────┴──────────────────────────────────────────────────────────────────────────────────┴────────────┘

Query: "typescript tutorials" | Engine: google | Total: About 1,230,000,000 results | Time: 842ms
```

### Search all engines simultaneously

```bash
node dist/cli/index.js search "best pizza london" --engine all
```

```
┌───┬────────────────────────────────────────────────────┬──────────────────────┬──────────────────────────────────────────────────────────────────────────────────┬────────────┐
│ # │ Title                                              │ Domain               │ Description                                                                      │ Engine     │
├───┼────────────────────────────────────────────────────┼──────────────────────┼──────────────────────────────────────────────────────────────────────────────────┼────────────┤
│ 1 │ The 10 Best Pizzas in London - Time Out            │ timeout.com          │ Our food editors have spent years eating their way through London's pizza scene...│ google     │
│ 2 │ Best Pizza Restaurants London 2024 - Eater         │ eater.com            │ The definitive guide to London's best pizza spots, from classic Neapolitan to...  │ bing       │
│ 3 │ Top 10 Pizza Places London - DuckDuckGo            │ tripadvisor.co.uk    │ Find the best pizza in London with reviews from real diners...                   │ duckduckgo │
└───┴────────────────────────────────────────────────────┴──────────────────────┴──────────────────────────────────────────────────────────────────────────────────┴────────────┘

Query: "best pizza london" | Results: 28 | Time: 1243ms
```

### JSON output

```bash
node dist/cli/index.js search "nodejs jobs" --output json
```

```json
{
  "query": "nodejs jobs",
  "engine": "google",
  "totalResults": "About 412,000,000 results (0.38 seconds)",
  "searchTimeMs": 923,
  "results": [
    {
      "position": 1,
      "title": "Node.js Developer Jobs - LinkedIn",
      "link": "https://www.linkedin.com/jobs/node-js-developer-jobs",
      "description": "Find Node.js Developer jobs on LinkedIn. Apply to thousands of remote and on-site roles at top companies hiring now.",
      "displayUrl": "linkedin.com › jobs",
      "engine": "google"
    }
  ],
  "timestamp": "2024-01-15T14:32:10.421Z"
}
```

### CSV output (pipe to file)

```bash
node dist/cli/index.js search "web dev tools" --output csv > results.csv
```

```
position,title,link,description,engine
1,"Top Web Development Tools 2024","https://www.example.com/tools","A curated list of the best web development tools...","google"
2,"Best Developer Tools - GitHub","https://github.com/collections/tools","GitHub's collection of developer productivity tools...","google"
```

### List supported engines

```bash
node dist/cli/index.js engines
```

```
Supported Search Engines:

  ✓ google         Comprehensive results, may rate-limit quickly
  ✓ bing           Good coverage, more lenient rate limiting
  ✓ duckduckgo     Privacy-focused, uses POST HTML endpoint

  tip Use --engine all to query all engines simultaneously.
```

---

## Library Usage

### TypeScript

```typescript
import SerpCraft from "./dist";

const serp = new SerpCraft();

const results = await serp.parse({
  query: "nodejs best practices",
  engine: "google",
  numResults: 10,
});

console.log(results);
```

### Full SearchResponse example

```json
{
  "query": "nodejs best practices",
  "engine": "google",
  "totalResults": "About 985,000,000 results (0.41 seconds)",
  "searchTimeMs": 1104,
  "results": [
    {
      "position": 1,
      "title": "Node.js Best Practices - GitHub",
      "link": "https://github.com/goldbergyoni/nodebestpractices",
      "description": "The largest Node.js best practices list. 90+ best practices, style guides, and architectural tips. Based on top ranked content from Medium, Smashing Magazine...",
      "displayUrl": "github.com › goldbergyoni › nodebestpractices",
      "engine": "google"
    },
    {
      "position": 2,
      "title": "10 Node.js Best Practices You Should Know - RisingStack",
      "link": "https://blog.risingstack.com/nodejs-best-practices/",
      "description": "In this article we cover the most important Node.js best practices for 2024, including project structure, error handling, async patterns, and security.",
      "displayUrl": "blog.risingstack.com › nodejs-best-practices",
      "engine": "google"
    }
  ],
  "timestamp": "2024-01-15T14:35:22.891Z"
}
```

### Query all engines

```typescript
import SerpCraft from "./dist";

const serp = new SerpCraft({ defaultNumResults: 10 });

const all = await serp.parseAll({
  query: "machine learning tutorials",
  numResults: 5,
});

console.log(`Google: ${all.engines.google?.results.length} results`);
console.log(`Bing:   ${all.engines.bing?.results.length} results`);
console.log(`DDG:    ${all.engines.duckduckgo?.results.length} results`);
console.log(`Total combined (deduped + ranked): ${all.combined.length}`);
```

---

## API Reference

### `new SerpCraft(options?)`

| Option | Type | Default | Description |
|---|---|---|---|
| `defaultLanguage` | `string` | `"en"` | Default language code for searches |
| `defaultNumResults` | `number` | `10` | Default number of results to fetch |
| `retries` | `number` | `2` | Number of retry attempts on failure |

### Methods

| Method | Parameters | Returns | Description |
|---|---|---|---|
| `parse(options)` | `ParseOptions` | `Promise<SearchResponse>` | Search a single engine |
| `parseAll(options)` | `Omit<ParseOptions, "engine">` | `Promise<AllEnginesResponse>` | Search all three engines concurrently |

### `ParseOptions`

| Field | Type | Default | Description |
|---|---|---|---|
| `query` | `string` | required | The search query |
| `engine` | `"google" \| "bing" \| "duckduckgo" \| "all"` | `"google"` | Engine to use |
| `numResults` | `number` | `10` | Number of results to return |
| `safeSearch` | `boolean` | `false` | Enable safe search filtering |
| `language` | `string` | `"en"` | Language code (e.g. `"fr"`, `"de"`) |
| `retries` | `number` | `2` | Retry attempts on network/parse failure |

### `SearchResult`

| Field | Type | Description |
|---|---|---|
| `position` | `number` | 1-based rank position |
| `title` | `string` | Result page title |
| `link` | `string` | Full URL of the result |
| `description` | `string` | Snippet or meta description |
| `displayUrl` | `string` | Human-readable URL shown by engine |
| `engine` | `string` | Which engine returned this result |

### `SearchResponse`

| Field | Type | Description |
|---|---|---|
| `query` | `string` | The original query string |
| `engine` | `string` | Engine that was searched |
| `totalResults` | `string` | Total result count string from engine |
| `searchTimeMs` | `number` | Time taken in milliseconds |
| `results` | `SearchResult[]` | Array of parsed results |
| `timestamp` | `string` | ISO 8601 timestamp of the search |

---

## Error Handling

```typescript
import SerpCraft, {
  EngineNotSupportedError,
  NoResultsError,
  NetworkError,
  RateLimitError,
  ParseError,
} from "./dist";

const serp = new SerpCraft();

try {
  const results = await serp.parse({
    query: "my query",
    engine: "google",
  });
  console.log(results);
} catch (err) {
  if (err instanceof RateLimitError) {
    console.log(`Rate limited. Try again in ${err.retryAfter}s`);
  } else if (err instanceof NoResultsError) {
    console.log("No results found");
  } else if (err instanceof NetworkError) {
    console.log("Network failed:", err.originalError);
  } else if (err instanceof ParseError) {
    console.log("Parse failed. Raw HTML:", err.raw.slice(0, 200));
  } else if (err instanceof EngineNotSupportedError) {
    console.log("Bad engine name:", err.message);
  }
}
```

---

## Supported Engines

| Engine | Status | Notes |
|---|---|---|
| Google | Active | Comprehensive results. May rate-limit on frequent requests. Rotate delays recommended. |
| Bing | Active | More lenient rate limiting. Good coverage for most queries. |
| DuckDuckGo | Active | Privacy-focused. Uses HTML POST endpoint. No JS rendering required. |

> **Rate limiting:** All parsers include automatic retry with exponential backoff. For high-volume usage, introduce delays between requests using `randomDelay` from `src/utils/delay.ts`.

---

## Contributing

1. Fork the repo
2. Create a branch: `git checkout -b feature/my-feature`
3. Make your changes with tests
4. Run `npm test` and ensure all tests pass
5. Run `npm run build` and confirm it compiles
6. Open a pull request

---

## License

MIT © Boluwatife Ajayi
