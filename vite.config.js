import { defineConfig } from 'vite'; import { cpSync, existsSync } from 'node:fs';
if (!existsSync('public/cesium/Cesium.js')) for (const d of ['Cesium.js', 'Assets', 'ThirdParty', 'Widgets', 'Workers']) cpSync('node_modules/cesium/Build/Cesium/' + d, 'public/cesium/' + d, { recursive: true });
export default defineConfig({ base: './', worker: { format: 'es' }, build: { target: 'es2022' } });
