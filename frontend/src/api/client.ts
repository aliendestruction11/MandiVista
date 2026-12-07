import { Platform } from "react-native";

import { storage } from "@/src/utils/storage";

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export const ACCESS_TOKEN_KEY = "mv.accessToken";
export const REFRESH_TOKEN_KEY = "mv.refreshToken";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function readToken(): Promise<string | null> {
  return storage.secureGet(ACCESS_TOKEN_KEY, "");
}

export async function saveTokens(accessToken: string, refreshToken: string) {
  await storage.secureSet(ACCESS_TOKEN_KEY, accessToken);
  await storage.secureSet(REFRESH_TOKEN_KEY, refreshToken);
}

export async function clearTokens() {
  await storage.secureRemove(ACCESS_TOKEN_KEY);
  await storage.secureRemove(REFRESH_TOKEN_KEY);
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  retryOn401?: boolean;
};

/** Photos are stored as backend-relative paths so the host can change safely. */
export function mediaUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("http")) return path;
  return `${BASE_URL}${path}`;
}

/** Multipart upload. The runtime sets the boundary, so we must not send Content-Type. */
export async function uploadFile<T>(
  path: string,
  file: { uri: string; name: string; type: string },
  fields?: Record<string, string>,
  fieldName = "file",
): Promise<T> {
  const form = new FormData();
  Object.entries(fields ?? {}).forEach(([key, value]) => form.append(key, value));
  if (Platform.OS === "web") {
    const blob = await (await fetch(file.uri)).blob();
    form.append(fieldName, blob, file.name);
  } else {
    form.append(fieldName, { uri: file.uri, name: file.name, type: file.type } as any);
  }

  const token = await readToken();
  const response = await fetch(`${BASE_URL}/api${path}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const text = await response.text();
  const payload = text ? safeParse(text) : null;
  if (!response.ok) {
    throw new ApiError(
      (payload && typeof payload.detail === "string" && payload.detail) || "Upload failed",
      response.status,
    );
  }
  return payload as T;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = "GET", body, auth = false, retryOn401 = true } = options;
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  if (auth) {
    const token = await readToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("network", 0);
  }

  if (response.status === 401 && auth && retryOn401) {
    const refreshed = await tryRefresh();
    if (refreshed) return api<T>(path, { ...options, retryOn401: false });
  }

  const text = await response.text();
  const payload = text ? safeParse(text) : null;

  if (!response.ok) {
    const detail =
      (payload && typeof payload.detail === "string" && payload.detail) ||
      "Something went wrong. Please try again.";
    throw new ApiError(detail, response.status);
  }
  return payload as T;
}

function safeParse(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = await storage.secureGet(REFRESH_TOKEN_KEY, "");
  if (!refreshToken) return false;
  try {
    const data = await api<{ access_token: string; refresh_token: string }>("/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
    });
    await saveTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    await clearTokens();
    return false;
  }
}
