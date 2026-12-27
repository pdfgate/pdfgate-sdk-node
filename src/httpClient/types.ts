export type ContentType = 'application/json' | 'multipart/form-data';

export interface HttpClientConfig {
  apiKey: string;
  apiUrl: string;
}

export interface HttpRequestParams {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  baseUrl: URL;
  contentType?: ContentType;
  body?: any;
  timeout?: number;
  /**
   * Top-level body fields whose `null` is sent as JSON `null`. Every other
   * `null` is left out of the request.
   */
  nullableKeys?: string[];
}
