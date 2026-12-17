# Disponibilidad de tiendas Rappi — Dashboard + Chatbot

Demo: https://pruebas-rappi.vercel.app (chat en `/chat`)

## Correr en local
```bash
npm install
echo "GEMINI_API_KEY=tu_clave" > .env.local   # clave de Google AI Studio
npm run dev                                   # http://localhost:3000
```

## Datos
`node scripts/prepare-data.mjs [Archivo.zip | carpeta-con-csv]` limpia los 201 CSV (formato ancho → largo, deduplica, ordena,
hora Bogotá) y genera `data/availability_1min.csv` (agregado por minuto) y `data/summary.json` (KPIs, promedios, caídas anómalas, huecos).

## Pruebas
```bash
npm test                     # 11 pruebas: datos limpios + detección de fecha/hora del chat (node:test)
npm run test:e2e             # 4 pruebas E2E con Playwright contra localhost:3000 (usa Google Chrome)
BASE_URL=https://pruebas-rappi.vercel.app npm run test:e2e   # mismas E2E contra producción
```

## Stack
Next.js 16 (React 19, TypeScript), Tailwind CSS, Recharts, Gemini API. Desplegado en Vercel.
