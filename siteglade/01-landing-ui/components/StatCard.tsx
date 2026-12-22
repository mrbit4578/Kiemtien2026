export function StatCard({ label, value }: { label: string; value: number }) {
  return <article className="card stat"><span>{label}</span><strong>{value}</strong></article>;
}