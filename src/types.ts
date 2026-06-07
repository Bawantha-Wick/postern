export interface KeyValue {
  key: string;
  value: string;
  enabled: boolean;
  type?: 'text' | 'file'; // For FormEntries
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

export type BodyType = 'none' | 'raw' | 'urlencoded' | 'formdata';

export interface RequestSettings {
  timeout_ms: number | null;
  danger_accept_invalid_certs: boolean;
}

export interface HttpRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  headers: KeyValue[];
  params: KeyValue[];
  bodyType: BodyType;
  bodyRaw: string;
  bodyForm: KeyValue[];
  settings: RequestSettings;
}

export interface HttpResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  timeMs: number;
  sizeBytes: number;
  isBinary: boolean;
  error?: string;
}

export interface EnvironmentVariable {
  key: string;
  value: string;
  enabled: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvironmentVariable[];
}

export interface SavedRequest {
  id: string;
  name: string;
  request: HttpRequest;
}

export interface Collection {
  id: string;
  name: string;
  requests: SavedRequest[];
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  request: HttpRequest;
  response: HttpResponse | null;
}

export interface AppData {
  collections: Collection[];
  environments: Environment[];
  history: HistoryItem[];
  activeEnvironmentId: string | null;
  settings: {
    theme: 'dark' | 'light' | 'hc' | 'system';
    defaultTimeoutMs: number;
    sslVerification: boolean;
  };
}
