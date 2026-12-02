import { requireAdmin } from '@/lib/admin-auth';
import AdminShell from './AdminShell';

export default async function AdminProtectedLayout({ children }) {
  const session = await requireAdmin();

  return (
    <AdminShell adminName={session.user.name}>{children}</AdminShell>
  );
}
