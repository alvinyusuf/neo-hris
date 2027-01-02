export function PageHeader({ title }: { title: string }) {
  return (
    <header className="border-b border-border pt-2 pb-4">
      <h1 className="m-0 tracking-[-.035em] text-foreground [font:var(--type-display)] [overflow-wrap:anywhere]">{title}</h1>
    </header>
  );
}
