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
npm test                                         # datos limpios + detección de fecha/hora del chat
npm run test:smoke                               # dashboard + API del chat contra localhost
npm run test:smoke -- https://pruebas-rappi.vercel.app   # mismo chequeo contra producción
```

## Stack
Next.js 16 (React 19, TypeScript), Tailwind CSS, Recharts, Gemini API. Desplegado en Vercel.
