import { useState, type FormEvent } from "react";
import { READING_SLOTS, type Reading, type ReadingSlotLabel } from "../types";

interface ReadingFormProps {
  editingReading: Reading | null;
  onCancelEdit: () => void;
  onSubmit: (payload: {
    date: string;
    slot: ReadingSlotLabel;
    value: number;
  }) => Promise<void>;
}

function getTodayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

function validateReadingFields(date: string, rawValue: string): string | null {
  if (!rawValue.trim()) {
    return "Please enter a glucose value.";
  }

  const parsed = Number(rawValue.trim());
  if (
    !Number.isFinite(parsed) ||
    !Number.isInteger(parsed) ||
    parsed < 40 ||
    parsed > 600
  ) {
    return "Value must be between 40 and 600 mg/dl.";
  }

  if (!date || date > getTodayIso()) {
    return "Date cannot be in the future.";
  }

  return null;
}

export function ReadingForm({
  editingReading,
  onCancelEdit,
  onSubmit,
}: ReadingFormProps) {
  const [date, setDate] = useState<string>(editingReading?.date ?? getTodayIso());
  const [slot, setSlot] = useState<ReadingSlotLabel>(
    editingReading?.slot ?? READING_SLOTS[0],
  );
  const [value, setValue] = useState<string>(
    editingReading ? String(editingReading.value) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validationError = validateReadingFields(date, value);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        date,
        slot,
        value: Number(value.trim()),
      });
      if (!editingReading) {
        setValue("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save reading.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={editingReading ? "card editing-card" : "card"}>
      <div className="card-header">
        <h2>{editingReading ? "Edit reading" : "Record glucose reading"}</h2>
        {editingReading ? (
          <span className="editing-pill">Editing</span>
        ) : (
          <span className="muted small">40–600 mg/dl</span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="stack-sm" noValidate>
        <label className="field">
          <span>Date</span>
          <input
            type="date"
            aria-label="Date"
            value={date}
            max={getTodayIso()}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Time slot</span>
          <select
            aria-label="Time slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value as ReadingSlotLabel)}
          >
            {READING_SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Glucose (mg/dl)</span>
          <input
            type="number"
            aria-label="Glucose (mg/dl)"
            placeholder="e.g. 115"
            value={value}
            autoFocus={Boolean(editingReading)}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>

        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}

        <div className="button-row">
          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting
              ? "Saving..."
              : editingReading
                ? "Update reading"
                : "Add reading"}
          </button>
          {editingReading && (
            <button
              type="button"
              className="btn secondary"
              onClick={onCancelEdit}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
