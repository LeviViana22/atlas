import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CheckboxField } from "./checkbox-field";
import { SelectField } from "./select-field";

describe("Atlas form controls", () => {
  it("selects an option with the shared Radix field", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <SelectField
        label="Language"
        onValueChange={onValueChange}
        options={[
          { label: "English", value: "en" },
          { label: "Japanese", value: "ja" },
        ]}
        value="en"
      />,
    );

    await user.click(screen.getByRole("combobox", { name: "Language" }));
    await user.click(screen.getByRole("option", { name: "Japanese" }));

    expect(onValueChange).toHaveBeenCalledWith("ja");
  });

  it("toggles the shared checkbox through its visible label", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<CheckboxField checked={false} label="Favorite" onCheckedChange={onCheckedChange} />);

    await user.click(screen.getByText("Favorite"));

    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});
