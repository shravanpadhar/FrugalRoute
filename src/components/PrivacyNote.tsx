export function PrivacyNote({ id }: { id?: string }) {
  return (
    <p id={id} className="text-sm text-muted">
      Don&apos;t enter personal or confidential information. Free-tier AI providers may use inputs to improve their
      services.
    </p>
  );
}
