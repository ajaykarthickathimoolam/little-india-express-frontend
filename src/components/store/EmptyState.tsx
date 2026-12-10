export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <section className="card p-8">
      <h1 className="font-headline text-headline-md text-primary">{title}</h1>
      <p className="mt-3 max-w-prose font-body text-body-lg text-muted">{body}</p>
    </section>
  );
}
