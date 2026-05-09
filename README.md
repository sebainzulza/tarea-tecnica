# Reporte ejecutivo · Ventas B2B

Dashboard de métricas para un Jefe de Ventas B2B SaaS. Lee `metrics.json` con 4 datasets de 365 días, detecta dónde poner foco hoy y responde **distinto** a cada dataset usando un sistema de reglas agnóstico al origen de los datos.

## Cómo correrlo

**Requisitos:** Node 18 o superior, npm.

```bash
git clone https://github.com/sebainzulza/tarea-tecnica.git
cd tarea-tecnica
npm install
npm run dev
```

La app queda en `http://localhost:5173`. Cambiar entre datasets A/B/C/D con las pestañas arriba a la derecha del header.

Otros comandos útiles:

- `npm run build` — build de producción a `dist/`.
- `npm run preview` — sirve el build para ver el resultado final.
- `node scripts/test-aggregations.mjs` — valida las funciones puras de agregación con sus casos de null.
- `node scripts/test-analysis.mjs` — valida que los promedios y tasas calculadas coincidan con los valores esperados por dataset.
- `node scripts/test-rules.mjs` — valida que cada dataset dispare la regla esperada (A warning, B ninguna, C good, D crítico).

## Decisiones técnicas

**Ventana de comparación: últimos 30 días vs los 30 anteriores.** 30 muestras suaviza ruido diario/semanal sin perder accionabilidad. Un día anómalo pesa 3.3% (vs 14.3% en ventanas de 7 días) y se alinea con cómo piensan los ejecutivos ("este mes vs el anterior").

**Sistema de reglas agnóstico al dataset.** 6 reglas independientes (`stale-deals-growing`, `win-rate-deteriorating`, `win-rate-improving`, `response-time-degrading`, `support-saturation`, `funnel-bottleneck`) que reciben un `DatasetAnalysis` y devuelven un `Insight | null`. Sin `if dataset === 'A'` en ninguna parte. Cada regla decide su severidad (`critical | warning | good`) y formatea evidencia con números reales.

**Umbrales calibrados sobre la variabilidad natural del dato**, no arbitrarios. Para cada métrica se midió el percentil 90 de cambios entre ventanas consecutivas de 30 días en los 4 datasets, y se aplicó `warning ≈ 2× p90`, `critical ≈ 3× p90` con ajuste por sensibilidad de dominio (response time es leading indicator crítico en B2B). Esto explica por qué Dataset B no dispara alertas: sus cambios están dentro del ruido normal.

**Manejo de nulls semántico.** `null` significa "no aplica" (ej. `avg_response_time_min` es null cuando no hubo leads ese día), no cero. Sumas de métricas de conteo tratan null como 0; promedios y tasas ignoran nulls. La UI muestra "—", nunca "NaN" ni "0%" por falta de datos.

**Tasas como `sum(num)/sum(den)` sobre la ventana**, no promedio de tasas diarias. Evita que un día de bajo volumen distorsione el indicador.

**Charting con Recharts** sólo en la tendencia de la métrica más crítica (línea, 90 días). El embudo es tabla + barras horizontales con CSS — el `FunnelChart` de Recharts no maneja bien la diferencia de escala entre 43K (tráfico) y 71 (ganados).

**El gráfico de tendencia muestra 90 días, no 30**, aunque la comparación es 30 vs 30. Es intencional: las reglas y los porcentajes del diagnóstico operan sobre 60 días (las dos ventanas), pero el chart cumple un rol distinto — dar contexto visual del régimen previo. Mostrar solo 30 días no permite distinguir un cambio nuevo de una tendencia sostenida (se ve claro en Dataset D, donde el spike de response time aparece sobre ~75 días planos).

**Stack:** React 18 + TypeScript estricto + Vite + Tailwind 3 + Recharts. Estado local con `useState` (no Redux/Zustand — innecesario). Datos importados con `import metrics.json` (sin fetch).

## Segunda iteración

- **Detección de tendencias dentro de la ventana** (no solo comparación de medias). Con regresión simple sobre los 30 días recientes podrías distinguir una caída sostenida de un mal día puntual.
- **Reglas combinadas.** Hoy cada regla mira pocas métricas. Una regla "deterioro coordinado del embudo" cuando varios pasos caen poco pero sumados son significativos.
- **Severidad ponderada por dirección de la métrica.** `MetricMetadata.direction` ya está en los tipos, pero hoy la dirección está implícita en cada regla. Centralizarlo permitiría reglas más genéricas.
- **Persistencia de configuración:** ventana ajustable (7/30/90), umbrales editables por el usuario.
- **Comparación contra benchmarks** del sector, no solo mes vs mes.
- **Tests automatizados con Vitest** corriendo en CI. Hoy hay scripts `.mjs` que validan los números esperados manualmente.
- **Drill-down por insight:** click en una alerta abre detalle con descomposición diaria.
