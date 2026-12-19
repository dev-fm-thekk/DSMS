import { Construction } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/ui';

/** A screen that is planned for the next phase: the route, menu entry and permission are already in place. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState
        title="This screen is coming next"
        hint="The data is already available from the API. The screen itself is built in the next phase."
        action={<Construction className="size-6 text-slate-400" aria-hidden />}
      />
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md p-8">
      <EmptyState
        title="Page not found"
        hint="The address may be mistyped, or the page may have moved."
      />
    </div>
  );
}
