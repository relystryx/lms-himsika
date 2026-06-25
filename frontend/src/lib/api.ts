// HTTP client tipis di atas fetch — selalu menambahkan header Authorization
// jika token diberikan, dan mengembalikan body JSON sesuai envelope ApiResponse.

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type FetchOptions = Omit<RequestInit, 'method'> & {
  token?: string;
  method?: HttpMethod;
};

/** Lempar Error dengan message dari backend (atau fallback default). */
function unwrap(message: unknown): never {
  throw new Error(typeof message === 'string' && message ? message : 'Terjadi kesalahan jaringan');
}

/** Request JSON standar (GET / POST / PUT / PATCH / DELETE). */
export async function apiClient<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...rest,
  });

  const data = await res.json().catch(() => ({}) as Record<string, unknown>);
  if (!res.ok) unwrap((data as { message?: string }).message);
  return data as T;
}

/** Upload FormData (multipart). Browser yang menentukan boundary, jangan set Content-Type manual. */
export async function apiUpload<T>(
  endpoint: string,
  formData: FormData,
  token: string,
  method: Extract<HttpMethod, 'POST' | 'PATCH' | 'PUT'> = 'POST',
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await res.json().catch(() => ({}) as Record<string, unknown>);
  if (!res.ok) unwrap((data as { message?: string }).message);
  return data as T;
}
