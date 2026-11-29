# PLAN · Commander hacia «Magic Arena»

Objetivo: que el tablero de `commander.html` se vea y se sienta como Magic Arena y que las reglas
cubran lo que se juega de verdad.

## Regla de versionado (decidida con el usuario)

- Se trabaja **solo** sobre `commander.html` (la última versión).
- `commander-v1.html`, `commander-v2.html` y `commander-v3.html` quedan **congeladas**: no se
  regeneran ni se reescriben.
- Cuando haya un cambio **significativo de verdad**, se añade una versión nueva
  (`commander-v4.html`, `v5`…) copiando el estado actual, y se sigue trabajando en `commander.html`.

## Diagnóstico inicial

- [x] El tablero parecía plano y negro: la capa «UX LAYER 2» imponía `background:#0a0f15!important`
      sobre `.jmain`, tapando la mesa de `#jTable`.
- [x] El raíl izquierdo real es `.jrail.jrail-left`, no `.jside`; varias capas lo redimensionaban
      en conflicto.
- [x] Las cartas salían en negro de forma intermitente: `img{content-visibility:auto}` de una capa
      antigua y falta de invalidación de raster al insertar cartas nuevas.

## Decisiones técnicas

- Una **capa final** (`#arena-v15-final`) al final del documento, con `!important` solo en lo
  disputado. Las capas viejas no se reescriben: el resto del juego queda intacto y se puede
  revertir borrando la capa.
- **Sin cajas de zona**: Arena no dibuja rectángulos; las cartas flotan sobre la mesa con sombra.
- **Vida a la izquierda, montones a la derecha** de cada fila, con `.jplayer-utility{display:contents}`
  y rejilla de 3 columnas por zona.
- **Cartas planas**: el `perspective()` permanente de todas las cartas se queda solo en el hover;
  evita capas 3D permanentes (origen del pintado en negro).
- **Empujón de raster** (`#arena-paint-js`) al insertar cartas nuevas: un frame con
  `translateZ(0)` en la mesa fuerza el repintado.
- Las reglas se arreglan en el motor y se verifican en partida, no solo con la sintaxis.

## v1 · Piel Arena (congelada en `commander-v1.html`)

- [x] Mesa de pizarra con viñeta, borde y textura sutil.
- [x] Zonas sin caja, etiquetas fuera, línea de combate con rombo al centro.
- [x] Vida grande tipo placón dorado, ajuste −/+ al pasar el ratón.
- [x] Montones como cartas apiladas (arte + contador) a la derecha de cada fila.
- [x] Cartas de campo y mano más grandes, sin borde, con sombra profunda; giro a 90°.
- [x] Orden Arena: la IA con mano arriba, campo y tierras pegadas al centro; tú al revés.
- [x] Encaje exacto en el viewport (sin scroll) a 1440×900.
- [x] Arreglo del pintado en negro (Content-Visibility + empujón de raster).

## v2 · Reglas verificables (congelada en `commander-v2.html`)

- [x] Tres regex con backspace (`0x08`) sustituidas por `\b`
      (`/sacrifice\s+(a|an|another)\b/i`, `/\b(has|gains?)\b/`).
- [x] `{X}{X}` cuesta X dos veces (`xTimes`): verificado con Walking Ballista
      ({X}{X} con 6 manás → el selector ofrece 0..3).
- [x] «enters with X +1/+1 counters» aplicado al lanzar con X: X=3 → criatura 3/3, 6 tierras giradas.
- [x] `manaSummary` ya no cuenta maná de criaturas con mareo de invocación
      (6 Bosques + Llanowar Elves enfermo → «6 maná disponible»).
- [x] El selector de X muestra el coste real (`{2}` para X=1 en `{X}{X}`).

## v3 · Feedback de combate (congelada en `commander-v3.html`)

- [x] Marca de daño `−N` sobre la criatura herida, con la Fuerza/Resistencia en rojo.
- [x] Halo dorado de prioridad cuando es tu turno y puedes actuar.

## v4 · Capa consolidada y raíl estrecho (congelada en `commander-v4.html`)

