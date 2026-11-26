import type { ReactNode } from 'react';

interface PublicLayoutProps {
  header?: ReactNode;
  children: ReactNode;
}

export function PublicLayout({ header, children }: PublicLayoutProps) {
  return (
    <div className="public-shell">
      {header}
      <main className="safe-bottom flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto bg-[#F2F4F7] px-4 py-5 md:px-6 md:py-8 xl:px-8">
        {children}
      </main>
    </div>
  );
}
