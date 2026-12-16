import { expect, test } from "@playwright/test";

const api = "/api/triage";
const draft = "Спасибо за обращение. Уточним детали заявки.";

test("API отклоняет битый JSON и заявки без текста", async ({ request }) => {
  for (const data of ["{", "null", {}, { text: 5 }, { text: "" }, { text: " \n " }]) {
    const response = await request.post(api, {
      headers: { "Content-Type": "application/json" },
      data,
    });
    expect(response.status(), JSON.stringify(data)).toBe(400);
    expect(await response.json()).toEqual({ status: "invalid_input" });
  }
});

for (const [text, topic] of [
  ["Когда доставка?", "delivery"],
  ["Какая стоимость заказа?", "pricing"],
  ["Как изменить адрес?", "other"],
]) {
  test(`API возвращает тему ${topic} и черновик`, async ({ request }) => {
    const response = await request.post(api, { data: { text } });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ready", topic, draft });
  });
}

for (const text of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
  test(`API отправляет заявку на ручной разбор при ${text}`, async ({ request }) => {
    const response = await request.post(api, { data: { text }, timeout: 900 });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "manual_review", topic: null, draft: null });
  });
}

test("после успешной заявки и сбоя на странице нет прошлого черновика", async ({ page }) => {
  await page.goto("/");
  const message = page.getByLabel("Текст заявки");
  const submit = page.getByRole("button", { name: "Разобрать заявку" });
  const result = page.locator("#result");

  await message.fill("Когда доставка?");
  await submit.click();
  await expect(result).toContainText(draft);
  await expect(result).toContainText("Доставка");

  await message.fill("[timeout]");
  await submit.click();
  await expect(result).toContainText("Нужен ручной разбор");
  await expect(page.locator("body")).not.toContainText(draft);
  await expect(result).not.toContainText("Доставка");
  await expect(message).toHaveValue("[timeout]");
});

test("форма просит ввести текст, если в заявке только пробелы", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Текст заявки").fill("   ");
  await page.getByRole("button", { name: "Разобрать заявку" }).click();
  await expect(page.locator("#result")).toContainText("Введите текст заявки");
});
