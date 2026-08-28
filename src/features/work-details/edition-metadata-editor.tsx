import { Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { atlasEase } from "../../design-system/motion";
import {
  createDetailId,
  type EditRecordChange,
  type EditRecordFormState,
} from "./edit-record-form";

interface EditionMetadataEditorProps {
  form: EditRecordFormState;
  onChange: EditRecordChange;
}

export function EditionMetadataEditor({ form, onChange }: EditionMetadataEditorProps) {
  const isPublication = form.kind === "book" || form.kind === "manga";
  const updateDetail = (index: number, key: "label" | "value", value: string) => {
    onChange(
      "details",
      form.details.map((detail, detailIndex) =>
        detailIndex === index ? { ...detail, [key]: value } : detail,
      ),
    );
  };

  return (
    <div className="record-dialog__fields record-dialog__fields--edition">
      <label className="record-dialog__field--wide">
        <span>Edition</span>
        <input
          onChange={(event) => onChange("editionLabel", event.target.value)}
          required
          value={form.editionLabel}
        />
      </label>

      <label>
        <span>Display title</span>
        <input
          onChange={(event) => onChange("editionTitle", event.target.value)}
          value={form.editionTitle}
        />
      </label>

      <label>
        <span>Subtitle</span>
        <input
          onChange={(event) => onChange("editionSubtitle", event.target.value)}
          value={form.editionSubtitle}
        />
      </label>

      {isPublication ? (
        <label>
          <span>Publisher</span>
          <input
            onChange={(event) => onChange("editionPublishers", event.target.value)}
            placeholder="Separate multiple values with commas"
            value={form.editionPublishers}
          />
        </label>
      ) : null}

      {form.kind === "album" ? (
        <label>
          <span>Label</span>
          <input
            onChange={(event) => onChange("editionLabels", event.target.value)}
            placeholder="Separate multiple values with commas"
            value={form.editionLabels}
          />
        </label>
      ) : null}

      <label>
        <span>{isPublication ? "Publication date" : "Release date"}</span>
        <input
          onChange={(event) => onChange("editionReleaseDate", event.target.value)}
          value={form.editionReleaseDate}
        />
      </label>

      <label>
        <span>Format</span>
        <input
          onChange={(event) => onChange("editionPhysicalFormat", event.target.value)}
          placeholder={form.kind === "album" ? "CD, vinyl, digital…" : "Hardcover, paperback…"}
          value={form.editionPhysicalFormat}
        />
      </label>

      {isPublication ? (
        <label>
          <span>Pages</span>
          <input
            inputMode="numeric"
            min="1"
            onChange={(event) => onChange("editionPageCount", event.target.value)}
            type="number"
            value={form.editionPageCount}
          />
        </label>
      ) : null}

      {form.kind === "album" ? (
        <>
          <label>
            <span>Catalog number</span>
            <input
              onChange={(event) => onChange("editionCatalogNumbers", event.target.value)}
              value={form.editionCatalogNumbers}
            />
          </label>
          <label>
            <span>Country</span>
            <input
              onChange={(event) => onChange("editionCountries", event.target.value)}
              value={form.editionCountries}
            />
          </label>
          <label>
            <span>Release status</span>
            <input
              onChange={(event) => onChange("editionReleaseStatus", event.target.value)}
              value={form.editionReleaseStatus}
            />
          </label>
          <label>
            <span>Tracks</span>
            <input
              inputMode="numeric"
              min="1"
              onChange={(event) => onChange("editionTrackCount", event.target.value)}
              type="number"
              value={form.editionTrackCount}
            />
          </label>
          <label className="record-dialog__field--wide">
            <span>Barcode</span>
            <input
              onChange={(event) => onChange("barcode", event.target.value)}
              value={form.barcode}
            />
          </label>
        </>
      ) : null}

      <label className="record-dialog__field--wide">
        <span>Languages</span>
        <input
          onChange={(event) => onChange("editionLanguages", event.target.value)}
          placeholder="English, Japanese"
          value={form.editionLanguages}
        />
      </label>

      {isPublication ? (
        <>
          <label>
            <span>ISBN-10</span>
            <input
              onChange={(event) => onChange("isbn10", event.target.value)}
              value={form.isbn10}
            />
          </label>

          <label>
            <span>ISBN-13</span>
            <input
              onChange={(event) => onChange("isbn13", event.target.value)}
              value={form.isbn13}
            />
          </label>
        </>
      ) : null}

      <div className="record-dialog__detail-heading record-dialog__field--wide">
        <span className="record-dialog__field-label">Edition details</span>
        <motion.button
          className="record-dialog__add-detail"
          onClick={() =>
            onChange("details", [...form.details, { id: createDetailId(), label: "", value: "" }])
          }
          type="button"
          whileTap={{ scale: 0.96 }}
        >
          <Plus aria-hidden="true" size={14} />
          Add detail
        </motion.button>
      </div>

      <div className="record-dialog__detail-list record-dialog__field--wide">
        <AnimatePresence initial={false} mode="popLayout">
          {form.details.map((detail, index) => (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="record-dialog__detail-row"
              exit={{ opacity: 0, scale: 0.98, y: -5 }}
              initial={{ opacity: 0, y: -7 }}
              key={detail.id}
              layout="position"
              transition={{ duration: 0.18, ease: atlasEase }}
            >
              <input
                aria-label={`Detail ${index + 1} label`}
                onChange={(event) => updateDetail(index, "label", event.target.value)}
                placeholder="Label"
                value={detail.label}
              />
              <input
                aria-label={`Detail ${index + 1} value`}
                onChange={(event) => updateDetail(index, "value", event.target.value)}
                placeholder="Value"
                value={detail.value}
              />
              <button
                aria-label={`Remove ${detail.label || `detail ${index + 1}`}`}
                className="record-dialog__remove-detail"
                onClick={() =>
                  onChange(
                    "details",
                    form.details.filter((_, detailIndex) => detailIndex !== index),
                  )
                }
                type="button"
              >
                <Trash2 aria-hidden="true" size={14} />
              </button>
            </motion.div>
          ))}
          {form.details.length === 0 ? (
            <motion.span
              animate={{ opacity: 1 }}
              className="record-dialog__empty-details"
              exit={{ opacity: 0 }}
              initial={{ opacity: 0 }}
              key="empty-details"
            >
              No edition details.
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
