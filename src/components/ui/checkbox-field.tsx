import * as Checkbox from "@radix-ui/react-checkbox";
import clsx from "clsx";
import { Check } from "lucide-react";
import { useId } from "react";
import "./form-controls.css";

interface CheckboxFieldProps {
  checked: boolean;
  className?: string;
  description?: string;
  disabled?: boolean;
  label: string;
  name?: string;
  onCheckedChange: (checked: boolean) => void;
}

export function CheckboxField({
  checked,
  className,
  description,
  disabled,
  label,
  name,
  onCheckedChange,
}: CheckboxFieldProps) {
  const controlId = useId();
  const descriptionId = useId();

  return (
    <div className={clsx("form-checkbox", className)} data-disabled={disabled || undefined}>
      <Checkbox.Root
        aria-describedby={description ? descriptionId : undefined}
        checked={checked}
        className="form-checkbox__control"
        disabled={disabled}
        id={controlId}
        name={name}
        onCheckedChange={(nextChecked) => onCheckedChange(nextChecked === true)}
      >
        <Checkbox.Indicator className="form-checkbox__indicator" forceMount>
          <Check aria-hidden="true" size={13} strokeWidth={2.5} />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <label className="form-checkbox__copy" htmlFor={controlId}>
        <span>{label}</span>
        {description ? <small id={descriptionId}>{description}</small> : null}
      </label>
    </div>
  );
}
