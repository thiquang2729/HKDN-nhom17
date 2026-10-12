import { proxySession } from '../../../../lib/session-proxy';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  return proxySession(request);
}
