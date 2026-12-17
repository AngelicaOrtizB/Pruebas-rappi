import { expect, test } from "@playwright/test";

test("el dashboard carga con los KPIs principales", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Disponibilidad de tiendas" })).toBeVisible();
  await expect(page.getByText("67.141 mediciones")).toBeVisible();
  await expect(page.getByText("Pico máximo")).toBeVisible();
  await expect(page.getByText("6,2 M")).toBeVisible();
});

test("el filtro de días recalcula: el 10 feb tiene 4 caídas y la peor es 15:24", async ({ page }) => {
  await page.goto("/");
  const [desde, hasta] = await page.getByRole("combobox").all();
  await desde.selectOption("2026-02-10");
  await hasta.selectOption("2026-02-10");
  const titulo = page.getByRole("heading", { name: "Caídas anómalas (4)" });
  await expect(titulo).toBeVisible();
  const tabla = page.locator("section", { has: titulo });
  await expect(tabla.getByRole("row").nth(1)).toContainText("mar 10 feb 15:24");
});

test("el chat responde con el dato correcto usando la IA", async ({ page }) => {
  await page.goto("/chat");
  await page.getByPlaceholder("Escribe tu pregunta…").fill("¿Cuál fue el máximo de tiendas visibles y cuándo?");
  await page.getByRole("button", { name: "Enviar" }).click();
  const respuesta = page.locator("div.whitespace-pre-wrap").nth(1);
  await expect(respuesta).toContainText("6.198.472", { timeout: 100_000 });
  await expect(page.getByText("Modo demo")).toHaveCount(0);
});

test("el chat se abre en un panel dentro del dashboard y responde", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pregúntale a los datos" }).click();
  const panel = page.getByRole("complementary", { name: "Chat con los datos" });
  await panel.getByPlaceholder("Escribe tu pregunta…").fill("¿Cuál fue el máximo de tiendas visibles y cuándo?");
  await panel.getByRole("button", { name: "Enviar" }).click();
  await expect(panel.locator("div.whitespace-pre-wrap").nth(1)).toContainText("6.198.472", { timeout: 100_000 });
  await expect(page.getByRole("heading", { name: "Disponibilidad de tiendas" })).toBeVisible(); // el dashboard sigue a la vista
});
