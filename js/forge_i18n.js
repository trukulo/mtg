/* =========================================================
   Forja de mazos · capa de idioma (ES / EN / FR)
   Sigue la misma clave que la portada y los tableros (cj2_lang),
   así que la Forja abre en el idioma elegido en el portal y lo
   cambia en los dos sentidos.

   Traduce texto y atributos por diccionario exacto: lo que no
   está en la tabla (nombres de cartas, sets, códigos) se queda
   como está, sin inventar.
   ========================================================= */
(function () {
  'use strict';

  var KEY = 'cj2_lang';
  var LANGS = { es: 0, en: 1, fr: 2 };

  /* ---------- diccionario: español → [inglés, francés] ---------- */
  var D = {
    /* portada y cabecera */
    '← Portada': ['← Home', '← Accueil'],
    'Magic TruTools · construcción': ['Magic TruTools · building', 'Magic TruTools · construction'],
    'Sobres': ['Boosters', 'Boosters'],
    'Mazo virtual': ['Virtual deck', 'Deck virtuel'],
    'Mi colección': ['My collection', 'Ma collection'],
    'Horda · 99': ['Horde · 99', 'Horde · 99'],
    'Horda': ['Horde', 'Horde'],
    'Editar': ['Edit', 'Éditer'],
    'Ver': ['View', 'Voir'],
    'Ocultar': ['Hide', 'Masquer'],
    'Buscador en lista, el mazo a la derecha con análisis y curva':
      ['List search, the deck on the right with analysis and curve', 'Recherche en liste, le deck à droite avec analyse et courbe'],
    'Cartas en imagen grande, apiladas por categoría con su cabecera':
      ['Big card images, stacked by category with a header', 'Grandes images, empilées par catégorie avec en-tête'],

    /* ajustes */
    'Formato': ['Format', 'Format'],
    'Identidad de color': ['Colour identity', 'Identité de couleur'],
    'Comandante': ['Commander', 'Commandant'],
    'Capitán': ['Captain', 'Capitaine'],
    'Sin comandante todavía': ['No commander yet', 'Pas encore de commandant'],
    'Busca una carta y pulsa ★, o deja que la app elija uno.':
      ['Search a card and press ★, or let the app pick one.', 'Cherchez une carte et appuyez sur ★, ou laissez l’app en choisir un.'],
    'Sugerir': ['Suggest', 'Suggérer'],
    'Blanco': ['White', 'Blanc'],
    'Azul': ['Blue', 'Bleu'],
    'Negro': ['Black', 'Noir'],
    'Rojo': ['Red', 'Rouge'],
    'Verde': ['Green', 'Vert'],

    /* horda */
    'Mazo Horda': ['Horde deck', 'Deck Horde'],
    '99 criaturas, cero decisiones': ['99 creatures, zero decisions', '99 créatures, zéro décision'],
    'Un mazo pensado para jugar al modo Horda de Magic en mesa: criaturas de 1 a 3 maná, sin tierras, sin comandante y sin una sola decisión. Todos los efectos se disparan solos al entrar, atacar o morir.':
      ['A deck built for tabletop Magic Horde: creatures costing 1 to 3 mana, no lands, no commander and not a single decision. All effects trigger by themselves on entering, attacking or dying.',
       'Un deck pensé pour le mode Horde de Magic sur table : créatures de 1 à 3 manas, sans terrains, sans commandant et sans la moindre décision. Tous les effets se déclenchent seuls à l’arrivée, à l’attaque ou à la mort.'],
    'La app no tiene tablero de Horda: aquí se construye la biblioteca de 99 cartas, se analiza carta a carta y se imprime el mazo (reglas, lista y proxies) para jugarlo con tus amigos.':
      ['The app has no Horde board: here you build the 99-card library, analyse it card by card and print the deck (rules, list and proxies) to play it with your friends.',
       'L’app n’a pas de plateau Horde : ici on construit la bibliothèque de 99 cartes, on l’analyse carte par carte et on imprime le deck (règles, liste et proxies) pour y jouer entre amis.'],
    'Generar horda (99)': ['Generate horde (99)', 'Générer la horde (99)'],
    'Completar huecos': ['Fill the gaps', 'Compléter les trous'],
    'PDF / Imprimir': ['PDF / Print', 'PDF / Imprimer'],
    'Incluir proxies (9 por hoja)': ['Include proxies (9 per sheet)', 'Inclure des proxies (9 par feuille)'],

    /* buscador virtual */
    'Cartas de los sets que elijas': ['Cards from the sets you pick', 'Cartes des sets que vous choisissez'],
    'Sin límite de colección: busca dentro de los sets escogidos y monta el mazo carta a carta. Si no eliges comandante ni colores, la app propone ambos.':
      ['No collection limit: search inside the chosen sets and build the deck card by card. If you pick no commander or colours, the app suggests both.',
       'Sans limite de collection : cherchez dans les sets choisis et montez le deck carte par carte. Si vous ne choisissez ni commandant ni couleurs, l’app propose les deux.'],
    'Sets y filtros': ['Sets and filters', 'Sets et filtres'],
    'Sets y filtros de la búsqueda': ['Search sets and filters', 'Sets et filtres de la recherche'],
    'Limpiar': ['Clear', 'Effacer'],
    'Sets del mazo': ['Deck sets', 'Sets du deck'],
    'Busca un set: Foundations, Bloomburrow…': ['Search a set: Foundations, Bloomburrow…', 'Cherchez un set : Foundations, Bloomburrow…'],
    'Añadir set': ['Add set', 'Ajouter un set'],
    'Quitar todos': ['Remove all', 'Tout retirer'],
    'Tipo de carta': ['Card type', 'Type de carte'],
    'Todo': ['All', 'Tout'],
    'Criaturas': ['Creatures', 'Créatures'],
    'Instantáneos': ['Instants', 'Éphémères'],
    'Conjuros': ['Sorceries', 'Rituels'],
    'Artefactos': ['Artifacts', 'Artefacts'],
    'Encantamientos': ['Enchantments', 'Enchantements'],
    'Planeswalkers': ['Planeswalkers', 'Planeswalkers'],
    'Legendarias': ['Legendary', 'Légendaires'],
    'Tierras': ['Lands', 'Terrains'],
    'Coste y orden': ['Cost and order', 'Coût et tri'],
    'Cualquier coste': ['Any cost', 'N’importe quel coût'],
    'Coste 1 o menos': ['Cost 1 or less', 'Coût 1 ou moins'],
    'Coste 2 o menos': ['Cost 2 or less', 'Coût 2 ou moins'],
    'Coste 3 o menos': ['Cost 3 or less', 'Coût 3 ou moins'],
    'Coste 4 o menos': ['Cost 4 or less', 'Coût 4 ou moins'],
    'Coste 5 o menos': ['Cost 5 or less', 'Coût 5 ou moins'],
    'Más jugadas': ['Most played', 'Les plus jouées'],
    'Nombre': ['Name', 'Nom'],
    'Coste': ['Cost', 'Coût'],
    'Más recientes': ['Newest', 'Les plus récentes'],
    'Solo cartas que tengo': ['Only cards I own', 'Seulement les cartes que je possède'],
    'Colores': ['Colours', 'Couleurs'],
    'Cualquiera': ['Any', 'N’importe lequel'],
    'Contiene los seleccionados': ['Contains the selected ones', 'Contient les couleurs choisies'],
    'Exactamente estos colores': ['Exactly these colours', 'Exactement ces couleurs'],
    'Dentro de la identidad elegida': ['Within the chosen identity', 'Dans l’identité choisie'],
    'Colores seleccionados': ['Selected colours', 'Couleurs sélectionnées'],
    'Desde': ['From', 'De'],
    'Hasta': ['To', 'À'],
    'Año desde': ['Year from', 'Année de'],
    'Año hasta': ['Year to', 'Année à'],
    'Rareza': ['Rarity', 'Rareté'],
    'Cualquier rareza': ['Any rarity', 'N’importe quelle rareté'],
    'Común': ['Common', 'Commune'],
    'Infrecuente': ['Uncommon', 'Peu commune'],
    'Rara': ['Rare', 'Rare'],
    'Mítica': ['Mythic', 'Mythique'],
    'Especial': ['Special', 'Spéciale'],
    'Tipo de efecto': ['Effect type', 'Type d’effet'],
    'Cualquier efecto': ['Any effect', 'N’importe quel effet'],
    'Roba cartas': ['Draws cards', 'Pioche des cartes'],
    'Descarta': ['Discard', 'Défausser'],
    'Retira criaturas': ['Removes creatures', 'Retire des créatures'],
    'Acelera maná': ['Ramps mana', 'Accélère le mana'],
    'Crea fichas': ['Creates tokens', 'Crée des jetons'],
    'Contadores': ['Counters', 'Marqueurs'],
    'Gana vidas': ['Gains life', 'Gagne des vies'],
    'Muele': ['Mills', 'Meule'],
    'Adivina/vigila': ['Scry/surveil', 'Scry/surveillance'],
    'Protección/indestructible': ['Protection/indestructible', 'Protection/indestructible'],
    'Recupera cementerio': ['Recurses the graveyard', 'Récupère le cimetière'],
    'Hace daño': ['Deals damage', 'Inflige des blessures'],
    'Precio por carta': ['Price per card', 'Prix par carte'],
    'mín': ['min', 'min'],
    'máx': ['max', 'max'],
    'Precio mínimo por carta (USD)': ['Minimum price per card (USD)', 'Prix minimum par carte (USD)'],
    'Precio máximo por carta (USD)': ['Maximum price per card (USD)', 'Prix maximum par carte (USD)'],
    'Quitar el límite de precio': ['Remove the price limit', 'Retirer la limite de prix'],
    'Los filtros se suman a la sintaxis de Scryfall:': ['Filters add to Scryfall syntax:', 'Les filtres s’ajoutent à la syntaxe Scryfall :'],
    'Filtros y sets': ['Filters and sets', 'Filtres et sets'],
    'Nombre o texto de reglas. Enter para buscar.': ['Name or rules text. Enter to search.', 'Nom ou texte de règles. Entrée pour chercher.'],
    'Buscar': ['Search', 'Chercher'],
    'Generar mazo completo': ['Generate a full deck', 'Générer un deck complet'],
    'Añade cartas a los huecos sin borrar lo que ya tienes': ['Adds cards to the empty slots without deleting what you have', 'Ajoute des cartes aux emplacements vides sans effacer ce que vous avez'],
    'Sugerir cartas': ['Suggest cards', 'Suggérer des cartes'],
    'Cartas populares que aún no están en el mazo': ['Popular cards not yet in the deck', 'Cartes populaires pas encore dans le deck'],
    'Precio por carta que usa el generador (Scryfall, USD)': ['Price per card used by the generator (Scryfall, USD)', 'Prix par carte utilisé par le générateur (Scryfall, USD)'],
    'Quitar todos los filtros': ['Remove all filters', 'Retirer tous les filtres'],
    'Agrupar las cartas': ['Group the cards', 'Grouper les cartes'],

    /* colección */
    'Colección física': ['Physical collection', 'Collection physique'],
    'Solo con lo que tienes': ['Only with what you own', 'Seulement avec ce que vous possédez'],
    'Pega tu colección una vez: queda guardada en este navegador. A partir de ahí el mazo se monta solo con tus cartas; las básicas se dan por ilimitadas.':
      ['Paste your collection once: it stays saved in this browser. From then on the deck is built only with your cards; basics are treated as unlimited.',
       'Collez votre collection une fois : elle reste enregistrée dans ce navigateur. Ensuite, le deck se construit uniquement avec vos cartes ; les terrains de base sont illimités.'],
    'Resolver': ['Resolve', 'Résoudre'],
    'Filtrar tus cartas por nombre o tipo…': ['Filter your cards by name or type…', 'Filtrer vos cartes par nom ou type…'],
    'Cargar o ampliar mi colección': ['Load or extend my collection', 'Charger ou étendre ma collection'],
    'Resolver y guardar': ['Resolve and save', 'Résoudre et enregistrer'],
    'Vaciar colección': ['Clear collection', 'Vider la collection'],
    'Formato libre: una carta por línea con su cantidad. Se aceptan listas de ManaBox, Moxfield o Archidekt y CSV con cabecera.':
      ['Free format: one card per line with its quantity. ManaBox, Moxfield or Archidekt lists and headed CSV are accepted.',
       'Format libre : une carte par ligne avec sa quantité. Les listes ManaBox, Moxfield ou Archidekt et les CSV avec en-tête sont acceptés.'],
    '¿Te falta una carta? Búscala y márcala como tuya.': ['Missing a card? Search it and mark it as yours.', 'Une carte vous manque ? Cherchez-la et marquez-la comme vôtre.'],
    'Generar con lo que tengo': ['Generate with what I own', 'Générer avec ce que j’ai'],

    /* mazo */
    'Tu mazo': ['Your deck', 'Votre deck'],
    'Ponle nombre al mazo…': ['Name your deck…', 'Donnez un nom à votre deck…'],
    'Guardado automático en este navegador.': ['Saved automatically in this browser.', 'Enregistré automatiquement dans ce navigateur.'],
    'Cartas': ['Cards', 'Cartes'],
    'Únicas': ['Unique', 'Uniques'],
    'No básicas': ['Non-basic', 'Non-basiques'],
    'Copias': ['Copies', 'Copies'],
    'Coste medio': ['Average cost', 'Coût moyen'],
    'Precio': ['Price', 'Prix'],
    'Filtrar el mazo por nombre o tipo…': ['Filter the deck by name or type…', 'Filtrer le deck par nom ou type…'],
    'Agrupar: tipo': ['Group: type', 'Grouper : type'],
    'Agrupar: categoría': ['Group: category', 'Grouper : catégorie'],
    'Agrupar: coste': ['Group: cost', 'Grouper : coût'],
    'Agrupar: color': ['Group: colour', 'Grouper : couleur'],
    'Sin agrupar': ['No grouping', 'Sans regroupement'],
    'Agrupar las cartas del mazo': ['Group the deck cards', 'Grouper les cartes du deck'],
    'Orden: coste': ['Sort: cost', 'Tri : coût'],
    'Orden: nombre': ['Sort: name', 'Tri : nom'],
    'Orden: precio': ['Sort: price', 'Tri : prix'],
    'Ordenar las cartas del mazo': ['Sort the deck cards', 'Trier les cartes du deck'],
    'Alternar entre lista y cartas': ['Toggle between list and cards', 'Basculer entre liste et cartes'],
    'Vista: lista': ['View: list', 'Vue : liste'],
    'Vista: cartas': ['View: cards', 'Vue : cartes'],
    'Auto-clasificar': ['Auto-classify', 'Auto-classer'],
    'Asignar categoría a las cartas que no la tengan': ['Assign a category to cards that lack one', 'Attribuer une catégorie aux cartes qui n’en ont pas'],
    'Banco de ideas': ['Idea bench', 'Banc d’idées'],
    'Vaciar': ['Clear', 'Vider'],
    'Vaciar el banco de ideas': ['Clear the idea bench', 'Vider le banc d’idées'],
    'Todavía no hay cartas. Usa el buscador o genera un mazo completo.': ['No cards yet. Use the search or generate a full deck.', 'Pas encore de cartes. Utilisez la recherche ou générez un deck complet.'],
    'Análisis del mazo': ['Deck analysis', 'Analyse du deck'],
    'Resumen': ['Summary', 'Résumé'],
    'Curva': ['Curve', 'Courbe'],
    'Sinergia': ['Synergy', 'Synergie'],
    'Ranking': ['Ranking', 'Classement'],
    'Bracket': ['Bracket', 'Bracket'],
    'Goldfish': ['Goldfish', 'Goldfish'],
    'Más acciones del mazo': ['More deck actions', 'Plus d’actions du deck'],
    '⇪ Compartir mazo': ['⇪ Share deck', '⇪ Partager le deck'],
    'Copia un enlace con el mazo dentro (el código va en el hash: no se sube a ningún sitio).':
      ['Copies a link with the deck inside (the code stays in the hash: nothing is uploaded).',
       'Copie un lien contenant le deck (le code reste dans le hash : rien n’est envoyé).'],
    '↶ Deshacer': ['↶ Undo', '↶ Annuler'],
    'Deshacer el último cambio (Ctrl+Z)': ['Undo the last change (Ctrl+Z)', 'Annuler la dernière modification (Ctrl+Z)'],
    '↷ Rehacer': ['↷ Redo', '↷ Rétablir'],
    'Rehacer (Ctrl+Y / Ctrl+Shift+Z)': ['Redo (Ctrl+Y / Ctrl+Shift+Z)', 'Rétablir (Ctrl+Y / Ctrl+Shift+Z)'],
    'Mano inicial': ['Opening hand', 'Main de départ'],
    'Roba una mano inicial de 7 cartas al azar': ['Draws a random opening hand of 7 cards', 'Pioche une main de départ de 7 cartes au hasard'],
    'Copiar lista': ['Copy list', 'Copier la liste'],
    'Descargar .txt': ['Download .txt', 'Télécharger .txt'],
    'Mazos guardados…': ['Saved decks…', 'Decks enregistrés…'],
    'Cargar': ['Load', 'Charger'],
    'Borrar': ['Delete', 'Supprimer'],
    'Importar una lista': ['Import a list', 'Importer une liste'],
    'Pegar': ['Paste', 'Coller'],
    'Pegar la lista del portapapeles': ['Paste the list from the clipboard', 'Coller la liste depuis le presse-papiers'],
    'Importar': ['Import', 'Importer'],
    '▶ Probar en el tablero': ['▶ Try it on the board', '▶ Tester sur le plateau'],
    'Abre el tablero con este mazo contra la IA. No se guarda en el tablero.':
      ['Opens the board with this deck against the AI. Nothing is saved on the board.',
       'Ouvre le plateau avec ce deck contre l’IA. Rien n’est enregistré sur le plateau.'],
    'Guardar': ['Save', 'Enregistrer'],
    'Idioma': ['Language', 'Langue'],
    'Idioma, edición y set de la carta': ['Card language, edition and set', 'Langue, édition et set de la carte'],
    'Filtrar set o código…': ['Filter set or code…', 'Filtrer set ou code…'],
    'Quitar impresión': ['Remove printing', 'Retirer l’impression'],
    'Cerrar': ['Close', 'Fermer'],
    'Sin límite de precio': ['No price limit', 'Sans limite de prix'],
    'Coste máximo': ['Maximum cost', 'Coût maximum'],
    'Ordenar por': ['Sort by', 'Trier par'],
    'Modo de construcción': ['Build mode', 'Mode de construction'],
    'Modo de filtro de color': ['Colour filter mode', 'Mode de filtre de couleur'],
    'Curva de maná de los hechizos': ['Spell mana curve', 'Courbe de mana des sorts'],
    'Ordenar las cartas': ['Sort the cards', 'Trier les cartes'],

    /* categorías del mazo */
    'Rampa': ['Ramp', 'Ramp'],
    'Robo': ['Draw', 'Pioche'],
    'Respuesta': ['Answer', 'Réponse'],
    'Barrido': ['Wipe', 'Balayage'],
    'Tutores': ['Tutors', 'Tuteurs'],
    'Fichas': ['Tokens', 'Jetons'],
    'Otros': ['Others', 'Autres'],
    'Otras': ['Other', 'Autres'],
    'Sin categoría': ['No category', 'Sans catégorie'],
    'Repetidas': ['Repeated', 'En double'],
    'Mazo': ['Deck', 'Deck'],

    /* mensajes frecuentes */
    'El mazo está vacío': ['The deck is empty', 'Le deck est vide'],
    'Ninguna carta coincide con el filtro.': ['No card matches the filter.', 'Aucune carte ne correspond au filtre.'],
    'Copiado': ['Copied', 'Copié'],
    'Deshecho': ['Undone', 'Annulé'],
    'Rehecho': ['Redone', 'Rétabli'],
    'Mazo importado': ['Deck imported', 'Deck importé'],
    'Carga tu colección primero': ['Load your collection first', 'Chargez d’abord votre collection'],
    'Resolviendo…': ['Resolving…', 'Résolution…'],
    'Precios sin cargar': ['Prices not loaded', 'Prix non chargés'],
    'Sin texto de reglas.': ['No rules text.', 'Pas de texte de règles.'],
    'Scryfall no conoce esa carta.': ['Scryfall does not know that card.', 'Scryfall ne connaît pas cette carte.'],
    'No se pudo leer el archivo.': ['The file could not be read.', 'Le fichier n’a pas pu être lu.'],
    'Gestionar colección': ['Manage collection', 'Gérer la collection'],
    'Falta el comandante.': ['The commander is missing.', 'Le commandant manque.'],
    'Falta el capitán.': ['The captain is missing.', 'Le capitaine manque.'],
    'Sin sets elegidos: se busca en todo Magic.': ['No sets chosen: it searches all of Magic.', 'Aucun set choisi : la recherche couvre tout Magic.'],
    'Quitar': ['Remove', 'Retirer'],
    'Mano inicial de 7 cartas': ['Opening hand of 7 cards', 'Main de départ de 7 cartes']
  };

  /* ---------- palabras sueltas de una línea con « · » ---------- */
  var SEG = {
    'singleton': ['singleton', 'singleton'],
    'cualquier set': ['any set', 'n’importe quel set'],
    'sin filtro de color': ['no colour filter', 'sans filtre de couleur'],
    'sin decisiones': ['no decisions', 'sans décisions'],
    'sin tierras': ['no lands', 'sans terrains'],
    'sin comandante': ['no commander', 'sans commandant'],
    '1–3 maná': ['1–3 mana', '1–3 manas'],
    'capitán criatura en la zona de mando': ['creature captain in the command zone', 'capitaine créature dans la zone de commandement'],
    'Game Changers': ['Game Changers', 'Game Changers']
  };

  /* ---------- frases con números ---------- */
  var P = [
    [/^(\d+) cartas?$/, function (m) { return [m[1] + ' cards', m[1] + ' cartes']; }],
    [/^(\d+) vidas?$/, function (m) { return [m[1] + ' life', m[1] + ' points de vie']; }],
    [/^(\d+) tierras?$/, function (m) { return [m[1] + ' lands', m[1] + ' terrains']; }],
    [/^(\d+) copias?$/, function (m) { return [m[1] + ' copies', m[1] + ' copies']; }],
    [/^(\d+) sets?$/, function (m) { return [m[1] + ' set' + (m[1] === '1' ? '' : 's'), m[1] + ' set' + (m[1] === '1' ? '' : 's')]; }],
    [/^(\d+) criaturas?$/, function (m) { return [m[1] + ' creature' + (m[1] === '1' ? '' : 's'), m[1] + ' créature' + (m[1] === '1' ? '' : 's')]; }],
    [/^(\d+) hechizos?$/, function (m) { return [m[1] + ' spell' + (m[1] === '1' ? '' : 's'), m[1] + ' sort' + (m[1] === '1' ? '' : 's')]; }],
    [/^(\d+) instantáneos?$/, function (m) { return [m[1] + ' instant' + (m[1] === '1' ? '' : 's'), m[1] + ' éphémère' + (m[1] === '1' ? '' : 's')]; }],
    [/^(\d+) conjuros?$/, function (m) { return [m[1] + ' sorcer' + (m[1] === '1' ? 'y' : 'ies'), m[1] + ' rituel' + (m[1] === '1' ? '' : 's')]; }],
    [/^(\d+) artefactos?$/, function (m) { return [m[1] + ' artifact' + (m[1] === '1' ? '' : 's'), m[1] + ' artefact' + (m[1] === '1' ? '' : 's')]; }],
    [/^(\d+) Game Changers?$/, function (m) { return [m[1] + ' Game Changers', m[1] + ' Game Changers']; }],
    [/^hasta (\d+) copias$/, function (m) { return ['up to ' + m[1] + ' copies', 'jusqu’à ' + m[1] + ' copies']; }],
    [/^(\d+) de (rampa|robo|tutores|respuestas|barridos)$/, function (m) {
      var en = { rampa: 'ramp', robo: 'draw', tutores: 'tutors', respuestas: 'answers', barridos: 'wipes' };
      var fr = { rampa: 'ramp', robo: 'pioche', tutores: 'tuteurs', respuestas: 'réponses', barridos: 'balayages' };
      return [m[1] + ' ' + en[m[2]], m[1] + ' ' + fr[m[2]]];
    }],
    [/^(\d+) barridos?, (\d+) respuestas?; coste medio ([\d.,]+) con (\d+) tierras\.$/, function (m) {
      return [m[1] + ' wipe(s), ' + m[2] + ' answers; average cost ' + m[3] + ' with ' + m[4] + ' lands.',
        m[1] + ' balayage(s), ' + m[2] + ' réponses ; coût moyen ' + m[3] + ' avec ' + m[4] + ' terrains.'];
    }],
    [/^▶ Probar en (.+)$/, function (m) { return ['▶ Try it on ' + m[1], '▶ Tester sur ' + m[1]]; }],
    [/^(\d+) de (\d+)$/, function (m) { return [m[1] + ' of ' + m[2], m[1] + ' sur ' + m[2]]; }],
    [/^Faltan (\d+) cartas para las (\d+)\.$/, function (m) {
      return ['Missing ' + m[1] + ' card(s) to reach ' + m[2] + '.', 'Il manque ' + m[1] + ' carte(s) pour arriver à ' + m[2] + '.'];
    }],
    [/^Sobran (\d+) cartas: el mazo pide (\d+)\.$/, function (m) {
      return [m[1] + ' card(s) too many: the deck asks for ' + m[2] + '.', m[1] + ' carte(s) en trop : le deck en demande ' + m[2] + '.'];
    }],
    [/^(.+): (\d+) copias \(máximo (\d+)\)\.$/, function (m) {
      return [m[1] + ': ' + m[2] + ' copies (maximum ' + m[3] + ').', m[1] + ' : ' + m[2] + ' copies (maximum ' + m[3] + ').'];
    }],
    [/^Te faltan copias de (\d+) cartas para tener el mazo completo \(lista abajo\)\.$/, function (m) {
      return ['You are short ' + m[1] + ' cards to complete the deck (list below).', 'Il vous manque ' + m[1] + ' cartes pour compléter le deck (liste ci-dessous).'];
    }]
  ];

  /* una línea tipo «Commander · 100 cartas · 40 vidas · singleton» se traduce por trozos */
  function trParts(core) {
    if (core.indexOf(' · ') < 0) return null;
    var parts = core.split(' · ');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var piece = parts[i];
      var v = D[piece];
      if (v) { out.push(v[LANGS[LANG] - 1]); continue; }
      v = SEG[piece];
      if (v) { out.push(v[LANGS[LANG] - 1]); continue; }
      var hit = null;
      for (var j = 0; j < P.length; j++) {
        var m = P[j][0].exec(piece);
        if (m) { hit = P[j][1](m)[LANGS[LANG] - 1]; break; }
      }
      out.push(hit == null ? piece : hit);
    }
    return out.join(' · ');
  }

  /* ---------- idioma ---------- */
  function pickLang() {
    var saved = '';
    try { saved = (localStorage.getItem(KEY) || '').slice(0, 2).toLowerCase(); } catch (e) { }
    if (LANGS[saved] != null) return saved;
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) {
      var l = String(list[i] || '').slice(0, 2).toLowerCase();
      if (LANGS[l] != null) return l;
    }
    return 'es';
  }
  var LANG = pickLang();

  function tr(core) {
    if (LANG === 'es') return null;
    var hit = D[core];
    if (hit) return hit[LANGS[LANG] - 1];
    for (var i = 0; i < P.length; i++) {
      var m = P[i][0].exec(core);
      if (m) { var v = P[i][1](m); return v[LANGS[LANG] - 1]; }
    }
    return trParts(core);
  }

  /* ---------- texto y atributos ---------- */
  var origText = new WeakMap();
  var origAttr = new WeakMap();
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };

  function isSkipped(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (SKIP[n.tagName]) return true;
      if (n.hasAttribute && n.hasAttribute('data-no-i18n')) return true;
    }
    return false;
  }

  function doText(node) {
    var el = node.parentElement;
    if (!el || isSkipped(el)) return;
    if (!origText.has(node)) origText.set(node, node.nodeValue);
    var raw = origText.get(node);
    if (!raw || !raw.trim()) return;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    var out = tr(m[2]);
    var next = (out == null) ? raw : m[1] + out + m[3];
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function doAttr(el, name) {
    if (isSkipped(el)) return;
    var store = origAttr.get(el) || {};
    if (!(name in store)) { store[name] = el.getAttribute(name) || ''; origAttr.set(el, store); }
    var raw = store[name];
    if (!raw) return;
    var out = tr(raw.trim());
    var next = (out == null) ? raw : out;
    if (el.getAttribute(name) !== next) el.setAttribute(name, next);
  }

  function walk(root) {
    if (!root || root.nodeType === 3) { if (root) doText(root); return; }
    if (root.nodeType !== 1) return;
    if (isSkipped(root)) return;
    ['placeholder', 'title', 'aria-label', 'alt'].forEach(function (a) {
      if (root.hasAttribute && root.hasAttribute(a)) doAttr(root, a);
    });
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) doText(n);
    if (root.querySelectorAll) {
      root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(function (e) {
        ['placeholder', 'title', 'aria-label'].forEach(function (a) { if (e.hasAttribute(a)) doAttr(e, a); });
      });
    }
  }

  /* ---------- bloques con marcado (h1, lede) ---------- */
  var HTML = {
    h1: ['Deck <em>forge</em>', 'Forge de <em>decks</em>'],
    lede: [
      'Two separate workshops: build the deck from any card of the sets you pick, or only from what you have in the box. The app counts, warns about what is missing and sorts the curve. The four formats with a board —<b>Commander</b>, <b>Brawl</b>, <b>Captain</b> and <b>Standard</b>— can be tested against the AI in one click. It also includes the <b>Horde</b>: 99 creatures costing 1 to 3 mana, no decisions, ready to print.',
      'Deux ateliers séparés : montez le deck avec n’importe quelle carte des sets choisis, ou seulement avec ce que vous avez dans la boîte. L’app compte, signale ce qui manque et ordonne la courbe. Les quatre formats avec plateau —<b>Commander</b>, <b>Brawl</b>, <b>Captain</b> et <b>Standard</b>— peuvent être testés contre l’IA en un clic. Il inclut aussi la <b>Horde</b> : 99 créatures de 1 à 3 manas, sans décisions, prêtes à imprimer.'
    ]
  };
  var origHtml = {};

  function applyHtml() {
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (!(key in origHtml)) origHtml[key] = el.innerHTML;
      var pair = HTML[key];
      el.innerHTML = (LANG === 'es' || !pair) ? origHtml[key] : pair[LANGS[LANG] - 1];
    });
  }

  var TITLES = {
    es: 'Forja de mazos · Magic TruTools',
    en: 'Deck forge · Magic TruTools',
    fr: 'Forge de decks · Magic TruTools'
  };

  /* ---------- interruptor de idioma ---------- */
  function buildSwitch() {
    if (document.getElementById('forgeLang')) return;
    var host = document.querySelector('.topbar-left') || document.querySelector('.topbar');
    if (!host) return;
    var box = document.createElement('div');
    box.id = 'forgeLang';
    box.className = 'forge-lang';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Language / Idioma / Langue');
    ['es', 'en', 'fr'].forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.lang = l;
      b.textContent = l.toUpperCase();
      box.appendChild(b);
    });
    host.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lang]');
      if (!b || b.dataset.lang === LANG) return;
      setLang(b.dataset.lang, true);
    });
    syncSwitch();
  }
  function syncSwitch() {
    var box = document.getElementById('forgeLang');
    if (!box) return;
    box.querySelectorAll('[data-lang]').forEach(function (b) {
      var on = b.dataset.lang === LANG;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  var applying = false;
  function apply() {
    applying = true;
    document.documentElement.lang = LANG;
    document.title = TITLES[LANG] || TITLES.es;
    applyHtml();
    walk(document.body);
    applying = false;
    syncSwitch();
  }

  function setLang(l, persist) {
    if (LANGS[l] == null) return;
    LANG = l;
    if (persist) { try { localStorage.setItem(KEY, LANG); } catch (e) { } }
    apply();
    try { window.dispatchEvent(new CustomEvent('forge-lang', { detail: { lang: LANG } })); } catch (e) { }
  }

  function style() {
    var s = document.createElement('style');
    s.id = 'forge-lang-css';
    s.textContent =
      '.forge-lang{display:flex;gap:3px;margin-left:6px;padding-left:8px;border-left:1px solid #ffffff1a}' +
      '.forge-lang button{border:1px solid transparent;background:#ffffff08;color:#9fadb9;cursor:pointer;' +
      'border-radius:999px;padding:7px 9px;font:700 10.5px/1 "Hanken Grotesk",system-ui,sans-serif;letter-spacing:.08em}' +
      '.forge-lang button:hover{color:#fff;background:#ffffff14}' +
      '.forge-lang button.on{color:#1d1408;background:linear-gradient(180deg,#f6e7bb,#d8b45f);border-color:#e8c574}' +
      '.forge-lang button:focus-visible{outline:2px solid #e8c574;outline-offset:2px}';
    document.head.appendChild(s);
  }

  /* ---------- arranque ---------- */
  function boot() {
    style();
    buildSwitch();
    apply();
    setTimeout(apply, 120);
    setTimeout(apply, 700);

    new MutationObserver(function (list) {
      if (applying) return;
      var go = false;
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') { doText(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n.nodeType === 1 || n.nodeType === 3) { walk(n.parentElement && n.parentElement.nodeType === 1 ? n : n); go = true; }
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });

    /* si el portal cambia de idioma en otra pestaña, la Forja lo sigue */
    window.addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      var l = (e.newValue || '').slice(0, 2).toLowerCase();
      if (LANGS[l] != null && l !== LANG) setLang(l, false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.FORGE_I18N = { get lang() { return LANG; }, set: setLang, apply: apply };
})();
