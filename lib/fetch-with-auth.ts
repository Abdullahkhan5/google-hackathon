export async function fetchWithAuth(input: RequestInfo, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);

  if (res.status !== 401) return res;

  // Try to refresh the access token
  const refreshRes = await fetch('/api/auth/refresh', { method: 'POST' });
  if (!refreshRes.ok) {
    // Refresh failed — redirect to login
    window.location.href = '/login';
    return res;
  }

  // Retry the original request with the new access token cookie
  return fetch(input, init);
}
