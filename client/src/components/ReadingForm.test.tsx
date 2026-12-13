import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReadingForm } from "./ReadingForm";

describe("ReadingForm", () => {
  it("shows required error when glucose value is empty", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add reading/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please enter a glucose value.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows range error when glucose value is below 40 or above 600", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const valueInput = screen.getByLabelText(/glucose \(mg\/dl\)/i);
    await user.type(valueInput, "25");
    await user.click(screen.getByRole("button", { name: /add reading/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Value must be between 40 and 600 mg/dl.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows future date error when date is in the future", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <ReadingForm
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    const dateInput = screen.getByLabelText(/date/i);
    await user.clear(dateInput);
    await user.type(dateInput, "2099-01-01");
    await user.type(screen.getByLabelText(/glucose \(mg\/dl\)/i), "120");
    await user.click(screen.getByRole("button", { name: /add reading/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Date cannot be in the future.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits valid reading payload", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <ReadingForm
        editingReading={null}
        onCancelEdit={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.selectOptions(
      screen.getByLabelText(/time slot/i),
      "After lunch",
    );
    await user.type(screen.getByLabelText(/glucose \(mg\/dl\)/i), "142");
    await user.click(screen.getByRole("button", { name: /add reading/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        slot: "After lunch",
        value: 142,
      }),
    );
  });
});
