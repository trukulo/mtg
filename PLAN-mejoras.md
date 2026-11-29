# Plan de mejoras · constructor de mazos e IA del tablero

Lista viva. Se marca cada punto al terminarlo, con la prueba que lo cierra.
Orden por valor (impacto en jugar/construir ÷ coste). No se empieza un punto sin
poder probarlo.

| # | Punto | Dónde | Estado |
|---|-------|-------|--------|
| 1 | Red de seguridad del turno de la IA (nunca se queda colgado) | `js/ai_upgrade.js` (4 tableros) | **hecho** |
| 2 | Dificultad que cambia el juego de verdad (fácil/normal/difícil) | `js/ai_upgrade.js` (4 tableros) | **hecho** |
| 3 | Consistencia de maná con hipergeométrica | `deckbuilder.html` (Curva) | **hecho** |
| 4 | Simulación «goldfish» del mazo (sustituye la matriz de matchups) | `deckbuilder.html` | **hecho** |
| 5 | Combate de la IA con cuentas (bloqueos dobles, first strike, vidas, daño de comandante) | `js/ai_upgrade.js` + `aiAttack` | **hecho** |
| 6 | Cortes y añadidos (qué sobra y qué falta, con el pool ya cargado) | `deckbuilder.html` | **hecho** |
| 7 | Auditoría de roles con objetivos por formato | `deckbuilder.html` | **hecho** |
| 8 | Informe de importación (no encontradas, sugerencias, stub marcado) | `deckbuilder.html` | **hecho** |
| 9 | El piloto automático usa tus habilidades activadas y el mismo criterio de ataque | `js/ai_upgrade.js` | **hecho** |
| 10 | Mulligan de la IA con calidad de mano | `js/ai_upgrade.js` | **hecho** |
| 11 | Lista de la compra y presupuesto total | `deckbuilder.html` | **hecho** |
| 12 | Enlace para compartir el mazo (base64 en el hash) | `deckbuilder.html` | **hecho** |
| 13 | Banco de pruebas de la IA (`__aiTest`) y una sola copia del motor | `js/ai_upgrade.js` + `tmp/` | **hecho** |

Fuera del plan (decidido): maybeboard/sideboard, colección por impresión/foil,
estadísticas de partidas reales, y la ventana de respuesta a instantáneos (punto 14
del análisis: toca el bucle de turnos de los cuatro tableros y el multijugador).

---

## 1 · Red de seguridad del turno de la IA · hecho

**Problema**: `aiTurn()` es `async` y lo lanza `endTurn()` sin `catch`. Si algo dentro
rechaza la promesa (pasó ayer con `toLower()`), la partida se queda en «turno de la IA»
para siempre y no hay botón que la saque de ahí.

**Qué hace**:

- `aiTurn` y `autoPlayYou` van envueltos: si rechazan, se anota en consola y el turno
  termina igualmente (la IA cierra su turno o el piloto termina el tuyo).
- `finishAiTurn` solo actúa si de verdad es el turno de la IA (`G.turn === 'ai'`), así
  que una llamada tardía de un `aiTurn` zombi no puede cerrar dos turnos.
- Vigilante de 1 s: si el turno de la IA lleva **30 s** sin abrir ventana de bloqueos
  (`G.pending`), se fuerza el cierre y se anota el aviso. Nunca mientras te toca elegir
  bloqueadores.
- `window.__aiGuard = {limit, stuck, forced}` para poder probarlo sin esperar 30 s
  (`__aiGuard.limit = 3`).

**Prueba que lo cierra**: con una partida real, (a) forzar un error dentro de `aiCast`
→ el turno vuelve a ti y la consola muestra el error; (b) dejar un turno de la IA sin
motor (`G.turn='ai'` sin llamar a `aiTurn`) con `limit=3` → en ~4 s vuelve a ti.

## 2 · Dificultad real · hecho

**Problema**: `G.diff` solo se usaba en `aiAttack`; lanzar cartas, bloquear y el
mulligan eran idénticos en las tres dificultades. Encima «difícil» atacaba con todo,
que es peor que «normal».

**Qué hace** (todo en la capa, sin tocar el motor):

- **Fácil**: 40 % de las veces no lanza nada y se queda con el maná; cuando lanza, elige
  al azar entre lo pagable; elige la tierra al azar; no añade bloqueos.
- **Normal**: el comportamiento de siempre (puntuación por texto oracle, tierras por
  demanda de color, bloqueos que salvan la criatura).
