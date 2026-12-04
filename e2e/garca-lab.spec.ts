import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const URL = "/lab/garca-500";

function trackConsole(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    // Avisos de driver do SwiftShader (ReadPixels) não são da aplicação.
    if (m.type() === "error" && !/GL Driver Message/.test(m.text())) problems.push(`console.error: ${m.text()}`);
  });
  return problems;
}

async function open3d(page: Page, url = URL) {
  await page.goto(url);
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  // Primeiro quadro estável: ambiente + máscaras desenhadas.
  await page.waitForTimeout(1500);
}

/**
 * Cor média (sRGB) de uma região do canvas WebGL, em frações do tamanho do canvas.
 * Lê de uma captura de tela: o canvas não preserva o buffer entre quadros (mais leve em aparelhos fracos).
 */
async function sampleCanvas(page: Page, region: { x: number; y: number; w: number; h: number }) {
  const png = (await canvasShot(page)).toString("base64");
  return page.evaluate(
    async ({ png, r }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const x = Math.round(r.x * c.width);
      const y = Math.round(r.y * c.height);
      const data = ctx.getImageData(x, y, Math.max(1, Math.round(r.w * c.width)), Math.max(1, Math.round(r.h * c.height))).data;
      let rr = 0;
      let gg = 0;
      let bb = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3]! < 250) continue;
        rr += data[i]!;
        gg += data[i + 1]!;
        bb += data[i + 2]!;
        n++;
      }
      return n ? { r: rr / n, g: gg / n, b: bb / n, n } : { r: 0, g: 0, b: 0, n: 0 };
    },
    { png, r: region },
  );
}

async function canvasShot(page: Page) {
  return page.locator('[data-render-mode="3d"] canvas').screenshot();
}

async function settle(page: Page, ms = 1200) {
  await page.waitForTimeout(ms);
}

// Faixa vertical do corpo, à esquerda do texto (só pintura).
const PAINT = { x: 0.455, y: 0.42, w: 0.012, h: 0.06 };

test("carrega o viewer 3D sem erros no console", async ({ page }) => {
  const problems = trackConsole(page);
  await open3d(page);
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "true");
  const paint = await sampleCanvas(page, PAINT);
  expect(paint.n).toBeGreaterThan(0);
  // Tiffany: verde-azulado predominante.
  expect(paint.g).toBeGreaterThan(paint.r + 40);
  expect(problems).toEqual([]);
});

test("troca de cor sem recarregar a página", async ({ page }) => {
  await open3d(page);
  const navs: string[] = [];
  page.on("framenavigated", (f) => f === page.mainFrame() && navs.push(f.url()));
  await page.locator('label[title="Chocolate"]').click();
  await settle(page);
  const paint = await sampleCanvas(page, PAINT);
  // Chocolate: escuro e avermelhado.
  expect(paint.r).toBeGreaterThan(paint.b);
  expect(paint.r + paint.g + paint.b).toBeLessThan(330);
  expect(navs).toEqual([]);
  await expect(page.getByTestId("product-viewer")).toHaveAttribute("aria-label", /Chocolate/);
});

test("texto atualiza a gravação em tempo real", async ({ page }) => {
  await open3d(page);
  const before = await canvasShot(page);
  await page.getByTestId("engraving-text").fill("Ana");
  await settle(page, 800);
  const after = await canvasShot(page);
  expect(after.equals(before)).toBe(false);
  // Remover a gravação: a área do texto volta a ser só pintura.
  await page.getByRole("button", { name: /Remover/ }).first().click();
  await expect(page.getByTestId("element-text")).toHaveCount(0);
  await settle(page, 800);
  const none = await canvasShot(page);
  expect(none.equals(after)).toBe(false);
  // Desfazer traz o nome de volta.
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("element-text")).toHaveCount(1);
  await expect(page.getByTestId("engraving-text")).toHaveValue("Ana");
});

const fixture = (name: string) => path.join(__dirname, "fixtures", name);

test("logo do cliente: envio, nome + logo juntos e posição nas costas", async ({ page }) => {
  const problems = trackConsole(page);
  await open3d(page);
  await page.getByTestId("add-image").setInputFiles(fixture("logo-teste.png"));
  await expect(page.getByTestId("element-image")).toHaveCount(1);
  await expect(page.getByTestId("element-text")).toHaveCount(1);
  await expect(page.getByTestId("element-editor")).toContainText("logo-teste.png");
  // Vai para as costas (180°), longe do nome e do logotipo Búfalo.
  await expect(page.getByTestId("element-image")).toContainText("costas");
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "true");

  // Ajustes de monocromia e tamanho continuam válidos.
  await page.getByTestId("artwork-threshold").fill("90");
  await page.getByTestId("image-width").fill("60");
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "true");

  // Persistência: a arte volta após reload (IndexedDB).
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await expect(page.getByTestId("element-image")).toHaveCount(1);
  await page.getByTestId("element-image").getByRole("button").first().click();
  await expect(page.getByTestId("element-editor")).toContainText("logo-teste.png");
  expect(problems).toEqual([]);
});

