import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import App from "./App";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Velmora storefront", () => {
  it("renders the main storefront and fallback catalog", () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<App />);
    expect(screen.getByRole("heading", { name: /меньше/i })).toBeTruthy();
    expect(screen.getByText("Керамическая ваза Forma")).toBeTruthy();
  });
});