- **Difícil**: puntuación + desempate por coste (aprovecha el maná), **no gasta removal**
  si el rival no tiene una criatura de fuerza 3 o más, y bloquea también en trades que
  matan al atacante.

**Prueba que lo cierra**: en la misma posición (3 Forest + Island + Mountain y
`Beast Within` en mano): fácil 6 intentos → 4 sin lanzar, 2 lanzados, y con tres
tierras distintas elige índices distintos; normal lanza el removal sin amenaza (1);
difícil lo guarda sin amenaza (0, la carta sigue en la mano) y lo lanza con un 4/4
enfrente (1).

## 3 · Consistencia de maná · hecho

**Problema**: los avisos de maná son umbrales fijos («10 tierras para 18 pips»), no
probabilidades.

**Qué hace**: en el panel **Curva** aparece un bloque «Consistencia» con tres números
reales del mazo actual (hipergeométrica exacta, sin dependencias):

- probabilidad de mano inicial con 2-4 tierras;
- probabilidad de tener 3 tierras al turno 3 (9 cartas vistas, en juego);
- probabilidad de ver al menos una fuente del color más exigente al turno 3.

**Prueba que lo cierra**: los tres números coinciden con el mismo cálculo hecho aparte
en Node, para 60/24 tierras (77 % · 79 % · 99 %) y 60/18 (66 % · 55 % marcado bajo · 97 %).

## 4 · Simulación «goldfish» · hecho

Sustituir la matriz de *Matchups* (hoy inventada a partir de la curva) por 1.000 manos
barajadas y 4 turnos jugados: % de manos sin jugada, turno medio del comandante, maná
desperdiciado, % de screw/flood. Prueba: dos mazos conocidos (uno con 20 tierras y otro
con 26) deben dar porcentajes distintos y coherentes.

**Hecho (28 nov 2026)**: `deckGoldfish(entries)` — 1.000 barajadas y 4 turnos, una tierra por
turno y hechizos de barato a caro con los colores de las tierras. Mide manos sin jugada al T3,
screw (menos de 3 tierras al final del T3), flood (6+ tierras en las 10 primeras), maná sin usar
por turno y turno medio del comandante; la pestaña pasa a llamarse «Goldfish». Medido: 20 tierras
→ screw 37 %, flood 6 %; 26 tierras → screw 12-17 %, flood 23 % (exacto: 36,2/5,9 y 15,4/20,7).
Semilla derivada del mazo: los números no cambian al repintar.

## 5 · Combate de la IA con cuentas · hecho

`fight()`, `blockValue()` y `planBlocks()` en `js/ai_upgrade.js` deciden el combate
(bloqueos dobles, first strike, deathtouch, arrollar, indestructible, menaza, volar).
El motor ya acepta `blocks[atacante] = [b1, b2]`: se parchearon **todas** las copias de
`resolveCombat` (dos por tablero, una en capitan) repartiendo el daño en orden, con
lifelink, deathtouch y arrollar.

**Comprobado en standard y captain** (`resolveCombat` con `Meteor Golem` 3/3 y dos
`Guttersnipe` 2/2): el jugador sigue a 20, el atacante muere y los bloqueadores llevan
2 y 1 de daño (uno muere). Arrollar 3/3 contra 2/2 pasa 1 al jugador; first strike mata
al bloqueador sin recibir daño. Antes el array se ignoraba y el atacante pasaba 3.

## 6 · Cortes y añadidos · hecho

`deckCuts()` (peores por rol sobrante, coste y EDHREC), `deckAdds()` (del pool ya
cargado, lo que cubre un rol que falta) y `cutsAddsHtml()`, dentro del panel Resumen.

**Comprobado**: con 24 tierras y 36 `Llanowar Elves` propone cortar «Llanowar Elves —
rampa, criatura de sobra» y añadir «Predator Ooze — cubre respuesta».

## 7 · Auditoría de roles · hecho

`deckRoleTargets()` escala con el tamaño (60 cartas → 4 respuestas, 3 rampa, 3 robo,
1 barrido, 18 criaturas) y `roleAuditHtml()` pinta los recuentos y el aviso. Las tierras
no cuentan como rampa (su texto tiene «Add {G}» y falseaba el número).

**Comprobado**: mazo de 60 con 0 removal → «Falta respuestas (0 de 4)…»; con 4
`Doom Blade` → «4/4 respuestas» y el aviso desaparece.

## 8 · Informe de importación · hecho

