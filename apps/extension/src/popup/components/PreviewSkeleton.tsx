const ROWS = ['company', 'role', 'location', 'salary', 'date', 'link', 'notes'];

/** Same geometry as the preview so nothing jumps when the data arrives. */
export function PreviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Reading the job page" className="flex flex-col p-4">
      <div className="h-(--input-height) animate-skeleton rounded-md bg-surface-sunken" />
      {ROWS.map((r) => (
        <div key={r} className="mt-3 grid grid-cols-[--spacing(20)_minmax(0,1fr)] items-center gap-x-3">
          <div className="h-3 w-14 animate-skeleton rounded-sm bg-surface-sunken" />
          <div className={`animate-skeleton rounded-md bg-surface-sunken ${r === 'notes' ? 'h-16' : 'h-(--input-height)'}`} />
        </div>
      ))}
    </div>
  );
}
