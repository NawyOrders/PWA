import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServoAvatar } from "@/components/servo-avatar";

describe("ServoAvatar", () => {
  it("is exposed as the سيرفو image", () => {
    render(<ServoAvatar size={36} />);

    const image = screen.getByRole("img", { name: "سيرفو" });
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute("width", "36");
    expect(image).toHaveAttribute("height", "36");
    expect(image).toHaveAttribute("viewBox", "0 0 64 64");
  });

  it("uses only theme variables for its paint", () => {
    const source = readFileSync("src/components/servo-avatar.tsx", "utf8");
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(source).not.toMatch(/\brgba?\(/);
    expect(source).not.toMatch(/\b(?:fill|stroke|color)="(?:white|black|red|blue|green|gold|gray|grey|cream|peach)"/i);
  });
});
