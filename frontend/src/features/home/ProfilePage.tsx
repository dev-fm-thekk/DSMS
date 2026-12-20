import { Download, LogOut } from 'lucide-react';
import { Link } from 'react-router';
import { Avatar } from '@/components/art';
import { Button, Card, PageHeader } from '@/components/ui';
import { logout } from '@/lib/auth';
import { humanize } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useTenant } from '@/features/tenant/TenantContext';
import { useInstall } from '@/pwa/InstallPrompt';

export function ProfilePage() {
  const { me, slug } = useTenant();
  const memberships = useSession((s) => s.memberships);
  const install = useInstall();
  return (
    <>
      <PageHeader title="My account" />
      <div className="max-w-md space-y-3">
        <Card className="flex items-center gap-4">
          <Avatar name={me.user.fullName} className="size-14 rounded-full text-xl" />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{me.user.fullName}</p>
            <p className="text-sm text-slate-600">{me.user.phone ?? me.user.email}</p>
            <p className="mt-1 text-sm text-slate-600">
              {me.tenant.profile?.displayName ?? me.tenant.name}:{' '}
              {me.roles.map(humanize).join(', ')}
            </p>
          </div>
        </Card>
        {memberships.length > 1 && (
          <Link
            to="/schools"
            className="flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-medium shadow-sm transition-colors hover:border-slate-400 hover:bg-slate-50"
            aria-label={`Switch school (now ${slug})`}
          >
            Switch school
          </Link>
        )}
        {install.canInstall && (
          <Button variant="secondary" className="w-full" onClick={() => void install.prompt()}>
            <Download className="size-4" aria-hidden /> Install the app
          </Button>
        )}
        <Button
          variant="secondary"
          className="w-full text-red-600 hover:border-red-200 hover:bg-red-50"
          onClick={() => void logout()}
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </Button>
      </div>
    </>
  );
}
