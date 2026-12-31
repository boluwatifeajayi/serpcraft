import * as fs from "fs";
import * as path from "path";
import axios from "axios";
import { GoogleParser } from "../../src/parsers/google.parser";
import { HttpClient } from "../../src/utils/http";
import { NoResultsError, NetworkError } from "../../src/errors";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

const fixtureHtml = fs.readFileSync(
  path.join(__dirname, "../fixtures/google.html"),
  "utf-8"
);

function makeAxiosInstance() {
  const instance = {
    get: jest.fn(),
    post: jest.fn(),
    defaults: {},
    interceptors: {
      request: { use: jest.fn(), eject: jest.fn() },
      response: { use: jest.fn(), eject: jest.fn() },
    },
  };
  return instance;
}

describe("GoogleParser", () => {
  let parser: GoogleParser;
  let mockInstance: ReturnType<typeof makeAxiosInstance>;

  beforeEach(() => {
    mockInstance = makeAxiosInstance();
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);
    const http = new HttpClient();
    parser = new GoogleParser(http);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test("parse() returns correct number of results", async () => {
    mockInstance.get.mockResolvedValue({
      status: 200,
      data: fixtureHtml,
      headers: {},
    });

    const response = await parser.parse({
      query: "typescript tutorials",
      numResults: 5,
      retries: 0,
    });

    expect(response.results.length).toBeGreaterThan(0);
    expect(response.results.length).toBeLessThanOrEqual(5);
  });

  test("each result has non-empty title, link, description, position", async () => {
    mockInstance.get.mockResolvedValue({
      status: 200,
      data: fixtureHtml,
      headers: {},
    });

    const response = await parser.parse({
      query: "typescript tutorials",
      numResults: 10,
      retries: 0,
    });

    expect(response.results.length).toBeGreaterThan(0);

    for (const result of response.results) {
      expect(result.title).toBeTruthy();
      expect(result.link).toBeTruthy();
      expect(result.position).toBeGreaterThan(0);
      expect(typeof result.description).toBe("string");
    }
  });

  test("positions are sequential starting from 1", async () => {
    mockInstance.get.mockResolvedValue({
      status: 200,
      data: fixtureHtml,
      headers: {},
    });

    const response = await parser.parse({
      query: "typescript tutorials",
      numResults: 10,
      retries: 0,
    });

    response.results.forEach((result, index) => {
      expect(result.position).toBe(index + 1);
    });
  });

  test("throws NoResultsError on empty HTML", async () => {
    const emptyHtml = "<html><body><div id='search'></div></body></html>";
    mockInstance.get.mockResolvedValue({
      status: 200,
      data: emptyHtml,
      headers: {},
    });

    await expect(
      parser.parse({ query: "empty query", numResults: 10, retries: 0 })
    ).rejects.toThrow(NoResultsError);
  });

  test("retries on NetworkError up to configured limit", async () => {
    const error = new NetworkError("Connection refused", new Error("ECONNREFUSED"));
    mockInstance.get.mockRejectedValue(error);

    await expect(
      parser.parse({ query: "test", numResults: 10, retries: 2 })
    ).rejects.toThrow();

    // 1 original + 2 retries = 3 calls
    expect(mockInstance.get).toHaveBeenCalledTimes(3);
  });

  test("response contains correct metadata", async () => {
    mockInstance.get.mockResolvedValue({
      status: 200,
      data: fixtureHtml,
      headers: {},
    });

    const response = await parser.parse({
      query: "typescript tutorials",
      numResults: 10,
      retries: 0,
    });

    expect(response.query).toBe("typescript tutorials");
    expect(response.engine).toBe("google");
    expect(typeof response.searchTimeMs).toBe("number");
    expect(response.searchTimeMs).toBeGreaterThanOrEqual(0);
    expect(response.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test("parseHtml correctly extracts links starting with http", () => {
    const results = parser.parseHtml(fixtureHtml, 10);
    for (const result of results) {
      expect(result.link).toMatch(/^https?:\/\//);
    }
  });

  test("parseHtml returns a result once when its wrappers also match", () => {
    const result = (n: number) =>
      `<div data-hveid="h${n}"><div class="g"><div jscontroller="j${n}"><a href="https://example.com/${n}"><h3>Title ${n}</h3></a></div><div class="VwiC3b">Text ${n}</div></div></div>`;
    const html = `<div data-hveid="all">${result(1)}${result(2)}${result(3)}</div>`;
    const results = parser.parseHtml(html, 3);
    expect(results.map((r) => [r.link, r.description])).toEqual([
      ["https://example.com/1", "Text 1"],
      ["https://example.com/2", "Text 2"],
      ["https://example.com/3", "Text 3"],
    ]);
  });
});
