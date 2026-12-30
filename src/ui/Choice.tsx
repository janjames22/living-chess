import { useId, type ReactNode } from 'react'

interface ChoiceProps<T> {
  legend: string
  /** `name` is what a screen reader says, if the label is not enough. */
  options: { value: T; label: ReactNode; name?: string }[]
  value: T
  onChange: (value: T) => void
}

/** A row of buttons of which one is on. */
export function Choice<T extends string | number>({ legend, options, value, onChange }: ChoiceProps<T>) {
  const group = useId()

  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      <div className="segments">
        {options.map((option) => (
          <label key={option.value} className="segment">
            <input
              type="radio"
              name={group}
              aria-label={option.name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
