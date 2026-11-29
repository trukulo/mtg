/* Forge compatibility core for Magic TCG.
 * Independent JavaScript implementation. It does not copy Card-Forge Java
 * implementation or its engine-specific card scripts.
 */
(function (root) {
  'use strict';

  const NUM_WORDS = {a:1, an:1, one:1, two:2, three:3, four:4, five:5,
    six:6, seven:7, eight:8, nine:9, ten:10};

  function numberFrom(value) {
    if (/^\d+$/.test(String(value))) return Number(value);
    return NUM_WORDS[String(value || '').toLowerCase()] || 0;
  }

  /* Foto barata del estado que los efectos pueden mover. Sirve para no repetir
     un efecto que el motor del tablero ya aplicó (F1.1 del plan): si algo cambió
     entre la llamada y la vuelta, el compilador no vuelve a aplicarlo. */
  /* El estado vive en la constante `G` de cada tablero (declaración léxica),
     no en `window.G`: hay que resolverla con `typeof` o la foto sale vacía. */
  function currentGame() {
    try { if (root.G) return root.G; } catch (e) {}
    try { if (typeof G !== 'undefined' && G) return G; } catch (e) {}
    return null;
  }

  function gameStateSignature() {
    const G = currentGame();
    if (!G) return '';
    const side = p => p ? [
      p.life | 0,
      (p.hand || []).length,
      (p.bf || []).length,
      (p.gy || []).length,
      (p.deck || []).length,
      (p.exile || p.ex || []).length,
      (p.bf || []).reduce((n, x) => n + (x.a || 0) + (x.b || 0) + (x.dmg || 0) +
        (x.tapped ? 1 : 0) + (x.loyalty || 0), 0)
    ].join(',') : '-';
    return side(G.you) + '|' + side(G.ai);
  }

  function splitSentences(text) {
    return String(text || '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\n+/g, '. ')
      .split(/\.(?:\s+|$)/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  class Zone {
    constructor(name, owner) {
      this.name = name;
      this.owner = owner || null;
      this.cards = [];
    }
    add(card) { if (card && !this.cards.includes(card)) this.cards.push(card); return card; }
    remove(card) {
      const i = this.cards.indexOf(card);
      if (i >= 0) return this.cards.splice(i, 1)[0];
      return null;
    }
  }

  class Stack {
    constructor() { this.items = []; }
    push(item) { this.items.push(item); return item; }
    pop() { return this.items.pop() || null; }
    resolve() {
      const item = this.pop();
      if (item && typeof item.resolve === 'function') item.resolve();
      return item;
    }
    empty() { return this.items.length === 0; }
  }

  class TurnTracker {
    constructor() { this.turn = 0; this.step = 'beginning'; this.active = null; }
    advance() { this.turn++; this.step = 'untap'; }
  }

  class TriggerManager {
    constructor() { this.handlers = []; this.events = []; }
    on(event, handler) { this.handlers.push({event, handler}); return () => this.off(event, handler); }
    off(event, handler) { this.handlers = this.handlers.filter(h => h.event !== event || h.handler !== handler); }
    emit(event, data) {
      this.events.push({event, data, at: Date.now()});
      const copy = this.handlers.filter(h => h.event === event).map(h => h.handler);
      copy.forEach(handler => handler(data || {}));
    }
  }

  class ReplacementManager {
    constructor() { this.rules = []; }
    add(rule) { this.rules.push(rule); return () => { this.rules = this.rules.filter(r => r !== rule); }; }
    apply(event, value, context) {
      let result = value;
      for (const rule of this.rules) {
        if (rule.event === event && rule.matches(context || {})) result = rule.replace(result, context || {});
      }
      return result;
    }
  }

  class TargetResolver {
    constructor(game) { this.game = game; }
    player(value, source) {
      const G = this.game || root.G;
      if (!G) return null;
      if (value === 'you') return G.you === source ? G.you : G.you;
      if (value === 'opponent' || value === 'that opponent') return source && source === G.you ? G.ai : G.you;
      if (value === 'each opponent') return [G.you, G.ai];
      if (value === 'each player') return [G.you, G.ai].filter(Boolean);
      return null;
    }
  }

  class AbilityCompiler {
    compile(card) {
      const oracle = String(card && (card.oracle || card.text || '') || '');
      const clauses = splitSentences(oracle);
      const abilities = [];
      const properties = [];
      if(/\bhexproof\b/i.test(oracle))properties.push('hexproof');
      if(/\bward\b/i.test(oracle))properties.push('ward');
      if(/\bprotection from\b/i.test(oracle))properties.push('protection');
      if(/\bprevent/i.test(oracle))properties.push('prevent');
      if(/\bflash\b/i.test(oracle))properties.push('flash');
      if(/\bequip\b/i.test(oracle))properties.push('equip');
      if(/\bcrew\b/i.test(oracle))properties.push('crew');
      if(/\blandfall\b/i.test(oracle))properties.push('landfall');
      if(/\btransform\b/i.test(oracle)||String(card.layout||'').toLowerCase().includes('transform'))properties.push('transform');
      if(/\bprepare|prepared\b/i.test(oracle))properties.push('prepared');
      if(/\bsaga\b/i.test(oracle)||String(card.type||'').toLowerCase().includes('saga'))properties.push('saga');
      clauses.forEach((text, index) => {
        const lower = text.toLowerCase();
        const nDraw = lower.match(/\bdraw (?:a|one|(?:\d+)|two|three|four|five)\b/);
        const nLife = lower.match(/\byou gain (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const nGainTarget = lower.match(/\b(?:target player|that player) gains (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const nLoseYou = lower.match(/\byou lose (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const nLoseTarget = lower.match(/\b(?:target player|that player) loses (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const nLoseOpp = lower.match(/\b(?:target opponent|that opponent) loses (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const nLoseEachOpp = lower.match(/\beach opponent loses (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const nLoseEach = lower.match(/\beach player loses (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) life\b/);
        const counterSpell = /\bcounter target (?:spell|noncreature spell)\b/i.test(text);
        const gainControl = /\bgain control of target\b|\byou gain control\b/i.test(text);
        const copyEffect = /\bcopy (?:target|that|this)\b|\bcreate a copy of\b/i.test(text);
        const untapEffect = /\buntap (?:target|each|all)\b/i.test(text);
        const dmgFace = lower.match(/\bdeals? (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) damage to (?:target opponent|target player|each opponent|the player or planeswalker)\b/);
        const counter = lower.match(/\bput (?:a|one|(?:\d+)|two|three|four|five|six|seven|eight|nine|ten) \+1\/\+1 counters?\b/);
        const mill = lower.match(/\b(?:mill|puts? .* from (?:the|each) player'?s library) (\d+|a|one|two|three|four|five|six|seven|eight|nine|ten) cards?\b/);
        const returnGy = /\breturn .* from (?:your|a|the) graveyard\b/i.test(text);
        const searchLib = /\bsearch (?:your library|your graveyard, hand, and\/or library)\b/i.test(text);
        const token = /\b(?:create|creates?|put).*(?:token|treasure|clue|food|soldier|zombie|spirit|artifact)\b/i.test(text);
        const sacrifice = /\bsacrifice\b/i.test(text);
        const exile = /\bexile\b/i.test(text);
        const trig = /\b(?:when|whenever|at the beginning|at end of|before)\b/i.test(text);

        const effects = [];
        if (nDraw) effects.push({kind:'draw', amount: numberFrom((nDraw[0].match(/\b(a|one|two|three|four|five|\d+)\b/) || [,'one'])[1])});
        if (nLife) effects.push({kind:'gainLife', amount:numberFrom(nLife[1]), target:'you'});
        if (nGainTarget) effects.push({kind:'gainLife', amount:numberFrom(nGainTarget[1]), target:'target player'});
        if (nLoseYou) effects.push({kind:'loseLife', amount:numberFrom(nLoseYou[1]), target:'you'});
        if (nLoseTarget) effects.push({kind:'loseLife', amount:numberFrom(nLoseTarget[1]), target:'target player'});
        if (nLoseOpp) effects.push({kind:'loseLife', amount:numberFrom(nLoseOpp[1]), target:'opponent'});
        if (nLoseEachOpp) effects.push({kind:'loseLife', amount:numberFrom(nLoseEachOpp[1]), target:'each opponent'});
        if (nLoseEach) effects.push({kind:'loseLife', amount:numberFrom(nLoseEach[1]), target:'each player'});
        if (dmgFace) effects.push({kind:'damageFace', amount:numberFrom(dmgFace[1])});
        if (counterSpell) effects.push({kind:'counterSpell', text});
        if (gainControl) effects.push({kind:'gainControl', text});
        if (copyEffect) effects.push({kind:'copy', text});
        if (untapEffect) effects.push({kind:'untap', text});
        if (counter) effects.push({kind:'counter'});
        if (mill) effects.push({kind:'mill', amount:numberFrom(mill[1])});
        if (returnGy) effects.push({kind:'returnFromGraveyard', text});
        if (searchLib) effects.push({kind:'searchLibrary', text});
        if (token) effects.push({kind:'createToken', text});
        if (exile) effects.push({kind:'exile', text});
        if (sacrifice) effects.push({kind:'sacrifice', text});

        if (trig) abilities.push({kind:'trigger', text, index, effects});
        else if (effects.length) abilities.push({kind:'resolve', text, index, effects});
      });
      abilities.properties=properties;
      return abilities;
    }

    compileAll(cards) {
      const out = [];
      (cards || []).forEach(card => out.push({name:card.name, set:card.set, abilities:this.compile(card)}));
      return out;
    }
  }

  class ForgeCompatEngine {
    constructor() {
      this.version = '1.0.0';
      this.stack = new Stack();
      this.turn = new TurnTracker();
      this.triggers = new TriggerManager();
      this.replacements = new ReplacementManager();
      this.compiler = new AbilityCompiler();
      this.zones = new Map();
      this.installed = false;
    }

    zone(name, owner) {
      const key = `${owner && owner.name || 'shared'}:${name}`;
      if (!this.zones.has(key)) this.zones.set(key, new Zone(name, owner));
      return this.zones.get(key);
    }

    pushStack(item) { return this.stack.push(item); }
    resolveTop() { return this.stack.resolve(); }
    counterTop(reason) {
      const item=this.stack.pop();
      if(item&&typeof root.logLine==='function')root.logLine((reason||'Spell')+' countered: '+(item.sourceName||item.card&&item.card.name||'Spell'),'sys');
      return item;
    }

    planCard(card) { return this.compiler.compile(card); }

    countInText(text) {
      const m = String(text || '').match(/\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
      return m ? numberFrom(m[1]) : 0;
    }

    gainLife(player, amount, source) {
      if (!player || amount <= 0) return 0;
      const old = player.life;
      const replaced = this.replacements.apply('gainLife', amount, {player, source});
      player.life += replaced;
      this.triggers.emit('gainLife', {player, amount:replaced, source});
      return player.life - old;
    }

    loseLife(player, amount, source) {
      if (!player || amount <= 0) return 0;
      const old = player.life;
      const replaced = this.replacements.apply('loseLife', amount, {player, source});
      player.life -= replaced;
      this.triggers.emit('loseLife', {player, amount:replaced, source});
      if (typeof root.checkLife === 'function') root.checkLife();
      return old - player.life;
    }

    damagePlayer(player, amount, source) {
      if (!player || amount <= 0) return 0;
      const replaced = this.replacements.apply('damage', amount, {player, source});
      player.life -= replaced;
      this.triggers.emit('damage', {player, amount:replaced, source});
      if (typeof root.checkLife === 'function') root.checkLife();
      return replaced;
    }

    resolveMissingEffects(sourcePlayer, card, sourceName) {
      if (!sourcePlayer || !card) return {handled:false, effects:[]};
      const G = currentGame();
      const opponent = sourcePlayer === (G && G.you) ? (G && G.ai) : (G && G.you);
      const plan = this.planCard(card);
      let handled = false;
      const effects = [];

      plan.filter(a => a.kind === 'resolve').forEach(ability => {
        ability.effects.forEach(effect => {
          if (effect.kind === 'gainLife') {
            const compound = /damage|destroy|gets \+|dealt|deals/.test(
              (String(ability.text || '') + ' ' + String(card.oracle || '')).toLowerCase()
            );
            if (!compound) return;
            handled = true;
            effects.push(effect);
            if (effect.target === 'target player') this.gainLife(sourcePlayer, effect.amount, sourceName);
            else this.gainLife(sourcePlayer, effect.amount, sourceName);
          } else if (effect.kind === 'loseLife') {
            handled = true;
            effects.push(effect);
            if (effect.target === 'you') this.loseLife(sourcePlayer, effect.amount, sourceName);
            else if (effect.target === 'opponent' && opponent) this.loseLife(opponent, effect.amount, sourceName);
            else if (effect.target === 'target player' && opponent) this.loseLife(opponent, effect.amount, sourceName);
            else if (effect.target === 'each opponent' && G) {
              [G.you, G.ai].filter(p => p && p !== sourcePlayer).forEach(p => this.loseLife(p, effect.amount, sourceName));
            }
            else if (effect.target === 'each player' && G) {
              [G.you, G.ai].filter(Boolean).forEach(p => this.loseLife(p, effect.amount, sourceName));
            }
          } else if (effect.kind === 'damageFace') {
            handled = true;
            effects.push(effect);
            if (opponent) this.damagePlayer(opponent, effect.amount, sourceName);
          } else if (effect.kind === 'counterSpell') {
            handled = true;
            effects.push(effect);
            sourcePlayer.counterReady = sourcePlayer.counterReady || [];
            sourcePlayer.counterReady.push({source:sourceName,at:Date.now()});
            if (typeof root.logLine==='function') root.logLine('Counter ready: '+sourceName, sourcePlayer===root.G.you?'you':'ai');
          } else if (effect.kind === 'gainControl') {
            handled=true;effects.push(effect);
            const foe=opponent;
            if(G&&foe&&Array.isArray(foe.bf)&&foe.bf.length){
              const perm=foe.bf[0];
              foe.bf=foe.bf.filter(x=>x!==perm);sourcePlayer.bf.push(perm);
              if(typeof root.logLine==='function')root.logLine('Gained control: '+(perm.card&&perm.card.name||perm.name),sourcePlayer===root.G.you?'you':'ai');
            }
          } else if (effect.kind === 'copy') {
            handled=true;effects.push(effect);
            if(typeof root.instantiate==='function'&&card.name){
              const copy=root.instantiate(card.name,false,sourcePlayer.deck||{});
              if(copy)sourcePlayer.bf.push(copy);
            }
          } else if (effect.kind === 'untap') {
            handled=true;effects.push(effect);
            (sourcePlayer.bf||[]).forEach(x=>x.tapped=false);
          }
        });
      });
      if (typeof root.renderBoard === 'function') root.renderBoard();
      return {handled, effects};
    }

    install() {
      if (this.installed) return true;
      this.installed = true;

      if (typeof root.applySpell === 'function') {
        const original = root.applySpell;
        const engine = this;
        root.applySpell = function (player, card, sourceName, quiet) {
          if(card&&!card.land&&!quiet)engine.pushStack({card,sourceName,player,at:Date.now()});
          const before = gameStateSignature();
          const did = original.call(this, player, card, sourceName, quiet);
          /* Si el motor base ya movió vida, mano, campo, cementerio, exilio o
             contadores, el efecto está resuelto: no se aplica otra vez. */
          if (gameStateSignature() !== before) return did;
          const compat = engine.resolveMissingEffects(player, card, sourceName);
          return did || compat.handled;
        };
      }

      if (typeof root.draw === 'function') {
        const originalDraw = root.draw;
        const engine = this;
        root.draw = function (player, amount) {
          const result = originalDraw.call(this, player, amount);
          engine.triggers.emit('draw', {player, amount:amount || 1});
          return result;
        };
      }

      if (typeof root.killPermanent === 'function') {
        const originalKill = root.killPermanent;
        const engine = this;
        root.killPermanent = function (player, permanent) {
          const result = originalKill.call(this, player, permanent);
          if (result) engine.triggers.emit('dies', {player, permanent});
          return result;
        };
      }

      if (typeof root.checkLife === 'function') {
        const originalCheckLife = root.checkLife;
        const engine = this;
        root.checkLife = function () {
          const result = originalCheckLife.call(this);
          engine.triggers.emit('stateBasedLifeCheck', {game:root.G || null});
          return result;
        };
      }

      if (typeof root.bestTargets === 'function') {
        const originalBestTargets = root.bestTargets;
        const engine = this;
        root.bestTargets = function (player, role) {
          const list = originalBestTargets.call(this, player, role) || [];
          if (role !== 'foe') return list;
          return list.filter(target => {
            if (!target || !target.card) return true;
            const oracle = String(target.card.oracle || '').toLowerCase();
            if (/\bhexproof\b/.test(oracle)) return false;
            if (/\bprotection from\b/.test(oracle) && root.G && root.G._src) {
              const srcText=String(root.G._src.card&&root.G._src.card.oracle||'').toLowerCase();
              const srcColors=(root.G._src.card&&root.G._src.card.ci||[]).join('').toLowerCase();
              const protects=oracle.match(/protection from ([a-z]+)/g)||[];
              const blocked=protects.some(p=>{
                const c=p.replace('protection from ','').trim();
                return srcText.includes(c)||srcColors.includes({white:'w',blue:'u',black:'b',red:'r',green:'g'}[c]||'');
              });
              if(blocked)return false;
            }
            if (/\bward\b/.test(oracle)) {
              engine.replacements.add({
                event:'ward', matches:c=>c.target===target,
                replace:(value)=>{engine.triggers.emit('ward',{target,player});return value}
              });
            }
            return true;
          });
        };
      }

      if (typeof root.startGame === 'function') {
        root.__forgeCompat = this;
      }
      return true;
    }

    async analyze(cards) {
      const data = cards || [];
      const plan = this.compiler.compileAll(data);
      const categories = {
        triggers:0, resolves:0, life:0, draw:0, counters:0,
        tokens:0, exile:0, graveyard:0, library:0, sacrifice:0,
        properties:{}
      };
      plan.forEach(entry => {
        (entry.abilities.properties||[]).forEach(prop=>{
          categories.properties[prop]=(categories.properties[prop]||0)+1;
        });
        entry.abilities.forEach(a=>{
        if (a.kind === 'trigger') categories.triggers++;
        if (a.kind === 'resolve') categories.resolves++;
        a.effects.forEach(e => {
          if (/Life|Life/.test(e.kind)) categories.life++;
          if (e.kind === 'draw') categories.draw++;
          if (e.kind === 'counter') categories.counters++;
          if (e.kind === 'createToken') categories.tokens++;
          if (e.kind === 'exile') categories.exile++;
          if (e.kind === 'returnFromGraveyard') categories.graveyard++;
          if (e.kind === 'searchLibrary') categories.library++;
          if (e.kind === 'sacrifice') categories.sacrifice++;
        });
        });
      });
      return {cardCount:data.length, planCount:plan.length, categories};
    }
  }

  const engine = new ForgeCompatEngine();
  root.ForgeCompat = engine;
  root.ForgeCompatCompiler = AbilityCompiler;
  root.ForgeCompatEngine = ForgeCompatEngine;
  root.__forgeCompat = engine;
  root.addEventListener && root.addEventListener('DOMContentLoaded', () => engine.install());
  if (root.document && root.document.readyState === 'complete') engine.install();
})(window);
