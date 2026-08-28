import * as Select from "@radix-ui/react-select";
import clsx from "clsx";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { useId } from "react";
import "./form-controls.css";

export interface SelectOption<Value extends string = string> {
  disabled?: boolean;
  label: string;
  value: Value;
}

interface SelectFieldProps<Value extends string> {
  className?: string;
  disabled?: boolean;
  label: string;
  name?: string;
  onValueChange: (value: Value) => void;
  options: readonly SelectOption<Value>[];
  placeholder?: string;
  value: Value;
}

export function SelectField<Value extends string>({
  className,
  disabled,
  label,
  name,
  onValueChange,
  options,
  placeholder,
  value,
}: SelectFieldProps<Value>) {
  const labelId = useId();

  return (
    <div className={clsx("form-select", className)}>
      <span className="form-control__label" id={labelId}>
        {label}
      </span>
      <Select.Root
        disabled={disabled}
        name={name}
        onValueChange={(nextValue) => onValueChange(nextValue as Value)}
        value={value}
      >
        <Select.Trigger aria-labelledby={labelId} className="form-select__trigger">
          <Select.Value placeholder={placeholder} />
          <Select.Icon asChild>
            <ChevronDown aria-hidden="true" className="form-select__chevron" size={15} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            className="form-select__content"
            collisionPadding={12}
            position="popper"
            sideOffset={6}
          >
            <Select.ScrollUpButton className="form-select__scroll-button">
              <ChevronUp aria-hidden="true" size={14} />
            </Select.ScrollUpButton>
            <Select.Viewport className="form-select__viewport">
              {options.map((option) => (
                <Select.Item
                  className="form-select__item"
                  disabled={option.disabled}
                  key={option.value}
                  value={option.value}
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator className="form-select__indicator">
                    <Check aria-hidden="true" size={14} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
            <Select.ScrollDownButton className="form-select__scroll-button">
              <ChevronDown aria-hidden="true" size={14} />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
