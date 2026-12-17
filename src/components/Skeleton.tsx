export function Skeleton({ className = "h-4" }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded bg-border motion-safe:animate-pulse ${className}`} />;
}
