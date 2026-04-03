import clsx from "clsx";

export function StatCard({
  label,
  value,
  helper,
  accent = "mint"
}: {
  label: string;
  value: string;
  helper: string;
  accent?: "mint" | "amber" | "cyan";
}) {
  return (
    <article className={clsx("stat-card", accent)}>
      <p className="stat-label">{label}</p>
      <h3>{value}</h3>
      <p className="stat-helper">{helper}</p>
    </article>
  );
}