- [x] `#arena-v15-final` consolidada en un único bloque: 93 reglas / 283 declaraciones →
      62 / 252, sin ninguna pareja (selector, propiedad) repetida. Cada propiedad se queda con
      su última aparición y el orden de los selectores no cambia, así que los empates de
      especificidad se resuelven exactamente igual que antes (`tmp/consolidate_v15.py`).
- [x] Equivalencia comprobada en partida: mismos rectángulos y estilos calculados en 60 nodos del
      tablero; las únicas diferencias son las alturas de dos cajas del raíl (efecto buscado).
- [x] Raíl sin recorte: el recuadro de daño de mando pedía 228 px en una columna de 138; ahora va
      a una columna y el «−/+» de impuesto cabe en una línea.
- [x] Ventana ≤1080 px: el raíl pasa a tira superior y la página se desplaza. `.jmain` recupera
      `grid-column:1` (una capa antigua lo fijaba en la 2 y una plantilla de una columna creaba
      una segunda columna fantasma de 286 px que cortaba el raíl).
- [x] Verificado a 1440×900, 1000×820 y 760×820: `scrollWidth === clientWidth` en el raíl, nada
      fuera de sus bordes, mano dentro de la mesa y sin errores JS.

## Consolidación legible de la capa final

- [x] Un solo bloque por temas («Mesa», «Filas: orden Arena, vida y montones», «Mano»,
      «Zonas y cartas», «Raíl lateral y comandante», «Ventana estrecha»). Ni un comentario
      `v15b…v15g` suelto: cada tema se lee de arriba abajo y una propiedad aparece una sola vez
      por selector.
- [x] Fuera lo que ya estaba anulado: `[id="jTable"] .jinfo .jmeta` (lo pisaba `#jTable`),
      `.pile-caption` genérico (lo pisa `.jplayer-piles .pile-caption`), los cuatro
      `#jZone .bcard .nm` (los cubre `.jzone .bcard .nm`), `.jside` (no existe en el DOM),
      `.jplayer-ai .jplayer-cards` (repetía lo que ya dice `.jplayer-cards`) y el `font-size`
      de `.cmczdmg .r b` (lo pisa `#jCmd b`, con dos ids). De esa regla se conservan
      `min-width` y `text-align`, que sí hacían trabajo.
- [x] Comprobado cambiando la capa vieja por la nueva sobre la misma partida: 0 diferencias
      en 72 elementos × 2 estados (prioridad on/off) a 1440×900 y 0 en 51 elementos a 1000×820,
      con cartas de prueba en campo y tierras para cubrir esas reglas.

## Auditoría del plan (29 nov 2026)

Banco reproducible: `tmp/plan_audit_test.js` (se pega en la consola con la partida abierta;
`fetch` + `eval` + `__planAudit()`). Da **8/9**: sagas, tripular (3 casos), protección por color
y vida a cero pasan; falla solo la pila en `G` (ver el aviso de la Fase 1). Lo que sigue sin
código que lo cubra, por orden de utilidad:

1. Prioridades y ventana de respuesta en las fases principales (Fase 1) — hoy la IA y tú jugáis
   por turnos sin pasar prioridad.
2. Pila de hechizos de verdad (Fase 1/4): copias de hechizos, contrarrestar con objetivos y
   pruebas de dos hechizos encadenados.
3. Prevención y reemplazos de daño por fuente/número permanente (Fase 2 y 4).
4. Disparos completos por daño recibido (Fase 2).
5. Equipos completos (costes alternativos y reconfigurar) y auras completas (Fase 3).
6. Modos, X, dividido, kicker y convoca «completos» (Fase 4): hoy hay base, no todos los casos.
7. `todo/par` de `REGLAS_CARTAS.md`, bancos por set y auditoría automática de cartas (Fase 5).

## Pendiente

- ## Plan de reglas restantes

### Fase 1 - pila y prioridades
- [x] Base mínima de `G.stack` y marcador de contrarrestar para un solo hechizo.
      **Aviso (auditoría 29 nov 2026)**: la pila LIFO vive en `js/forge_compat.js` (su propia
      clase, con `pushStack`/`resolveTop`/`counterTop`), **no** en el estado del tablero: en
      `G` esos tres métodos son `undefined`. Lo que juega la partida es el marcador simple
      «preparado para contrarrestar el próximo hechizo», no una pila real.
