# tano.trade

Simulador de trading de memecoins para un jugador. Sin límite de tiempo.

## Cómo jugar

Abre `index.html` con Chrome o Edge (doble clic). No necesita servidor, instalación ni internet.
La partida se guarda sola en el navegador. Desde **Settings** puedes exportarla o importarla.

## Qué incluye

- Mercado con ~400 traders simulados: snipers, scalpers, holders, ballenas y bots.
- Bonding curve con graduación a pool (~85 SOL), pools custom y comisiones.
- Rugs: dumps del creador con wallets en bundle, retirada de liquidez, mint de supply y congelación de transferencias.
- Imágenes reales (fotos CC0 / dominio público de Openverse, créditos en `img/credits.json`) elegidas según el nombre de cada coin; al lanzar puedes elegir una o subir la tuya.
- **Pulse (estilo Axiom)**: tres columnas en vivo — *New Pairs*, *Final Stretch* (curva ≥40%) y *Migrated* — con holders, TX, top 10 / dev / snipers / bundles en % y botón de compra rápida ⚡. El modo *List* conserva la tabla clásica.
- **Tracker de noticias (tipo J7)**: panel acoplado a la derecha (arrastrable; doble clic en la cabecera para volver a acoplarlo) con posts de cuentas ficticias. Las historias virales provocan una carrera de deploys: la coin "buena" suele correr y los copycats mueren o hacen rug. Las cuentas VIP ficticias (un presidente, un multimillonario, una estrella del pop) mueven todo el mercado. Con **⚡ Deploy** lanzas al instante desde la noticia; si llegas antes que los deployers con el nombre correcto, la tuya se lleva la multitud. También salen calls, ballenas y hitos de market cap.
- **Mercado realista**: cada coin tiene un techo de atención de cola larga (la mayoría se queda en unos pocos $K, algunas llegan a cientos de miles y unas pocas pasan de $1M). Entra dinero nuevo donde hay atención, el tamaño de las compras crece con la coin, las ballenas persiguen coins grandes con momentum y en tendencias fuertes la gente deja correr las ganancias. Las coins viven más y las migradas mucho más.
- **Prestigio del creador**: lanzar con muchos seguidores y buena reputación trae compradores, atención y más recorrido; con mala reputación la gente evita tus coins. Los KOLs también lanzan sus propias coins (👑).
- **Perfil público**: handle, bio, foto, seguidores y reputación. Publica calls (bullish/bearish) en el Community de cualquier coin: tus seguidores compran o venden. Las calls se evalúan a los 15 min (o al instante si hacen 1.8×) y suben o bajan tu reputación; rugs, retirar liquidez o vender justo después de tu call la hunden. Ranking de callers. El panel plegable **🧪 Test tools** del perfil permite cambiar reputación, seguidores y SOL o simular eventos (great call, rugpull…) para probar.
- Pestaña **Investigation** con señales públicas para detectar riesgos.
- Panel **Quick Trade**: presets de compra/venta en un clic, Bought/Sold/Remaining, PnL en USD o SOL y SELL INIT.
- Trading con latencia, slippage, priority fee y bribe. Los bots MEV hacen sandwich a compras con slippage alto y sin bribe. Take-profit, stop-loss y limit buy por market cap.
- Comunidad: callers (KOLs) con seguidores que compran antes de publicar y venden sobre la ola de compras. Chat de holders reales con su PnL, reacciones a compras y ventas grandes, efecto manada y pánico, community takeovers (CTO) y preguntas al creador.
- Lanzar tus propias monedas. **Creator tools**: posts, campañas pagadas, actividades de comunidad, volume bot y cobro de creator fees.
- Narrativa caliente que rota y humor del mercado (de pánico a euforia).
- Portfolio con gráfico de patrimonio, historial, carrera con niveles y logros.
- Velocidad 1×–25× y pausa (teclas 1–5 y espacio).

## Estructura

| Archivo | Contenido |
|---|---|
| `js/util.js` | Helpers, formato y generación de nombres |
| `js/market.js` | Matemática de curva y pool, ejecución de trades, velas |
| `js/sim.js` | Traders NPC, lanzamientos, hype, rugs y economía |
| `js/player.js` | Wallet, órdenes, lanzamientos, herramientas de creador, carrera |
| `js/chart.js` | Gráficos en canvas |
| `js/ui.js` | Vistas e interacción |
| `js/main.js` | Bucle principal y guardado |