`renderImportReport()` lista las no encontradas justo bajo el estado de importación.
Sugerencia en dos pasos: `closestName()` (Levenshtein contra la base local y las básicas)
y, si no hay nada cerca, `fuzzySuggestion()` (`/cards/named?fuzzy=` de Scryfall) con
límite de distancia para no proponer cualquier cosa. Botones «¿Nombre?» (renombra la
entrada del mazo) y «+ mi colección». Las cartas sin datos salen en la lista con un «?».

**Comprobado**: «Lighting Bolt» → «¿Lightning Bolt?»; «Cartulina Inexistente Zzq» → sin
sugerencia, solo «+ mi colección»; al aceptar la sugerencia la carta se resuelve
(Instant) y desaparece del informe; la inventada queda marcada con «?» en la lista.

## 9 · Piloto automático completo · hecho

`planAttackers()` es única: la usan `aiAttackTurn()` y `playYouTurn()` (el piloto), así
que atacan lo mismo. `aiUseAbilities` se expone en el tablero (standard) para que el
piloto active habilidades; el guard del turno y el criterio de mulligan son los mismos.

**Comprobado**: el banco de la IA (11 posiciones, incluidas ataque y bloqueo) en verde
en los cuatro tableros con el piloto encendido.

## 10 · Mulligan de la IA · hecho

`handScore()` puntúa la mano (2-4 tierras, jugada temprana, fuentes del color) y la IA
hace mulligan por debajo del umbral, no por número de tierras a secas. La posición
«mulligan» del banco comprueba mano buena/mala en los cuatro tableros.

## 11 · Lista de la compra · hecho

`renderBuyBox()` ya listaba faltantes; ahora lleva precio unitario y subtotal por línea,
presupuesto global (se guarda en `mtgb_budget_v1` y avisa si te pasas) y exportación a
`.txt`, además de copiar la lista.

**Comprobado**: mazo con 3 `Doom Blade` (tienes 1) y 4 `Divination` → 2 líneas con
subtotales, total ≈ $2.15; con presupuesto 5 → «dentro del presupuesto».

## 12 · Enlace para compartir · hecho

Botón «⇪ Compartir mazo»: `sharePayload()` reutiliza el serializado de `testDeck()`
(formato, nombre, comandante y lista), lo pasa a base64url y lo pone en el hash
(`#d=…`), sin subir nada a ningún sitio. Al cargar, `loadShare()` reconstruye el mazo
(agrupa copias, resuelve nombres con `resolveDeckNames`).

**Comprobado**: enlace de 1.231 caracteres → recargar la página → vuelven las mismas
60 cartas (24 Forest, 30 Llanowar Elves, 2 Lightning Bolt, 2 Doom Blade, 2 sin datos).

## 13 · Banco de pruebas de la IA · hecho

`__aiTest()` monta 11 posiciones (combate, bloqueo doble, arrollar, first strike,
deathtouch, menaza, vidas, daño de comandante, mulligan, piloto) y devuelve
`{n, ok, got, exp}` por posición. Una sola copia de `planAttackers`.

**Comprobado**: `11/11` en `standard`, `commander`, `brawl` y `captain`.

## Añadidos fuera de la lista

- **Selectores con el piloto encendido** (28 nov 2026): `#rulesPick` de `rules_core`/`rules_more`
  esperaba un clic con el piloto puesto (scry, kicker, modos, sacrificios) y paraba el turno.
  Ahora se resuelven solos, con la rama automática de la IA o con la primera opción marcada.
  Ver `AGENTS.md` → «Selectores de cartas con el piloto encendido».
- **Cartas partidas con el piloto** (28 nov 2026): el selector de mitad tomaba la primera cara;
  ahora, con «Pilote : SÍ», se usa `aiSplitChoice` (la misma elección que la IA). Comprobado con
  una partida de prueba: sin piloto abre el selector, con piloto lanza «Robo» (la cara que puntúa
  la IA) sin ventana.

- **Sobres y álbum** (29 nov 2026): sección nueva en la Forja con un sobre por partida
  jugada, cinco colecciones para elegir, sobres realistas de 15 cartas y álbum por set.
  Ver `AGENTS.md` → «Sobres y álbum en la Forja».

- **Análisis de tipos y cuerpos** (29 nov 2026): cuarta pestaña de la Forja con reparto de
  tipos, arquetipo detectado, estadísticas de las criaturas (F/R por maná, test vainilla,
  resistencia frente a removal barato) y recomendaciones con números. Revisada el 29 nov:
  estado de mazo vacío, «Resolviendo N cartas…» y objetivos por formato (tabla propia de
  Commander). Ver `AGENTS.md` → «Sección «Análisis» de la Forja».
