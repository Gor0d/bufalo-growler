import { describe, expect, it } from "vitest";
import { decideQuality, type DeviceProbe } from "./quality";

const good: DeviceProbe = {
  renderer: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)",
  majorPerformanceCaveat: false,
  maxTextureSize: 16384,
  deviceMemoryGb: 8,
  cpuCores: 8,
  saveData: false,
};

describe("decideQuality", () => {
  it("aparelho bom fica em alta", () => {
    expect(decideQuality(good)).toEqual({ tier: "alta", reasons: [], forced: false });
  });

  it.each([
    ["renderização por software", { renderer: "Google SwiftShader" }],
    ["sem aceleração", { majorPerformanceCaveat: true }],
    ["GPU de quiosque antiga", { renderer: "ANGLE (NVIDIA GeForce G210 Direct3D11)" }],
    ["Intel HD antiga", { renderer: "Intel(R) HD Graphics 4000" }],
    ["Mali de celular de entrada", { renderer: "Mali-T720" }],
    ["Adreno antigo", { renderer: "Adreno (TM) 506" }],
    ["pouca memória", { deviceMemoryGb: 2 }],
    ["poucos núcleos", { cpuCores: 2 }],
    ["textura limitada", { maxTextureSize: 4096 }],
    ["economia de dados", { saveData: true }],
  ])("%s vai para leve", (_label, patch) => {
    const d = decideQuality({ ...good, ...patch });
    expect(d.tier).toBe("leve");
    expect(d.reasons.length).toBeGreaterThan(0);
  });

  it("GPUs atuais não caem para leve por engano", () => {
    for (const renderer of ["Intel(R) UHD Graphics 620", "Intel(R) HD Graphics 530", "Adreno (TM) 650", "Mali-G78", "Apple GPU"]) {
      expect(decideQuality({ ...good, renderer }).tier).toBe("alta");
    }
  });

  it("sinais desconhecidos não rebaixam", () => {
    expect(decideQuality({ ...good, renderer: null, deviceMemoryGb: null, cpuCores: null, maxTextureSize: null }).tier).toBe("alta");
  });

  it("escolha no endereço vence a detecção", () => {
    expect(decideQuality({ ...good, renderer: "Google SwiftShader" }, "alta")).toMatchObject({ tier: "alta", forced: true });
    expect(decideQuality(good, "leve")).toMatchObject({ tier: "leve", forced: true });
    expect(decideQuality(good, "qualquer").forced).toBe(false);
  });
});
