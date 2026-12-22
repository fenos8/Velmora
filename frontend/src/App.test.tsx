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

  it("persists the cart and favorites across a page reload", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const firstRender = render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: "Добавить в избранное" })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /добавить в корзину/i })[0]);
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("velmora_cart") || "{}")["1"]).toBe(1);
      expect(JSON.parse(localStorage.getItem("velmora_favorites") || "[]")).toContain(1);
    });
    firstRender.unmount();
    render(<App />);
    expect(screen.getByRole("button", { name: /в корзине · 1/i })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Убрать из избранного" }).length).toBeGreaterThan(0);
  });

  it("shows the empty-cart state without a checkout action", () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Корзина" }));
    expect(screen.getByText("Пока здесь пусто")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /перейти к оформлению/i })).toBeNull();
    expect(screen.getByRole("button", { name: /перейти к покупкам/i })).toBeTruthy();
  });

  it("creates a demo order from the authenticated cart", async () => {
    localStorage.setItem("velmora_token", "test-token");
    const fetchMock = vi.fn((url: string, options?: RequestInit) => {
      if (url.includes("/api/auth/me")) {
        return Promise.resolve({ ok: true, json: async () => ({ id: 9, name: "Покупатель", email: "buyer@example.com" }) });
      }
      if (url.endsWith("/api/products")) return Promise.reject(new Error("use demo catalog"));
      if (url.endsWith("/api/orders") && options?.method === "POST") {
        return Promise.resolve({ ok: true, json: async () => ({ id: 55, total: 3490, status: "created", created_at: 1760000000, items: [] }) });
      }
      if (url.endsWith("/api/orders")) return Promise.resolve({ ok: true, json: async () => [] });
      return Promise.reject(new Error("unexpected request"));
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: /добавить в корзину/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Корзина" }));
    fireEvent.click(screen.getByRole("button", { name: /перейти к оформлению/i }));
    await waitFor(() => expect(screen.getByText(/Заказ №55 сохранён/i)).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/orders"),
      expect.objectContaining({ method: "POST" }),
    );
    expect(JSON.parse(localStorage.getItem("velmora_cart") || "{}")).toEqual({});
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
