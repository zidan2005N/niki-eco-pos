let csrf = "";

export function setCsrf(value) {
  csrf = value || "";
}

export async function api(path, { method = "GET", body, headers } = {}) {
  const requestHeaders = { Accept: "application/json", ...headers };
  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";
  if (!["GET", "HEAD"].includes(method) && csrf) requestHeaders["X-CSRF-Token"] = csrf;
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: requestHeaders,
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return { data: null };
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    if (!response.ok) throw new Error("Terjadi kesalahan.");
    return response;
  }
  const json = await response.json();
  if (!response.ok) {
    const error = new Error(json?.error?.message || "Terjadi kesalahan.");
    error.status = response.status;
    throw error;
  }
  return json;
}
