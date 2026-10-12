type Fetcher = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
const headers = { 'Cache-Control': 'no-store', Vary: 'Cookie' };

export async function proxySession(request: Request, transport: Fetcher = fetch): Promise<Response> {
  const cookie = request.headers.get('cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith('hkdn_access='));
  const token = cookie?.slice('hkdn_access='.length);
  if (!token || !/^[A-Za-z0-9._-]+$/.test(token)) {
    return Response.json({ detail: 'Vui lòng đăng nhập để tiếp tục.' }, { status: 401, headers });
  }
  try {
    const base = new URL(process.env.AUTH_API_URL || process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');
    base.pathname = '/api/v1/me'; base.search = ''; base.hash = '';
    const response = await transport(base, {
      method: 'GET', headers: { Cookie: `hkdn_access=${token}`, Accept: 'application/json' },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return Response.json({ detail: response.status === 401 ? 'Phiên đăng nhập đã hết hạn.' : 'Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại.' }, { status: response.status, headers });
    }
    const data: unknown = await response.json().catch(() => null);
    if (!data || typeof data !== 'object' || !('data' in data)) {
      return Response.json({ detail: 'Phản hồi phiên đăng nhập không hợp lệ.' }, { status: 502, headers });
    }
    return Response.json({ data: data.data }, { headers });
  } catch {
    return Response.json({ detail: 'Không kết nối được máy chủ. Vui lòng thử lại.' }, { status: 503, headers });
  }
}
