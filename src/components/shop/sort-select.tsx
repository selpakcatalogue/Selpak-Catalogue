"use client";

/** Sort dropdown that applies as soon as a choice is made (the Apply button still works without JavaScript). */
export function SortSelect({
  id,
  defaultValue,
  options,
  className,
}: {
  id: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select id={id} name="sort" defaultValue={defaultValue} className={className} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
