import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("Velmora storefront", () => {
  it("renders the main storefront and fallback catalog", () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<App />);
    expect(screen.getByRole("heading", { name: /меньше/i })).toBeTruthy();
    expect(screen.getByText("Керамическая ваза Forma")).toBeTruthy();
  });

  it("registers a customer and opens the authenticated account", async () => {
    vi.stubGlobal("fetch", vi.fn((url: string) => {
      if (url.includes("/api/auth/me")) {
        return Promise.resolve({ ok: true, json: async () => ({ id: 7, name: "Тестовый покупатель", email: "test@example.com" }) });
      }
      if (url.includes("/api/auth/register")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            access_token: "test-token",
            user: { id: 7, name: "Тестовый покупатель", email: "test@example.com" },
          }),
        });
      }
      return Promise.reject(new Error("offline"));
    }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Личный кабинет" }));
    fireEvent.click(screen.getByRole("button", { name: "Регистрация" }));
    fireEvent.change(screen.getByLabelText("Ваше имя"), { target: { value: "Тестовый покупатель" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
    fireEvent.change(screen.getByLabelText("Пароль"), { target: { value: "secure-pass-123" } });
    fireEvent.click(screen.getByRole("button", { name: /создать аккаунт/i }));
    await waitFor(() => expect(screen.getByText(/Здравствуйте, Тестовый покупатель/i)).toBeTruthy());
    expect(localStorage.getItem("velmora_token")).toBe("test-token");
  });
});
