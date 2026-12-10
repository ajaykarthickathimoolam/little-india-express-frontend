export function QtyStepper({
  value,
  disabled,
  min = 1,
  max = 50,
  onChange,
}: {
  value: number;
  disabled?: boolean;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-full bg-surface px-1 py-1">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-lg text-primary disabled:opacity-40"
      >
        −
      </button>
      <span className="w-8 text-center font-label text-label-lg tabular-nums">{value}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-lg text-primary disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
