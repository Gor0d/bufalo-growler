"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

/**
 * Estúdio fotográfico gerado localmente (sem HDR externo): softboxes como Lightformers
 * para reflexos limpos no inox, luz-chave direcional e sombra de contato suave.
 */
export function Studio({ envResolution = 256, shadowResolution = 512 }: { envResolution?: number; shadowResolution?: number }) {
  return (
    <>
      <Environment resolution={envResolution} frames={1}>
        <color attach="background" args={["#d9d6d0"]} />
        {/* Softbox principal à esquerda */}
        <Lightformer form="rect" intensity={3.2} color="#fffaf3" position={[-3.5, 2.2, 2]} rotation={[0, Math.PI / 3, 0]} scale={[2.2, 5, 1]} />
        {/* Faixa de recorte à direita — desenha a linha de brilho vertical no inox */}
        <Lightformer form="rect" intensity={2.4} color="#f4f6ff" position={[3.2, 1.6, -0.5]} rotation={[0, -Math.PI / 2.2, 0]} scale={[0.6, 6, 1]} />
        {/* Teto difuso */}
        <Lightformer form="rect" intensity={1.4} color="#ffffff" position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 6, 1]} />
        {/* Softbox frontal-esquerda: é o que o aço gravado reflete quando visto de frente */}
        <Lightformer form="rect" intensity={2.2} color="#fffaf2" position={[-1.6, 2.4, 4.5]} rotation={[0, -0.3, 0]} scale={[1.6, 3.2, 1]} />
        {/* Rebatedor frontal fraco à direita */}
        <Lightformer form="rect" intensity={0.5} color="#fff4e6" position={[2.5, 0.8, 4.5]} rotation={[0, 0.45, 0]} scale={[2, 1.5, 1]} />
      </Environment>
      <ambientLight intensity={0.08} />
      <directionalLight position={[-2.5, 4, 3]} intensity={0.9} color="#fff8ee" />
      <ContactShadows position={[0, 0.0005, 0]} opacity={0.55} scale={2.2} blur={2.2} far={0.8} resolution={shadowResolution} frames={1} color="#2a2420" />
    </>
  );
}
