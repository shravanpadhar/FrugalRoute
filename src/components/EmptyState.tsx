export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card py-8 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}
