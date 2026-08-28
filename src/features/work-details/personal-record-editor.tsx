import { CheckboxField } from "../../components/ui/checkbox-field";
import { SelectField, type SelectOption } from "../../components/ui/select-field";
import type { LibraryStatus, WorkProgress } from "../../domain/work";
import { statusLabels } from "../../domain/work";
import type { EditRecordChange, EditRecordFormState } from "./edit-record-form";

const progressUnits: WorkProgress["unit"][] = ["pages", "chapters", "episodes", "tracks", "hours"];
const statusOptions = (Object.entries(statusLabels) as [LibraryStatus, string][]).map(
  ([value, label]): SelectOption<LibraryStatus> => ({ label, value }),
);
const progressUnitOptions = progressUnits.map(
  (unit): SelectOption<WorkProgress["unit"]> => ({
    label: unit[0].toUpperCase() + unit.slice(1),
    value: unit,
  }),
);

interface PersonalRecordEditorProps {
  form: EditRecordFormState;
  onChange: EditRecordChange;
}

export function PersonalRecordEditor({ form, onChange }: PersonalRecordEditorProps) {
  return (
    <div className="record-dialog__fields record-dialog__fields--personal">
      <SelectField
        label="Status"
        onValueChange={(value) => onChange("status", value)}
        options={statusOptions}
        value={form.status}
      />

      <label>
        <span>Rating out of 10</span>
        <input
          inputMode="decimal"
          max="10"
          min="0"
          onChange={(event) => onChange("rating", event.target.value)}
          placeholder="Not rated"
          step="0.5"
          type="number"
          value={form.rating}
        />
      </label>

      <label>
        <span>Current progress</span>
        <input
          inputMode="decimal"
          min="0"
          onChange={(event) => onChange("progressCurrent", event.target.value)}
          placeholder="Not tracked"
          step="1"
          type="number"
          value={form.progressCurrent}
        />
      </label>

      <label>
        <span>Total progress</span>
        <input
          inputMode="decimal"
          min="1"
          onChange={(event) => onChange("progressTotal", event.target.value)}
          placeholder="Not tracked"
          step="1"
          type="number"
          value={form.progressTotal}
        />
      </label>

      <SelectField
        label="Progress unit"
        onValueChange={(value) => onChange("progressUnit", value)}
        options={progressUnitOptions}
        value={form.progressUnit}
      />

      <CheckboxField
        checked={form.favorite}
        className="record-dialog__favorite"
        label="Favorite"
        onCheckedChange={(checked) => onChange("favorite", checked)}
      />
    </div>
  );
}