test("recusa SVG disfarçado e imagem pequena demais", async ({ page }) => {
  await open3d(page);
  await page.getByTestId("add-image").setInputFiles(fixture("falso.png"));
  await expect(page.getByTestId("upload-problems")).toContainText(/SVG/);
  await page.getByTestId("add-image").setInputFiles(fixture("pequena.png"));
  await expect(page.getByTestId("upload-problems")).toContainText(/200/);
  await expect(page.getByTestId("element-image")).toHaveCount(0);
});

test("posição em qualquer ponto da volta e arraste na garrafa", async ({ page, isMobile }) => {
  await open3d(page);
  await page.getByTestId("pos-x").fill("90");
  await expect(page.getByTestId("element-text")).toContainText("lateral");
  await page.getByTestId("pos-x").fill("-180");
  await expect(page.getByTestId("element-text")).toContainText("costas");
  await expect(page.getByTestId("engraving-status")).toHaveAttribute("data-valid", "true");
  await page.getByTestId("reset-placement").click();
  await expect(page.getByTestId("element-text")).toContainText("frente");

  test.skip(isMobile, "arraste com mouse só no desktop");
  await page.getByTestId("view-front").click();
  await settle(page);
  const canvas = page.locator('[data-render-mode="3d"] canvas');
  const box = (await canvas.boundingBox())!;
  // O nome padrão fica no centro do corpo, de frente.
  const x = box.x + box.width / 2;
  const y = box.y + box.height * 0.64;
  const before = await page.getByTestId("element-text").textContent();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 50, y - 30, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByTestId("element-text")).not.toHaveText(before ?? "");
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("element-text")).toHaveText(before ?? "");
});

test("rotação com mouse e vistas predefinidas", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse só no desktop");
  await open3d(page);
  const canvas = page.locator('[data-render-mode="3d"] canvas');
  const box = (await canvas.boundingBox())!;
  const before = await canvasShot(page);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 220, box.y + box.height / 2, { steps: 12 });
  await page.mouse.up();
  await settle(page);
  const rotated = await canvasShot(page);
  expect(rotated.equals(before)).toBe(false);

  await page.getByTestId("view-front").click();
  await settle(page);
  await page.getByTestId("view-back").click();
  await settle(page);
  await expect(page.getByTestId("view-back")).toHaveAttribute("aria-pressed", "true");
  expect((await canvasShot(page)).equals(rotated)).toBe(false);
});

test("rotação por toque", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "toque emulado via CDP no Chromium mobile");
  await open3d(page);
  const canvas = page.locator('[data-render-mode="3d"] canvas');
  const box = (await canvas.boundingBox())!;
  const before = await canvasShot(page);
  const cdp = await page.context().newCDPSession(page);
  const y = box.y + box.height * 0.5;
  const x0 = box.x + box.width * 0.3;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + i * 16, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  expect((await canvasShot(page)).equals(before)).toBe(false);
});

test("teclado gira o modelo", async ({ page }) => {
  await open3d(page);
  const before = await canvasShot(page);
  await page.getByTestId("product-viewer").focus();
  await page.keyboard.press("ArrowRight");
  await settle(page);
  expect((await canvasShot(page)).equals(before)).toBe(false);
  await page.keyboard.press("2");
  await expect(page.getByTestId("view-right")).toHaveAttribute("aria-pressed", "true");
});

test("configuração é reproduzida após reload", async ({ page }) => {
  await open3d(page);
  await page.locator('label[title="Creme"]').click();
  await page.getByTestId("engraving-text").fill("Lua & Sol");
  await page.getByText("Montserrat", { exact: true }).click();
  await page.getByTestId("height-mm").fill("10");
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('[data-render-mode="3d"] canvas');
  await expect(page.getByTestId("engraving-text")).toHaveValue("Lua & Sol");
  await expect(page.getByTestId("variant-creme")).toBeChecked();
  await expect(page.getByTestId("font-montserrat")).toBeChecked();
  await expect(page.getByTestId("height-mm")).toHaveValue("10");
});

test("bloqueia arte sobre o logotipo e fora da área útil", async ({ page }) => {
  await open3d(page);
  const status = page.getByTestId("engraving-status");
  await page.getByText("Horizontal").click();
  await page.getByTestId("pos-y").fill("36");
  await expect(status).toHaveAttribute("data-valid", "false");
  await expect(status.locator('[data-issue="PROTECTED_ZONE"]')).toBeVisible();
  await page.getByTestId("reset-placement").click();
  await expect(status).toHaveAttribute("data-valid", "true");
  // O slider de posição nunca deixa a caixa sair da área útil.
  await page.getByTestId("pos-y").fill("126");
  await expect(status.locator('[data-issue="OUT_OF_AREA"]')).toHaveCount(0);
});

test("prévia 2D sem WebGL", async ({ page }) => {
  const problems = trackConsole(page);
  await page.goto(`${URL}?render=2d`);
  await expect(page.getByTestId("viewer-fallback")).toBeVisible();
  await expect(page.getByTestId("product-viewer")).toHaveAttribute("data-render-mode", "2d");
  await page.getByTestId("engraving-text").fill("Teste");
  expect(problems).toEqual([]);
});
