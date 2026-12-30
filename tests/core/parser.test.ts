import * as fs from "fs";
import * as path from "path";
import axios from "axios";
import { SerpCraft } from "../../src/core/parser";
import { EngineNotSupportedError, NetworkError } from "../../src/errors";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

const googleHtml = fs.readFileSync(
  path.join(__dirname, "../fixtures/google.html"),
  "utf-8"
);
const bingHtml = fs.readFileSync(
  path.join(__dirname, "../fixtures/bing.html"),
  "utf-8"
);
const duckduckgoHtml = fs.readFileSync(
  path.join(__dirname, "../fixtures/duckduckgo.html"),
  "utf-8"
);

function makeAxiosInstance(getHtml?: string, postHtml?: string) {
  return {
    get: jest.fn().mockResolvedValue({ status: 200, data: getHtml ?? "", headers: {} }),
    post: jest.fn().mockResolvedValue({ status: 200, data: postHtml ?? "", headers: {} }),
    defaults: {},
    interceptors: {
      request: { use: jest.fn(), eject: jest.fn() },
      response: { use: jest.fn(), eject: jest.fn() },
    },
  };
}

describe("SerpCraft", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test("routes to Google parser when engine is google", async () => {
    const mockInstance = makeAxiosInstance(googleHtml);
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    const response = await serp.parse({
      query: "typescript tutorials",
      engine: "google",
      numResults: 5,
      retries: 0,
    });

    expect(response.engine).toBe("google");
    expect(mockInstance.get).toHaveBeenCalled();
    expect(mockInstance.post).not.toHaveBeenCalled();
  });

  test("routes to Bing parser when engine is bing", async () => {
    const mockInstance = makeAxiosInstance(bingHtml);
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    const response = await serp.parse({
      query: "typescript tutorials",
      engine: "bing",
      numResults: 5,
      retries: 0,
    });

    expect(response.engine).toBe("bing");
    expect(mockInstance.get).toHaveBeenCalled();
  });

  test("routes to DuckDuckGo parser when engine is duckduckgo", async () => {
    const mockInstance = makeAxiosInstance(undefined, duckduckgoHtml);
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    const response = await serp.parse({
      query: "typescript tutorials",
      engine: "duckduckgo",
      numResults: 5,
      retries: 0,
    });

    expect(response.engine).toBe("duckduckgo");
    expect(mockInstance.post).toHaveBeenCalled();
  });

  test("throws EngineNotSupportedError for invalid engine", async () => {
    const mockInstance = makeAxiosInstance(googleHtml);
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    await expect(
      serp.parse({ query: "test", engine: "yahoo" as "google", retries: 0 })
    ).rejects.toThrow(EngineNotSupportedError);
  });

  test("EngineNotSupportedError has statusCode 400", async () => {
    const mockInstance = makeAxiosInstance(googleHtml);
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    try {
      await serp.parse({ query: "test", engine: "invalid" as "google", retries: 0 });
    } catch (err) {
      expect(err).toBeInstanceOf(EngineNotSupportedError);
      expect((err as EngineNotSupportedError).statusCode).toBe(400);
    }
  });

  test("parseAll returns results from all three engines", async () => {
    const mockInstance = {
      get: jest.fn()
        .mockResolvedValueOnce({ status: 200, data: googleHtml, headers: {} })
        .mockResolvedValueOnce({ status: 200, data: bingHtml, headers: {} }),
      post: jest.fn().mockResolvedValue({ status: 200, data: duckduckgoHtml, headers: {} }),
      defaults: {},
      interceptors: {
        request: { use: jest.fn(), eject: jest.fn() },
        response: { use: jest.fn(), eject: jest.fn() },
      },
    };
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    const response = await serp.parseAll({
      query: "typescript tutorials",
      numResults: 5,
      retries: 0,
    });

    expect(response.engines.google).toBeDefined();
    expect(response.engines.bing).toBeDefined();
    expect(response.engines.duckduckgo).toBeDefined();
    expect(response.combined.length).toBeGreaterThan(0);
    expect(response.query).toBe("typescript tutorials");
  });

  test("parseAll still returns if one engine fails", async () => {
    const networkError = new Error("Connection refused");
    const mockInstance = {
      get: jest.fn()
        .mockRejectedValueOnce(networkError) // google fails
        .mockResolvedValueOnce({ status: 200, data: bingHtml, headers: {} }),
      post: jest.fn().mockResolvedValue({ status: 200, data: duckduckgoHtml, headers: {} }),
      defaults: {},
      interceptors: {
        request: { use: jest.fn(), eject: jest.fn() },
        response: { use: jest.fn(), eject: jest.fn() },
      },
    };
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    const response = await serp.parseAll({
      query: "typescript tutorials",
      numResults: 5,
      retries: 0,
    });

    // Google failed, but bing and duckduckgo should still have results
    expect(response.engines.bing).toBeDefined();
    expect(response.engines.duckduckgo).toBeDefined();
    expect(response.combined.length).toBeGreaterThan(0);
  });

  test("parseAll combined results are sorted by average position", async () => {
    const mockInstance = {
      get: jest.fn()
        .mockResolvedValueOnce({ status: 200, data: googleHtml, headers: {} })
        .mockResolvedValueOnce({ status: 200, data: bingHtml, headers: {} }),
      post: jest.fn().mockResolvedValue({ status: 200, data: duckduckgoHtml, headers: {} }),
      defaults: {},
      interceptors: {
        request: { use: jest.fn(), eject: jest.fn() },
        response: { use: jest.fn(), eject: jest.fn() },
      },
    };
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    const response = await serp.parseAll({
      query: "typescript tutorials",
      numResults: 5,
      retries: 0,
    });

    const positions = response.combined.map((r) => r.position);
    for (let i = 1; i < positions.length; i++) {
      expect(positions[i]).toBeGreaterThan(positions[i - 1]);
    }
  });

  test("parseAll throws when every engine fails", async () => {
    const mockInstance = makeAxiosInstance();
    mockInstance.get.mockRejectedValue(new Error("Connection refused"));
    mockInstance.post.mockRejectedValue(new Error("Connection refused"));
    mockedAxios.create = jest.fn().mockReturnValue(mockInstance);

    const serp = new SerpCraft();
    await expect(serp.parseAll({ query: "test", retries: 0 })).rejects.toThrow(NetworkError);
  });
});