- [x] Contrarrestar el siguiente hechizo lanzado por el rival en la compatibilidad mínima.
- [x] Pila LIFO de objetos con `push`, `resolveTop` y `counterTop`.
- [ ] Prioridades de jugador activo/no activo y ventana de respuesta en fases principales.
- [x] Pruebas reproducibles: dos hechizos, contrarrestar, contrarrestado y pila vacía.
      `tmp/counter_test.js` → `__counterTest()`, sobre clics reales en `#jYouHand`. 4/4 el
      29 nov 2026 en `standard.html`: `G.stack` es `undefined` (no hay pila), un hechizo se
      lanza, con `counterBy` puesto **se contrarresta** (va al cementerio y el marcador se
      gasta) y el siguiente se resuelve. Fija el modelo actual: resolución inmediata y
      «contrarresta el próximo hechizo no criatura», no una pila real.

### Fase 2 - daño, reemplazos y vida
- [x] Prevención básica al recibir daño de combate.
- [ ] Prevención exacta por fuente, número y permanente.
- [ ] Sustituciones por fuente, color y tipo de daño.
- [x] «you lose life», «each player loses life» y «target opponent loses life».
- [x] «gain that much life» básico para Vito.
- [x] Disparos por pérdida de vida en permanentes.
- [ ] Disparos completos por daño recibido y reemplazos por fuente.
- [~] Empate a cero y estados basados en vida con varios jugadores.
      Verificado el 29 nov 2026: con `P.life=0` y `checkLife()` la partida termina (`G.over`).
      El empate a cero y los estados con varios jugadores siguen abiertos.

### Fase 3 - permanentes estructurales
- [x] Transformación/doble cara: alterna caras y P/T en permanentes con faces.
- [x] Sagas por capítulo real y sacrificio al superar el último capítulo.
      (`js/saga_pw.js`: contador de relato al entrar, capítulo por contador y sacrificio al
      terminar el último; `__sagaChapters`/`__sagaMax` leen «I — …», «II, III — …». Verificado
      el 29 nov 2026: la carta de prueba `I — a / II, III — b` da capítulos 1, 2 y 3 con máximo 3.)
- [x] Vehículos con tripular para IA y humano, sin girar incorrectamente.
      (`js/rules_more.js`: `crewN`, `canCrew`, `doCrew`, `uncrewAll`.) Verificado el 29 nov 2026
      en partida real: un vehículo «Crew 3» con una criatura 4/4 — `canCrew` dice que sí, `doCrew`
      gira al tripulante y el vehículo pasa a criatura, y `uncrewAll` lo devuelve a artefacto.
