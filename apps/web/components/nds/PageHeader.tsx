export function PageHeader({ title }: { title: string }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="m-0 text-[clamp(1.65rem,2.5vw,2rem)] leading-tight font-semibold tracking-[-.04em] text-foreground [overflow-wrap:anywhere]">{title}</h1>
    </header>
  );
}
