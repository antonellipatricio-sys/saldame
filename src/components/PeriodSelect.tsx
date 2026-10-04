import { periodLabel } from '@/lib/format';

interface Props {
  value: string;
  periods: string[];
  onChange: (period: string) => void;
}

export function PeriodSelect({ value, periods, onChange }: Props) {
  const options = periods.includes(value) ? periods : [value, ...periods];
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      Resumen
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-800"
      >
        {options.map((p) => (
          <option key={p} value={p}>
            {periodLabel(p)}
          </option>
        ))}
      </select>
    </label>
  );
}
