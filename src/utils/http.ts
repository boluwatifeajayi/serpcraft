import axios, { AxiosRequestConfig, AxiosInstance } from "axios";
import { getUserAgent } from "./useragent";
import { NetworkError, RateLimitError } from "../errors";

export class HttpClient {
  private client: AxiosInstance;

  constructor(defaults?: AxiosRequestConfig) {
    this.client = axios.create({
      timeout: 15000,
      maxRedirects: 5,
      ...defaults,
    });
  }

  async get(url: string, params?: object): Promise<string> {
    try {
      const response = await this.client.get<string>(url, {
        params,
        headers: {
          "User-Agent": getUserAgent(),
          "Accept-Language": "en-US,en;q=0.9",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "DNT": "1",
          "Connection": "keep-alive",
          "Upgrade-Insecure-Requests": "1",
        },
        responseType: "text",
      });

      if (response.status === 429) {
        const retryAfter = parseInt(response.headers["retry-after"] ?? "60", 10);
        throw new RateLimitError("Rate limited by search engine", retryAfter);
      }

      return response.data as string;
    } catch (err: unknown) {
      if (err instanceof RateLimitError) throw err;
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 429) {
          const retryAfter = parseInt(
            (err.response.headers as Record<string, string>)["retry-after"] ?? "60",
            10
          );
          throw new RateLimitError("Rate limited by search engine", retryAfter);
        }
        throw new NetworkError(
          `HTTP request failed: ${err.message} (${url})`,
          err
        );
      }
      throw new NetworkError(`Unexpected error fetching ${url}`, err);
    }
  }

  async post(url: string, body: string): Promise<string> {
    try {
      const response = await this.client.post<string>(url, body, {
        headers: {
          "User-Agent": getUserAgent(),
          "Accept-Language": "en-US,en;q=0.9",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "DNT": "1",
          "Content-Type": "application/x-www-form-urlencoded",
          "Origin": "https://html.duckduckgo.com",
          "Referer": "https://html.duckduckgo.com/",
        },
        responseType: "text",
      });

      if (response.status === 429) {
        const retryAfter = parseInt(response.headers["retry-after"] ?? "60", 10);
        throw new RateLimitError("Rate limited by search engine", retryAfter);
      }

      return response.data as string;
    } catch (err: unknown) {
      if (err instanceof RateLimitError) throw err;
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 429) {
          const retryAfter = parseInt(
            (err.response.headers as Record<string, string>)["retry-after"] ?? "60",
            10
          );
          throw new RateLimitError("Rate limited by search engine", retryAfter);
        }
        throw new NetworkError(
          `HTTP POST request failed: ${err.message} (${url})`,
          err
        );
      }
      throw new NetworkError(`Unexpected error posting to ${url}`, err);
    }
  }
}
