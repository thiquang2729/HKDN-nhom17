import { redirect } from 'next/navigation';
import { authWebUrl } from '@/lib/portal-auth';

export default function LoginPage() {
  redirect(authWebUrl('truy-cap'));
}
