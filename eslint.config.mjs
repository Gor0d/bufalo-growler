import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [".next/**", "node_modules/**", "playwright-report/**", "test-results/**", "next-env.d.ts"],
  },
  {
    rules: {
      // R3F usa props declarativas sobre objetos three (ex.: <mesh position=...>).
      "react/no-unknown-property": "off",
    },
  },
];

export default config;
