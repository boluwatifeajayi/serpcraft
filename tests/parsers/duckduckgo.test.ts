import * as fs from "fs";
import * as path from "path";
import axios from "axios";
import { DuckDuckGoParser } from "../../src/parsers/duckduckgo.parser";
import { HttpClient } from "../../src/utils/http";
import { NoResultsError, NetworkError } from "../../src/errors";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

const fixtureHtml = fs.readFileSync(
  path.join(__dirname, "../fixtures/duckduckgo.html"),
  "utf-8"
);

function makeAxiosInstance() {
  return {
    get: jest.fn(),
    post: jest.fn(),
    defaults: {},
    interceptors: {
      request: { use: jest.fn(), eject: jest.fn() },
      response: { use: jest.fn(), eject: jest.fn() },
    },
  };
}

describe("DuckDuckGoParser", () => {
  let parser: DuckDuckGoParser;
  let mockInstance: ReturnType<typeof makeAxiosInstance>;

  beforeEach(() => {
    mockInstance = makeAxiosInstance();
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);
    const http = new HttpClient();
    parser = new DuckDuckGoParser(http);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test("parse() returns correct number of results", async () => {
    mockInstance.post.mockResolvedValue({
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
    mockInstance.post.mockResolvedValue({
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
    mockInstance.post.mockResolvedValue({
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
    const emptyHtml = "<html><body><div class='results'></div></body></html>";
    mockInstance.post.mockResolvedValue({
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
    mockInstance.post.mockRejectedValue(error);

    await expect(
      parser.parse({ query: "test", numResults: 10, retries: 2 })
    ).rejects.toThrow();

    expect(mockInstance.post).toHaveBeenCalledTimes(3);
  });

  test("response contains correct metadata", async () => {
    mockInstance.post.mockResolvedValue({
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
    expect(response.engine).toBe("duckduckgo");
    expect(typeof response.searchTimeMs).toBe("number");
    expect(response.searchTimeMs).toBeGreaterThanOrEqual(0);
    expect(response.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test("uses POST not GET for DuckDuckGo HTML endpoint", async () => {
    mockInstance.post.mockResolvedValue({
      status: 200,
      data: fixtureHtml,
      headers: {},
    });

    await parser.parse({
      query: "typescript tutorials",
      numResults: 10,
      retries: 0,
    });

    expect(mockInstance.post).toHaveBeenCalled();
    expect(mockInstance.get).not.toHaveBeenCalled();
  });

  test("parseHtml keeps percent-encoding that belongs to the result link", () => {
    const target = "https://example.com/a%2Fb?q=x%26y&off=100%25";
    const html = `<div class="result"><h2 class="result__title"><a href="//duckduckgo.com/l/?uddg=${encodeURIComponent(target)}&rut=1">T</a></h2></div>`;
    expect(parser.parseHtml(html, 10)[0].link).toBe(target);
  });
});
