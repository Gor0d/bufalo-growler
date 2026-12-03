import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEngravingStore } from "./store";

const s = () => useEngravingStore.getState();

describe("store de gravação", () => {
  beforeEach(() => {
    s().reset();
    useEngravingStore.setState({ past: [], future: [], lastEdit: null, gesture: false });
  });

  it("adiciona nome e logo juntos, seleciona o novo e respeita o limite", () => {
    const img = s().addImage({ id: "art-1", aspect: 0.5 });
    expect(s().config.elements.map((e) => e.engravingType)).toEqual(["text", "image"]);
    expect(s().selectedId).toBe(img);
    s().addText();
    s().addText();
    expect(s().addText()).toBeNull();
    expect(s().config.elements).toHaveLength(4);
  });

  it("desfazer/refazer, agrupando arrastes do mesmo controle", () => {
    vi.useFakeTimers();
    const id = s().config.elements[0]!.id;
    s().updateElement(id, { position: { yMm: 80 } });
    vi.advanceTimersByTime(100);
    s().updateElement(id, { position: { yMm: 82 } });
    vi.advanceTimersByTime(100);
    s().updateElement(id, { position: { yMm: 84 } });
    expect(s().past).toHaveLength(1);
    vi.advanceTimersByTime(2000);
    s().updateElement(id, { text: "Ana" });
    expect(s().past).toHaveLength(2);

    s().undo();
    expect(s().config.elements[0]!.text).toBe("Marina");
    expect(s().config.elements[0]!.position.yMm).toBe(84);
    s().undo();
    expect(s().config.elements[0]!.position.yMm).not.toBe(84);
    s().redo();
    s().redo();
    expect(s().config.elements[0]!.text).toBe("Ana");
    vi.useRealTimers();
  });

  it("arraste lento na garrafa vira uma única entrada de desfazer", () => {
    vi.useFakeTimers();
    const id = s().config.elements[0]!.id;
    const start = s().config.elements[0]!.position;
    s().beginGesture();
    for (let i = 1; i <= 5; i++) {
      vi.advanceTimersByTime(1500);
      s().updateElement(id, { position: { xMm: i * 4, yMm: 80 + i } });
    }
    s().endGesture();
    expect(s().past).toHaveLength(1);
    s().undo();
    expect(s().config.elements[0]!.position).toEqual(start);
    vi.useRealTimers();
  });

  it("edição volta a aprovação para rascunho e mantém a arte na faixa útil", () => {
    useEngravingStore.setState({ config: { ...s().config, approvalStatus: "approved" } });
    const id = s().config.elements[0]!.id;
    s().updateElement(id, { position: { yMm: 500 } });
    expect(s().config.approvalStatus).toBe("draft");
    expect(s().config.elements[0]!.position.yMm).toBeLessThan(126);
  });

  it("imagem redimensiona mantendo a proporção", () => {
    const id = s().addImage({ id: "art-1", aspect: 0.5 })!;
    s().resizeImage(id, 60);
    const el = s().config.elements.find((e) => e.id === id)!;
    expect(el.widthMm).toBe(60);
    expect(el.heightMm).toBeCloseTo(30, 1);
  });

  it("remover seleciona o próximo item", () => {
    const img = s().addImage({ id: "art-1", aspect: 0.5 })!;
    s().removeElement(img);
    expect(s().config.elements).toHaveLength(1);
    expect(s().selectedId).toBe(s().config.elements[0]!.id);
  });
});