- [x] Equipar básico con selector humano, coste y desenganche al morir.
- [ ] Equipos completos con costes alternativos y reconfigurar.
- [x] Auras básicas: selección de objetivo, anexo y salida al cementerio. **Corregido el 29 nov
      2026** (capa `aura-rules`): el anexo no existía en `captain.html` y en los otros tres el
      aura se anexaba pero su texto solo regalaba palabras clave de una lista fija, así que
      Pacifism («can't attack or block») no hacía nada. Ahora el barrido anexa lo que entró sin
      huésped, `grantedKw` traduce «can't attack»/«can't block» al motor, se suman los
      «gets +N/+N», se regalan las palabras clave del texto y el aura huérfana va al cementerio.
- [ ] Auras completas: control (`Confiscate`, `Metamorphic Alteration`), reemplazos temporales
      (`Imprisoned in the Moon`, `Witness Protection`: pierde habilidades y cambia tipo) y
      auras sobre tierras con maná extra (`Wild Growth`). La protección al elegir huésped ya se
      respeta (`protectsFrom` de cada tablero).

### Fase 4 - cartas con reglas dependientes
- [x] Permitir lanzar cartas con Flash fuera de la fase principal en la decisión de mano.
- [x] Protección/Hexproof en la selección de objetivos y Ward con coste básico.
- [~] Protección exacta por tipo/texto y Ward con costes alternativos complejos.
      Verificado el 29 nov 2026: `__setRules.protInfo` saca los colores de «protection from
      black» y `protectsFrom` repele negro (true) y no blanco (false) en standard, commander y
      brawl. Queda abierto el Ward con costes alternativos complejos.
- [x] **Protección en `captain.html`** (cerrado el 29 nov 2026): capa propia `captain-protect`
      con `protInfo` (lee varios «protection from …» del mismo texto), `protectsFrom` y
      envoltorios de `applySpell`/`bestTargets` (la carta del hechizo viaja en `_capSrc`),
      `aiBlocks`, `resolveCombat` y `attachEquip`; expone `window.__setRules` y
      `window.__captainProt`. El envoltorio se reinstala en DOMContentLoaded, `load`, +400 y
      +1500 ms porque `forge_compat` y las capas de reglas redefinen `applySpell` después.
      Verificado: un hechizo verde contra Blightbeetle deja solo a Grizzly Bears; «protection
      from green and from blue» filtra azul y admite negro; el bloqueo ilegal no hace daño (el
      atacante golpea al jugador) y el bloqueo legal sigue igual. De paso se arregló el
      `toLower()` de `js/rules_core.js`, que lanzaba TypeError al apuntar a una criatura con
      protección (afectaba a los cuatro tableros).
- [ ] Modos, X, modo dividido, kicker, convoca y costes alternativos completos.
- [x] Copias de permanentes y ganar el control básico.
- [ ] Copias de hechizos con pila y elecciones exactas.
- [ ] Reparto de daño, prevención y reemplazo por permanente.

### Fase 5 - cobertura de la base
- [~] Eliminar los pendientes `todo/par` de `REGLAS_CARTAS.md`.
      El único **`todo`** (Caminar por X) está hecho: `landwalkOf`/`landwalkBlocked` en
      `rules-core 3.1`, comprobado el 29 nov 2026 (con una Isla enfrente no se puede bloquear;
      sin ella, sí). Quedan **16 `par`** (Guardia, Protección, Destello, Moler, Pelear, Equipar,
      Feroz, Formidable, Batallón, Sotobosque, Dominio, Contemplar, Alianza, Histórico, Conjuro
      legendario y la ficha de Comida).
- [ ] Bancos por set y por mecánica sobre partidas reales.
- [x] Auditoría automática de tarjetas sin efecto o con efecto ambiguo.
      `tmp/audit_cards.py` recoge los patrones de `js/*.js` y de los tableros y clasifica las
      3.323 cartas de `data/cartas_reglas.json`. Resultado del 29 nov 2026: 92,2 % reconocidas,
      3,8 % solo palabras clave, 3,7 % sin texto y **9 cartas (0,3 %) sin ningún patrón**:
      Hushwing Gryff, Illusory Angel, Trumpet Blast, Enigma Drake (2 impresiones), Rule of Law,
      Herald of Eternal Dawn, Sphinx of the Guildpact y Tarmogoyf. Informe:
      `tmp/audit_cards_report.md`. Es una medida de *encaje con el código*, no una garantía de
      que la carta se resuelva bien: dice qué textos no toca nadie, no cuáles están mal.
- [x] Pruebas en los cuatro tableros para cada sistema compartido.
      (`tmp/plan_audit_test.js` → `__planAudit()`; es independiente del tablero.) Resultado del
      29 nov 2026: standard **8/9**, commander **8/9**, brawl **8/9**, captain **6/9**. Los fallos
      son de motor, no de prueba: en los tres mayores solo falta la pila de `G`; en captain fallan
      además las dos de protección (ver el punto siguiente).

Cobertura literal de todo el reglamento: se ataca por sistemas jugables y casos medibles.
- Absorber las ~12 capas anteriores (la capa final ya es un bloque único y legible).
- El orden de las declaraciones dentro de una regla se conserva a propósito: `font` y `border`
  son atajos y reordenarlos cambiaría el resultado (p. ej. `.pmini .cnt`).
