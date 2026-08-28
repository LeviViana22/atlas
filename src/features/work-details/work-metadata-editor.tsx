import type { Ref } from "react";
import { SelectField, type SelectOption } from "../../components/ui/select-field";
import type { MediaKind } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import type { EditRecordChange, EditRecordFormState } from "./edit-record-form";

const mediaKindOptions = (Object.entries(mediaKindLabels) as [MediaKind, string][]).map(
  ([value, label]): SelectOption<MediaKind> => ({ label, value }),
);

interface WorkMetadataEditorProps {
  form: EditRecordFormState;
  onChange: EditRecordChange;
  titleInputRef?: Ref<HTMLInputElement>;
}

export function WorkMetadataEditor({ form, onChange, titleInputRef }: WorkMetadataEditorProps) {
  return (
    <div className="record-dialog__fields record-dialog__fields--work">
      <label className="record-dialog__field--wide">
        <span>Title</span>
        <input
          onChange={(event) => onChange("title", event.target.value)}
          ref={titleInputRef}
          required
          value={form.title}
        />
      </label>

      <label className="record-dialog__field--wide">
        <span>Alternate title</span>
        <input
          onChange={(event) => onChange("alternateTitle", event.target.value)}
          value={form.alternateTitle}
        />
      </label>

      <label>
        <span>Creator</span>
        <input
          onChange={(event) => onChange("creator", event.target.value)}
          required
          value={form.creator}
        />
      </label>

      <SelectField
        label="Media type"
        onValueChange={(value) => onChange("kind", value)}
        options={mediaKindOptions}
        value={form.kind}
      />

      <label>
        <span>Release year</span>
        <input
          inputMode="numeric"
          max="9999"
          min="0"
          onChange={(event) => onChange("year", event.target.value)}
          type="number"
          value={form.year}
        />
      </label>

      <label className="record-dialog__field--wide">
        <span>Genres and tags</span>
        <input
          onChange={(event) => onChange("genres", event.target.value)}
          placeholder="Fiction, magical realism"
          value={form.genres}
        />
      </label>

      <label className="record-dialog__field--wide">
        <span>Description</span>
        <textarea
          onChange={(event) => onChange("description", event.target.value)}
          rows={8}
          value={form.description}
        />
      </label>
    </div>
  );
}
