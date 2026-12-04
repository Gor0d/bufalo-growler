import path from "node:path";
import { expect, test } from "@playwright/test";

const fixture = (name: string) => path.join(__dirname, "fixtures", name);

test("jornada completa: cor, nome + logo, acessório, revisão, aprovação, arquivos e pedido simulado", async ({ page }) => {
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

  await page.getByTestId("accessory-toggle-alca-silicone-garca").check();
  await page.getByTestId("accessory-color-alca-silicone-garca-preto").check({ force: true });
  await expect(page.getByTestId("accessories-total")).toContainText("25,00");
  await page.getByTestId("next-step").click();

  await expect(page.getByTestId("review-element")).toHaveCount(2);
  await expect(page.getByTestId("review-accessory")).toHaveCount(1);
  await expect(page.getByTestId("review-views").locator("img")).toHaveCount(4, { timeout: 15000 });
  await expect(page.getByTestId("approve")).toBeDisabled();
  await page.getByTestId("approve-check").check();
  await page.getByTestId("approve").click();

  await expect(page.getByTestId("approval-step")).toBeVisible();
  await expect(page.getByTestId("approval-accessories")).toContainText("Alça de silicone");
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

test("térmica: troca de modelo leva o nome e a base de silicone avisa quando cobre a gravação", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/personalizar/garca-500");
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await page.getByTestId("next-step").click();
  await page.getByTestId("engraving-text").fill("Bruno");
  await page.getByTestId("step-cor").click();
  await page.getByTestId("model-harpuri-750").click();
  await expect(page).toHaveURL(/\/personalizar\/harpuri-750$/);
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await expect(page.getByTestId("product-viewer")).toHaveAttribute("aria-label", /Harpuri/);

  await page.getByTestId("next-step").click();
  await expect(page.getByTestId("engraving-text")).toHaveValue("Bruno");
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "true");
  await page.getByTestId("next-step").click();

  await expect(page.getByTestId("accessory-alca-silicone-garca")).toHaveCount(0);
  await page.getByTestId("accessory-toggle-capa-harpuri").check();
  await expect(page.getByTestId("accessory-warnings")).toContainText("base de silicone");
  await page.getByTestId("accessory-toggle-tampa-easydrink").check();
  await page.getByTestId("accessory-toggle-tampa-hotdrink").check();
  await expect(page.getByTestId("accessory-toggle-tampa-easydrink")).not.toBeChecked();
  await expect(page.getByTestId("accessories-total")).toContainText("90,00");

  // Aviso não bloqueia: dá para revisar.
  await page.getByTestId("next-step").click();
  await expect(page.getByTestId("review-accessory")).toHaveCount(2);
  expect(problems).toEqual([]);
});

test("quiosque: sem downloads e apaga a sessão do cliente depois de inatividade", async ({ page }) => {
  await page.clock.install();
  await page.goto("/personalizar/buba-355?modo=quiosque&render=2d");
  await expect(page.getByTestId("viewer-fallback")).toBeVisible();
  await page.getByTestId("next-step").click();
  await page.getByTestId("engraving-text").fill("Cliente Anterior");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => localStorage.getItem("bufalo.engraving"))).toContain("Cliente Anterior");

  await page.clock.fastForward(91_000);
  await expect(page.getByTestId("kiosk-idle")).toBeVisible();
  await page.clock.runFor(21_000);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("kiosk-idle")).toHaveCount(0);
  const saved = await page.evaluate(() => localStorage.getItem("bufalo.engraving"));
  expect(saved ?? "").not.toContain("Cliente Anterior");

  // Mesmo quiosque, próximo cliente: aprovação sem botões de arquivo.
  await page.goto("/personalizar/buba-355?render=2d");
  await expect(page.getByTestId("engraving-text").or(page.getByTestId("next-step")).first()).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByTestId("next-step").click();
  await page.getByTestId("approve-check").check();
  await page.getByTestId("approve").click();
  await expect(page.getByTestId("production-files")).toBeHidden();
  await page.getByTestId("simulate-order").click();
  await expect(page.getByTestId("kiosk-new-session")).toBeVisible();
});

test("texto em duas linhas, fonte por categoria e ícone da galeria chegam à revisão", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/personalizar/murrah-540");
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await page.getByTestId("next-step").click();

  await page.getByTestId("engraving-text").fill("Marina\n12.05.2026");
  await page.getByTestId("font-category-cursivas").click();
  await page.getByTestId("font-pacifico").check({ force: true });
  await expect(page.getByTestId("element-text")).toContainText("Marina / 12.05.2026");

  await page.getByTestId("add-icon").click();
  await page.getByTestId("icon-category-natureza").click();
  await page.getByTestId("icon-mountains").click();
  await expect(page.getByTestId("element-icon")).toContainText("Montanhas");
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "true");

  // Trocar o ícone pelo editor.
  await page.getByTestId("icon-category-bebidas").click();
  await page.getByTestId("icon-coffee").click();
  await expect(page.getByTestId("element-icon")).toContainText("Café");

  await page.getByTestId("next-step").click();
  await page.getByTestId("next-step").click();
  await expect(page.getByTestId("review-element")).toHaveCount(2);
  await expect(page.getByTestId("review-element").first()).toContainText("Pacifico");
  await expect(page.getByTestId("review-element").nth(1)).toContainText("Café");
  expect(problems).toEqual([]);
});
