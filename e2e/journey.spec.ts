import path from "node:path";
import { expect, test } from "@playwright/test";

const fixture = (name: string) => path.join(__dirname, "fixtures", name);

test("jornada completa: cor, nome + logo, revisão, aprovação, arquivos e pedido simulado", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));

  await page.goto("/");
  await page.getByTestId("cta-personalize").click();
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await expect(page.getByTestId("step-aprovacao")).toBeDisabled();

  await page.getByText("Chocolate", { exact: true }).click();
  await expect(page.getByTestId("variant-chocolate")).toBeChecked();
  await page.getByTestId("next-step").click();

  await page.getByTestId("engraving-text").fill("Helena");
  await page.getByTestId("add-image").setInputFiles(fixture("logo-teste.png"));
  await expect(page.getByTestId("element-image")).toHaveCount(1);
  await page.getByTestId("next-step").click();

  await expect(page.getByTestId("review-element")).toHaveCount(2);
  await expect(page.getByTestId("review-views").locator("img")).toHaveCount(4, { timeout: 15000 });
  await expect(page.getByTestId("approve")).toBeDisabled();
  await page.getByTestId("approve-check").check();
  await page.getByTestId("approve").click();

  await expect(page.getByTestId("approval-step")).toBeVisible();
  await expect(page.getByTestId("band-preview")).toBeVisible({ timeout: 20000 });
  const [jpeg] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-jpeg").click()]);
  expect(jpeg.suggestedFilename()).toBe("garca-500-chocolate-gravacao-300dpi.jpg");
  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-svg").click()]);
  expect(svg.suggestedFilename()).toMatch(/\.svg$/);

  await page.getByTestId("simulate-order").click();
  await expect(page.getByTestId("order-simulated")).toContainText(/SIM-[0-9A-F]{8}/);
  await expect(page.getByTestId("order-simulated")).toContainText("nenhum pedido foi criado");
  expect(problems).toEqual([]);
});

test("editar depois de aprovar exige nova aprovação", async ({ page }) => {
  await page.goto("/personalizar/garca-500");
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await page.getByTestId("next-step").click();
  await page.getByTestId("next-step").click();
  await page.getByTestId("approve-check").check();
  await page.getByTestId("approve").click();
  await expect(page.getByTestId("approval-step")).toBeVisible();

  await page.getByTestId("step-gravacao").click();
  await page.getByTestId("engraving-text").fill("Outro nome");
  await expect(page.getByTestId("step-aprovacao")).toBeDisabled();
});

test("arte inválida não chega à revisão", async ({ page }) => {
  await page.goto("/personalizar/garca-500");
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await page.getByTestId("next-step").click();
  await page.getByText("Horizontal", { exact: true }).click();
  await page.getByTestId("pos-y").fill("36");
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "false");
  await expect(page.getByTestId("next-step")).toBeDisabled();
  await expect(page.getByTestId("step-revisao")).toBeDisabled();
});
