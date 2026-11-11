// Full UT x DR Chara Encounter State Machine:
// MENU -> SUBMENU / TARGET -> STRIKE -> DIALOGUE (box + Chara speech bubble) -> WAVE
// Supports both Pacifist (5-project Talk or surviving ATK-12) and Fighter routes,
// plus interactive Attack Lab (ESC / Tab / top-right button / ?fight=ATK-xx).

import {
  createRng,
  clamp,
  heartPolygon,
  grazePolygon,
} from './geometry.js';
import {
  createArena,
  createSoul,
  setArenaTarget,
  mergeArena,
  stepArena,
  stepSoul,
  stepKarma,
  awardTp,
  spendTp,
} from './soul-arena.js';
import {
  resetHazardIds,
  stepHazards,
  evaluateWaveCollisions,
} from './hazards.js';
import {
  ATTACK_CATALOG,
  getAttackByIdOrIndex,
} from './attacks.js';

export const MENU_ARENA = {cx: 320, cy: 320, width: 575, height: 140, angle: 0};

const BATTLE_TEXT = {
  it: {
    checkTitle: '* CHARA — AT 19 DF 19',
    checkPhase: [
      '* Legge ogni tuo passo dietro il bancone. Parla dei 5 progetti o resisti fino alla fine.',
      '* L\'aria di Waterfall si piega: preparati a gravità blu, box divise e rotazioni.',
      '* Determinazione al limite. Il KR viola drena gli HP ma non uccide mai da solo.',
    ],
    flavors: [
      '* Il tintinnio della pioggia fuori dal negozio segna il tempo.',
      '* Chara fa ruotare il coltello tra le dita con calma.',
      '* Il medaglione dorato riflette il bordo bianco dell\'arena.',
      '* Senti l\'eco delle cascate sotto il pavimento.',
      '* L\'arena vibra: le lame disegnano traiettorie precise.',
      '* Manca poco. Chara osserva ogni tua micro-schivata.',
    ],
    guardBox: '* Alzi la guardia. Danni ridotti a 2/3 in questo turno e +16% TP.',
    breathBox: hp => `* Fai un respiro profondo (+${hp} HP, KR azzerato).`,
    breathLowTp: '* Servono almeno 32% TP (sfiora i colpi con l\'anello Graze!).',
    spareNotReady: '* Il nome non è ancora giallo. Parla dei progetti o resisti fino all\'ultimo attacco.',
    talkDoneBox: '* Avete già parlato di tutti e 5 i progetti! Ora puoi scegliere RISPARMIA.',
    projectTalk: [
      {
        box: '* Parli di Songlass: un player locale in Kotlin/Compose con tre interfacce vive sullo stesso motore.',
        bubble: 'Tre stili senza\nperdere il posto?\nNiente male.',
        face: 24,
      },
      {
        box: '* Parli di Deltamod Community: profili puliti e ripristino sicuro per mod GameMaker.',
        bubble: 'Quindi conosci\nbene anche\nquesti file, eh?',
        face: 18,
      },
      {
        box: '* Ricordi le 158+ PR su Synara: salvataggi concorrenti messi sotto test e schede stabili.',
        bubble: '158 PR senza\nrompere il resto.\nHai pazienza.',
        face: 25,
      },
      {
        box: '* Parli di Speedtest-Cli in Rust: latenza sotto carico, jitter, bufferbloat e storico locale.',
        bubble: 'Misurare sotto\npressione...\nproprio come ora!',
        face: 19,
      },
      {
        box: '* Parli di Chara\'s Toolkit: leggere prima di agire e provare ogni risultato. Chara sorride: SPARE è attivo!',
        bubble: 'Una prova vale\npiù di mille\nparole. Mi basta.',
        face: 28,
      },
    ],
    turnBubbles: [
      'Vediamo quanto\nleggi in fretta.',
      'Blu significa\nfermo. Arancio:\nmuoviti!',
      'Non fissare\nsolo il centro.',
      'Chaos Buster!\nUsa [X] per\nschivare i colpi.',
      'Attento al\npavimento.',
      'Una stanza non\nbastava più.',
      'Reggi l\'angolo\ntra i laser!',
      'Segui il varco\nfino in fondo.',
      'Salta e scegli\nil colore in volo!',
      'Due camere,\ndoppia falce.',
      'Ancora in piedi?\nImpressionante.',
      'Ultimo giro.\nMostrami tutta la\ntua determinazione!',
    ],
    hitBubbles: [
      'Bel riflesso.\nMa non basta.',
      'Tutto qui?\nContinuiamo.',
      'Colpo pulito!\nOra tocca a me.',
      'Ok, quello\nl\'ho sentito...',
    ],
    victorySpare: [
      '* Chara abbassa il coltello e riallaccia il medaglione.',
      '* "Ottima lettura. Ora puoi scegliere Chara anche per camminare a Waterfall!"',
    ],
    victoryFighter: [
      '* Chara si ferma a un passo, sorridendo senza rancore.',
      '* "Riflessi impeccabili. Hai sbloccato Chara giocabile a Waterfall!"',
    ],
    gameOverTitle: 'RESTA DETERMINATO',
    gameOverHint: 'Z · Riprova subito   |   ESC · Attack Lab   |   X · Torna allo shop',
    victoryHint: 'Z · Torna allo shop (Chara sbloccata a Waterfall!)   |   ESC · Attack Lab',
    actCheck: 'Controlla',
    actTalk: name => `Parla (${name})`,
    actTalkReady: 'Parla (Pronta!)',
    actGuard: 'Guardia (+16% TP)',
    actBreath: 'Respiro (32% TP)',
    actFooter: (done, total) => `Progetti raccontati: ${done} / ${total} · X Indietro`,
    mercySpare: 'Risparmia',
    mercyExit: 'Torna allo shop',
    items: [
      {id: 'tea', name: 'Tè caldo', heal: 22, text: '* Bevi il tè caldo dello shop (+22 HP).'},
      {id: 'choco', name: 'Cioccolata', heal: 36, text: '* La cioccolata preferita! Recuperi +36 HP.'},
      {id: 'bun', name: 'Cannella', heal: 28, text: '* Mangi il dolce alla cannella (+28 HP).'},
    ],
    itemsEmpty: '* Non ti resta altro nello zaino.',
    labTitle: 'ATTACK LAB · SELETTORE E PRATICA',
    labSub: 'Clicca un attacco (01–12) per provarlo subito, o riprendi lo scontro',
    labFullFight: 'Ricomincia Scontro Completo',
    labGodOn: 'Pratica HP Infiniti: ON',
    labGodOff: 'Pratica HP Infiniti: OFF',
    labResume: 'Chiudi Lab',
    labLeave: 'Torna allo Shop',
    labCleared: id => `* Attacco ${id} completato! Premi ESC · Lab per sceglierne un altro o continua.`,
  },
  en: {
    checkTitle: '* CHARA — AT 19 DF 19',
    checkPhase: [
      '* Reads every step you take. Talk through all 5 projects or endure to the climax.',
      '* Waterfall\'s air shifts: brace for 4-way Blue gravity, split boxes, and OBB tilt.',
      '* Determination at the edge. Purple KR drains HP over time, stopping at 1 HP.',
    ],
    flavors: [
      '* Rain patters steadily outside the shop window.',
      '* Chara twirls the red blade calmly between her fingers.',
      '* The golden locket catches the arena\'s white border.',
      '* Waterfall echoes beneath the floorboards.',
      '* Crimson threads hum in the air around the box.',
      '* Nearly there. Chara watches every micro-dodge.',
    ],
    guardBox: '* You raise your guard. Incoming damage cut to 2/3 this turn and +16% TP.',
    breathBox: hp => `* You take a steady breath (+${hp} HP, KR cleared).`,
    breathLowTp: '* Needs 32% TP (skim bullets with the Graze ring to build TP!).',
    spareNotReady: '* Name isn\'t yellow yet. Talk about all 5 projects or survive the final attack.',
    talkDoneBox: '* You\'ve discussed all 5 projects! Choose MERCY -> Spare whenever ready.',
    projectTalk: [
      {
        box: '* You bring up Songlass: a Kotlin/Compose local player running three distinct UIs on one core.',
        bubble: 'Three UIs without\nlosing your place?\nClean work.',
        face: 24,
      },
      {
        box: '* You discuss Deltamod Community: profile isolation and safe recovery for GameMaker mods.',
        bubble: 'So you know your\nway around these\narchives too, huh?',
        face: 18,
      },
      {
        box: '* You mention 158+ merged PRs on Synara: concurrent-save tests and reliable browser tabs.',
        bubble: '158 PRs without\nbreaking the tree.\nYou\'ve got patience.',
        face: 25,
      },
      {
        box: '* You talk about Speedtest-Cli in Rust: loaded latency, jitter, bufferbloat, and offline history.',
        bubble: 'Measuring under\nreal load...\njust like right now!',
        face: 19,
      },
      {
        box: '* You talk about Chara\'s Toolkit: inspect first, prove completion. Chara smiles — SPARE is ready!',
        bubble: 'Fresh proof beats\ntalk every time.\nI\'m convinced.',
        face: 28,
      },
    ],
    turnBubbles: [
      'Let\'s see how\nfast you read.',
      'Cyan means hold\nstill. Orange:\nkeep moving!',
      'Don\'t just camp\nthe centre.',
      'Chaos Buster!\nHold [X] between\nthe bolts.',
      'Watch your\nfooting.',
      'One room wasn\'t\nenough anymore.',
      'Hold your angle\nthrough the beams!',
      'Follow the gap\nall the way.',
      'Jump and read\nthe blade colour!',
      'Twin chambers,\ncrescent return.',
      'Still standing?\nImpressive.',
      'Final round.\nShow me all your\ndetermination!',
    ],
    hitBubbles: [
      'Sharp timing.\nKeep going.',
      'Is that all?\nMy turn.',
      'Clean strike!\nBrace yourself.',
      'Okay, I felt\nthat one...',
    ],
    victorySpare: [
      '* Chara lowers her blade and steadies the golden locket.',
      '* "Great reading. You\'ve unlocked walking as Chara in Waterfall!"',
    ],
    victoryFighter: [
      '* Chara halts with a grin and lowers her stance.',
      '* "Flawless reflexes. You\'ve unlocked walking as Chara in Waterfall!"',
    ],
    gameOverTitle: 'STAY DETERMINED',
    gameOverHint: 'Z · Retry now   |   ESC · Attack Lab   |   X · Return to shop',
    victoryHint: 'Z · Return to shop (Chara unlocked in Waterfall!)   |   ESC · Attack Lab',
    actCheck: 'Check',
    actTalk: name => `Talk (${name})`,
    actTalkReady: 'Talk (Ready!)',
    actGuard: 'Guard (+16% TP)',
    actBreath: 'Breath (32% TP)',
    actFooter: (done, total) => `Projects shared: ${done} / ${total} · X Back`,
    mercySpare: 'Spare',
    mercyExit: 'Return to shop',
    items: [
      {id: 'tea', name: 'Sea Tea', heal: 22, text: '* You sip warm shop tea (+22 HP).'},
      {id: 'choco', name: 'Choco Bar', heal: 36, text: '* Chara\'s favourite chocolate! Restored +36 HP.'},
      {id: 'bun', name: 'Cinna Bun', heal: 28, text: '* You eat the Cinnamon Bun (+28 HP).'},
    ],
    itemsEmpty: '* Your bag has no healing items left.',
    labTitle: 'ATTACK LAB · PATTERN SELECT & PRACTICE',
    labSub: 'Pick any attack (01–12) to jump straight in, or resume the encounter',
    labFullFight: 'Restart Full Fight',
    labGodOn: 'Infinite HP Practice: ON',
    labGodOff: 'Infinite HP Practice: OFF',
    labResume: 'Close Lab',
    labLeave: 'Back to Shop',
    labCleared: id => `* Cleared ${id}! Press ESC · Lab to test another pattern or continue.`,
  },
};

export function battleStrings(lang = 'en') {
  return BATTLE_TEXT[lang === 'it' ? 'it' : 'en'];
}

export function createEncounter({
  projects = [],
  lang = 'en',
  seed = 0x20261111,
  initialAttack = null,
  openLab = false,
  onVictoryUnlock = () => {},
  onExit = () => {},
  onSfx = () => {},
} = {}) {
  resetHazardIds();
  const rng = createRng(seed);
  const arena = createArena(MENU_ARENA);
  const soul = createSoul({cx: 320, cy: 320, maxHp: 60, hp: 60, tp: 0});

  const enc = {
    rng,
    seed,
    lang: lang === 'it' ? 'it' : 'en',
    projects: projects.length
      ? projects
      : [
          {name: 'Songlass'},
          {name: 'Deltamod'},
          {name: 'Synara'},
          {name: 'Speedtest-Cli'},
          {name: "Chara's Toolkit"},
        ],
    arena,
    soul,
    hazards: [],
    state: 'MENU', // 'MENU' | 'SUBMENU' | 'TARGET' | 'STRIKE' | 'DIALOGUE' | 'WAVE' | 'VICTORY' | 'GAMEOVER'
    menuIndex: 0, // 0 FIGHT, 1 ACT, 2 ITEM, 3 MERCY
    subIndex: 0,
    turnIndex: 0,
    talkProgress: 0,
    canSpare: false,
    victoryRoute: null, // 'pacifist' | 'fighter'
    bossMaxHp: 600,
    bossHp: 600,
    wounds: 0,
    items: [0, 1, 2], // indices into strings.items
    flavorText: '',
    dialogueBoxText: '',
    dialogueTyped: 0,
    bubbleText: '',
    bubbleTyped: 0,
    pendingWaveIndex: 0,
    practiceSingle: false,
    godMode: false,
    labOpen: Boolean(openLab),
    labCursor: 0,
    targetCursorX: 44,
    targetDir: 1,
    targetBoosted: false,
    strikeTick: 0,
    lastDamage: 0,
    wave: null,
    charaPose: {
      head: 0,
      torso: 0,
      legs: 0,
      bladeTint: 'red',
      trail: -1,
      trailTicks: 0,
      offsetX: 0,
      targetOffsetX: 0,
      afterimage: false,
      afterimages: [],
    },
    shards: [],
    tick: 0,
    hooks: {onVictoryUnlock, onExit, onSfx},
  };

  refreshMenuFlavor(enc);

  if (initialAttack !== null && initialAttack !== undefined) {
    const atk = getAttackByIdOrIndex(initialAttack);
    if (atk) {
      enc.labCursor = atk.index;
      startWave(enc, atk.index, {practice: true});
    }
  }

  return enc;
}

export function setEncounterLanguage(enc, lang) {
  enc.lang = lang === 'it' ? 'it' : 'en';
  if (enc.state === 'MENU') refreshMenuFlavor(enc);
}

function currentPhase(enc) {
  if (enc.turnIndex >= 8 || enc.bossHp <= 220) return 3;
  if (enc.turnIndex >= 4 || enc.bossHp <= 420) return 2;
  return 1;
}

function idlePoseForState(enc) {
  if (enc.canSpare) {
    return {head: 28, torso: 6, legs: 0, bladeTint: 'red'};
  }
  if (enc.wounds >= 3) {
    return {head: 14, torso: 10, legs: 1, bladeTint: 'red'};
  }
  if (enc.wounds >= 1) {
    return {head: 2, torso: 9, legs: 1, bladeTint: 'red'};
  }
  const ph = currentPhase(enc);
  if (ph === 3) return {head: 7, torso: 13, legs: 1, bladeTint: 'red'};
  if (ph === 2) return {head: 6, torso: 12, legs: 1, bladeTint: 'red'};
  return {head: 0, torso: enc.turnIndex === 0 ? 0 : 1, legs: 0, bladeTint: 'red'};
}

function applyPose(enc, spec = {}) {
  const p = enc.charaPose;
  if (spec.head !== undefined) p.head = spec.head;
  if (spec.torso !== undefined) p.torso = spec.torso;
  if (spec.legs !== undefined) p.legs = spec.legs;
  if (spec.bladeTint !== undefined) p.bladeTint = spec.bladeTint;
  if (spec.trail !== undefined) {
    p.trail = spec.trail;
    p.trailTicks = spec.trailTicks ?? 12;
  }
  if (spec.offsetX !== undefined) p.targetOffsetX = spec.offsetX;
  if (spec.afterimage !== undefined) p.afterimage = spec.afterimage;
}

function refreshMenuFlavor(enc) {
  const s = battleStrings(enc.lang);
  if (enc.canSpare) {
    enc.flavorText = s.talkDoneBox;
  } else {
    enc.flavorText = s.flavors[enc.turnIndex % s.flavors.length];
  }
  enc.dialogueTyped = 0;
  mergeArena(enc.arena, enc.soul, MENU_ARENA);
  enc.arena.platforms = [];
  enc.hazards = [];
  enc.soul.mode = 'red';
  enc.soul.guardActive = false;
  applyPose(enc, {...idlePoseForState(enc), offsetX: 0, afterimage: false});
}

export function startWave(enc, attackIndex, {practice = false} = {}) {
  const atk = ATTACK_CATALOG[((attackIndex % ATTACK_CATALOG.length) + ATTACK_CATALOG.length) % ATTACK_CATALOG.length];
  enc.state = 'WAVE';
  enc.practiceSingle = practice;
  enc.hazards = [];
  enc.arena.platforms = [];
  enc.arena.splitCue = null;
  mergeArena(enc.arena, enc.soul, {
    cx: atk.arena.cx,
    cy: atk.arena.cy,
    width: atk.arena.width,
    height: atk.arena.height,
    angle: atk.arena.angle ?? 0,
    lerpSpeed: 0.32,
  });
  // Snap box immediately on wave start so soul starts cleanly centred inside it
  const mainBox = enc.arena.boxes[0];
  mainBox.cx = mainBox.targetCx;
  mainBox.cy = mainBox.targetCy;
  mainBox.hw = mainBox.targetHw;
  mainBox.hh = mainBox.targetHh;
  mainBox.angle = mainBox.targetAngle;
  mainBox.spinSpeed = 0;

  enc.soul.cx = mainBox.cx;
  enc.soul.cy = mainBox.cy;
  enc.soul.prevCx = enc.soul.cx;
  enc.soul.prevCy = enc.soul.cy;
  enc.soul.mode = atk.soulMode ?? 'red';
  enc.soul.gravityDir = atk.gravityDir ?? 'down';
  enc.soul.velG = 0;
  enc.soul.grounded = false;
  enc.soul.slamming = false;
  enc.soul.grazedIds.clear();

  const waveCtx = {
    rng: enc.rng,
    arena: enc.arena,
    soul: enc.soul,
    hazards: enc.hazards,
    state: {},
    setPose: spec => applyPose(enc, spec),
    onSfx: name => enc.hooks.onSfx(name),
  };

  enc.wave = {
    attack: atk,
    tick: 0,
    ticksRemaining: atk.duration,
    minFloor: atk.minDurationFloor ?? Math.min(45, Math.floor(atk.duration * 0.25)),
    ctx: waveCtx,
  };
  atk.setup?.(waveCtx);
}

function finishWave(enc) {
  const finishedAtk = enc.wave?.attack;
  enc.wave = null;
  enc.hazards = [];
  enc.arena.platforms = [];
  enc.arena.splitCue = null;

  if (finishedAtk?.unlocksSpare && !enc.practiceSingle) {
    enc.canSpare = true;
  }

  if (enc.practiceSingle && finishedAtk) {
    enc.state = 'MENU';
    refreshMenuFlavor(enc);
    enc.flavorText = battleStrings(enc.lang).labCleared(finishedAtk.id);
    return;
  }

  enc.turnIndex = Math.min(ATTACK_CATALOG.length - 1, enc.turnIndex + 1);
  enc.state = 'MENU';
  refreshMenuFlavor(enc);
}

function beginDialogueBeforeWave(enc, boxText, bubbleText, faceOverride = null) {
  enc.state = 'DIALOGUE';
  enc.dialogueBoxText = boxText;
  enc.dialogueTyped = boxText ? 0 : 999;
  enc.bubbleText = bubbleText ?? battleStrings(enc.lang).turnBubbles[enc.turnIndex % ATTACK_CATALOG.length];
  enc.bubbleTyped = 0;
  enc.pendingWaveIndex = enc.turnIndex;
  if (faceOverride !== null) {
    applyPose(enc, {head: faceOverride});
  }
}

function triggerVictory(enc, route) {
  enc.state = 'VICTORY';
  enc.victoryRoute = route;
  enc.hazards = [];
  enc.arena.platforms = [];
  mergeArena(enc.arena, enc.soul, MENU_ARENA);
  const lines = route === 'pacifist'
    ? battleStrings(enc.lang).victorySpare
    : battleStrings(enc.lang).victoryFighter;
  enc.dialogueBoxText = lines.join('\n');
  enc.dialogueTyped = 0;
  applyPose(enc, {head: 28, torso: 6, legs: 0, offsetX: 0, afterimage: false});
  enc.hooks.onVictoryUnlock(route);
  enc.hooks.onSfx('heal');
}

function triggerGameOver(enc) {
  enc.state = 'GAMEOVER';
  enc.hazards = [];
  enc.shards = [];
  enc.strikeTick = 0;
  enc.hooks.onSfx('shatter');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    enc.shards.push({
      x: enc.soul.cx,
      y: enc.soul.cy,
      vx: Math.cos(a) * (2.2 + (i % 3) * 0.9),
      vy: Math.sin(a) * 2.4 - 3.6,
      frame: i % 4,
    });
  }
}

export function restartFullEncounter(enc) {
  enc.bossHp = enc.bossMaxHp;
  enc.wounds = 0;
  enc.turnIndex = 0;
  enc.talkProgress = 0;
  enc.canSpare = false;
  enc.victoryRoute = null;
  enc.items = [0, 1, 2];
  enc.practiceSingle = false;
  enc.labOpen = false;
  enc.soul.hp = enc.soul.maxHp;
  enc.soul.kr = 0;
  enc.soul.tp = 0;
  enc.soul.invTicks = 0;
  enc.state = 'MENU';
  refreshMenuFlavor(enc);
}

export function handleEncounterAction(enc, action, payload = null) {
  const s = battleStrings(enc.lang);

  if (action === 'toggle-lab') {
    enc.labOpen = !enc.labOpen;
    enc.hooks.onSfx('select');
    return;
  }

  if (enc.labOpen) {
    if (action === 'cancel') {
      enc.labOpen = false;
      enc.hooks.onSfx('move');
      return;
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      const total = ATTACK_CATALOG.length + 4;
      const delta = action === 'down' ? 2 : action === 'up' ? -2 : action === 'right' ? 1 : -1;
      enc.labCursor = (enc.labCursor + delta + total) % total;
      enc.hooks.onSfx('move');
      return;
    }
    if (action === 'select-lab-item' && typeof payload === 'number') {
      enc.labCursor = payload;
      action = 'confirm';
    }
    if (action === 'confirm') {
      enc.hooks.onSfx('select');
      if (enc.labCursor < ATTACK_CATALOG.length) {
        const atkIdx = enc.labCursor;
        enc.labOpen = false;
        if (enc.soul.hp <= 0) enc.soul.hp = enc.soul.maxHp;
        enc.soul.kr = 0;
        startWave(enc, atkIdx, {practice: true});
      } else if (enc.labCursor === ATTACK_CATALOG.length) {
        restartFullEncounter(enc);
      } else if (enc.labCursor === ATTACK_CATALOG.length + 1) {
        enc.godMode = !enc.godMode;
      } else if (enc.labCursor === ATTACK_CATALOG.length + 2) {
        enc.labOpen = false;
      } else {
        enc.labOpen = false;
        enc.hooks.onExit();
      }
    }
    return;
  }

  if (enc.state === 'VICTORY') {
    if (action === 'confirm' || action === 'cancel') {
      enc.hooks.onExit();
    }
    return;
  }

  if (enc.state === 'GAMEOVER') {
    if (action === 'confirm') {
      restartFullEncounter(enc);
      enc.hooks.onSfx('select');
    } else if (action === 'cancel') {
      enc.hooks.onExit();
    }
    return;
  }

  if (enc.state === 'MENU') {
    if (action === 'left' || action === 'right') {
      enc.menuIndex = (enc.menuIndex + (action === 'right' ? 1 : 3)) % 4;
      enc.hooks.onSfx('move');
    } else if (action === 'select-menu' && typeof payload === 'number') {
      enc.menuIndex = payload;
      openSelectedMainButton(enc);
    } else if (action === 'confirm') {
      openSelectedMainButton(enc);
    }
    return;
  }

  if (enc.state === 'SUBMENU') {
    if (action === 'cancel') {
      enc.state = 'MENU';
      enc.hooks.onSfx('move');
      return;
    }
    const maxSlots = submenuOptionCount(enc);
    if (maxSlots === 0) {
      if (action === 'confirm') {
        enc.state = 'MENU';
        enc.hooks.onSfx('move');
      }
      return;
    }
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      if (enc.menuIndex === 1) {
        // 2x2 grid for ACT
        if (action === 'left' || action === 'right') enc.subIndex ^= 1;
        else enc.subIndex = (enc.subIndex + 2) % 4;
      } else {
        const d = action === 'down' || action === 'right' ? 1 : -1;
        enc.subIndex = (enc.subIndex + d + maxSlots) % maxSlots;
      }
      enc.hooks.onSfx('move');
      return;
    }
    if (action === 'select-sub' && typeof payload === 'number') {
      enc.subIndex = payload;
      confirmSubmenu(enc);
      return;
    }
    if (action === 'confirm') {
      confirmSubmenu(enc);
    }
    return;
  }

  if (enc.state === 'TARGET') {
    if (action === 'confirm') {
      const dist = Math.abs(enc.targetCursorX - 320);
      const acc = clamp(1 - dist / 280, 0.15, 1);
      let dmg = Math.round(68 + 56 * (acc ** 1.35));
      enc.targetBoosted = false;
      if (enc.soul.tp >= 50 && spendTp(enc.soul, 25)) {
        dmg = Math.round(dmg * 1.45);
        enc.targetBoosted = true;
      } else {
        awardTp(enc.soul, Math.round(8 * acc));
      }
      enc.lastDamage = dmg;
      enc.bossHp = Math.max(0, enc.bossHp - dmg);
      enc.wounds = enc.bossHp <= 150 ? 3 : enc.bossHp <= 320 ? 2 : enc.bossHp <= 480 ? 1 : 0;
      enc.state = 'STRIKE';
      enc.strikeTick = 0;
      applyPose(enc, {
        head: enc.bossHp <= 0 ? 15 : 2,
        torso: enc.bossHp <= 0 ? 11 : 8 + Math.min(3, enc.wounds),
        legs: 1,
        offsetX: 14,
      });
      enc.arena.shake = Math.max(enc.arena.shake, 5);
      enc.hooks.onSfx('player-attack');
    }
    return;
  }

  if (enc.state === 'DIALOGUE') {
    const boxTotal = enc.dialogueBoxText.length;
    const bubTotal = enc.bubbleText.length;
    if (action === 'cancel') {
      enc.dialogueTyped = boxTotal;
      enc.bubbleTyped = bubTotal;
      return;
    }
    if (action === 'confirm') {
      if (enc.dialogueTyped < boxTotal) {
        enc.dialogueTyped = boxTotal;
      } else if (enc.bubbleTyped < bubTotal) {
        enc.bubbleTyped = bubTotal;
      } else {
        startWave(enc, enc.pendingWaveIndex, {practice: false});
      }
    }
    return;
  }
}

function openSelectedMainButton(enc) {
  enc.hooks.onSfx('select');
  if (enc.menuIndex === 0) {
    // FIGHT -> timing bar!
    enc.state = 'TARGET';
    enc.targetCursorX = 46;
    enc.targetDir = 1;
    return;
  }
  if (enc.menuIndex === 2 && enc.items.length === 0) {
    enc.flavorText = battleStrings(enc.lang).itemsEmpty;
    enc.dialogueTyped = 0;
    return;
  }
  enc.state = 'SUBMENU';
  enc.subIndex = 0;
}

function submenuOptionCount(enc) {
  if (enc.menuIndex === 1) return 4;
  if (enc.menuIndex === 2) return enc.items.length;
  if (enc.menuIndex === 3) return 2;
  return 0;
}

function confirmSubmenu(enc) {
  const s = battleStrings(enc.lang);
  if (enc.menuIndex === 1) {
    // ACT: 0 Check, 1 Talk(Project), 2 Guard(+16% TP), 3 Breath(32% TP)
    if (enc.subIndex === 0) {
      enc.hooks.onSfx('select');
      const ph = currentPhase(enc);
      beginDialogueBeforeWave(enc, `${s.checkTitle}\n${s.checkPhase[ph - 1]}`, null);
      return;
    }
    if (enc.subIndex === 1) {
      enc.hooks.onSfx('select');
      if (enc.talkProgress < s.projectTalk.length) {
        const entry = s.projectTalk[enc.talkProgress];
        enc.talkProgress++;
        if (enc.talkProgress >= s.projectTalk.length) {
          enc.canSpare = true;
        }
        beginDialogueBeforeWave(enc, entry.box, entry.bubble, entry.face);
      } else {
        enc.canSpare = true;
        beginDialogueBeforeWave(enc, s.talkDoneBox, s.projectTalk.at(-1).bubble, 28);
      }
      return;
    }
    if (enc.subIndex === 2) {
      enc.hooks.onSfx('select');
      awardTp(enc.soul, 16);
      enc.soul.guardActive = true;
      beginDialogueBeforeWave(enc, s.guardBox, null);
      return;
    }
    if (enc.subIndex === 3) {
      if (!spendTp(enc.soul, 32)) {
        enc.hooks.onSfx('hurt');
        enc.state = 'MENU';
        enc.flavorText = s.breathLowTp;
        enc.dialogueTyped = 0;
        return;
      }
      const before = enc.soul.hp;
      enc.soul.hp = Math.min(enc.soul.maxHp, enc.soul.hp + 28);
      enc.soul.kr = 0;
      enc.hooks.onSfx('heal');
      beginDialogueBeforeWave(enc, s.breathBox(enc.soul.hp - before), null);
      return;
    }
  }

  if (enc.menuIndex === 2) {
    const itemDefIdx = enc.items[enc.subIndex];
    if (itemDefIdx === undefined) return;
    const item = s.items[itemDefIdx];
    enc.items.splice(enc.subIndex, 1);
    enc.soul.hp = Math.min(enc.soul.maxHp, enc.soul.hp + item.heal);
    enc.soul.kr = Math.max(0, enc.soul.kr - 6);
    enc.hooks.onSfx('heal');
    beginDialogueBeforeWave(enc, item.text, null);
    return;
  }

  if (enc.menuIndex === 3) {
    if (enc.subIndex === 0) {
      if (enc.canSpare) {
        triggerVictory(enc, 'pacifist');
      } else {
        enc.hooks.onSfx('move');
        enc.state = 'MENU';
        enc.flavorText = s.spareNotReady;
        enc.dialogueTyped = 0;
      }
    } else {
      enc.hooks.onSfx('select');
      enc.hooks.onExit();
    }
  }
}

export function stepEncounter(enc, input = {}) {
  enc.tick++;

  // Update Chara rig sway, offset easing & afterimages
  const pose = enc.charaPose;
  pose.offsetX += (pose.targetOffsetX - pose.offsetX) * 0.24;
  if (Math.abs(pose.targetOffsetX - pose.offsetX) < 0.2) pose.offsetX = pose.targetOffsetX;
  if (Math.abs(pose.targetOffsetX) > 2 && enc.tick % 14 === 0 && enc.state === 'WAVE') {
    pose.targetOffsetX *= 0.6;
  }
  if (pose.trailTicks > 0) {
    pose.trailTicks--;
    if (pose.trailTicks <= 0) pose.trail = -1;
  }
  if (pose.afterimage && enc.tick % 3 === 0) {
    pose.afterimages.push({
      x: 320 + pose.offsetX,
      head: pose.head,
      torso: pose.torso,
      legs: pose.legs,
      tint: pose.bladeTint,
      alpha: 0.55,
    });
  }
  pose.afterimages = pose.afterimages.filter(a => {
    a.alpha -= 0.08;
    return a.alpha > 0.05;
  });

  if (enc.labOpen) return;

  if (enc.state === 'MENU' || enc.state === 'VICTORY') {
    stepArena(enc.arena);
    const targetLen = enc.state === 'VICTORY' ? enc.dialogueBoxText.length : enc.flavorText.length;
    if (enc.dialogueTyped < targetLen) {
      enc.dialogueTyped = Math.min(targetLen, enc.dialogueTyped + 2);
    }
    return;
  }

  if (enc.state === 'SUBMENU') {
    stepArena(enc.arena);
    return;
  }

  if (enc.state === 'TARGET') {
    stepArena(enc.arena);
    enc.targetCursorX += 11.5 * enc.targetDir;
    if (enc.targetCursorX >= 596) {
      // Missed by letting the bar run off the right edge!
      enc.lastDamage = 0;
      enc.state = 'STRIKE';
      enc.strikeTick = 0;
      applyPose(enc, {offsetX: -28, afterimage: true});
      enc.hooks.onSfx('knife');
    }
    return;
  }

  if (enc.state === 'STRIKE') {
    stepArena(enc.arena);
    enc.strikeTick++;
    if (enc.strikeTick === 12 && enc.lastDamage > 0) {
      enc.hooks.onSfx('boss-damage');
    }
    if (enc.strikeTick === 22) {
      pose.targetOffsetX = 0;
      pose.afterimage = false;
    }
    if (enc.strikeTick >= 38) {
      if (enc.bossHp <= 0) {
        triggerVictory(enc, 'fighter');
      } else {
        const s = battleStrings(enc.lang);
        const bubble = s.hitBubbles[Math.min(s.hitBubbles.length - 1, enc.wounds)];
        beginDialogueBeforeWave(enc, '', bubble);
      }
    }
    return;
  }

  if (enc.state === 'DIALOGUE') {
    stepArena(enc.arena);
    if (enc.dialogueTyped < enc.dialogueBoxText.length) {
      enc.dialogueTyped = Math.min(enc.dialogueBoxText.length, enc.dialogueTyped + 2);
      if (enc.tick % 2 === 0) enc.hooks.onSfx('text');
    } else if (enc.bubbleTyped < enc.bubbleText.length) {
      enc.bubbleTyped = Math.min(enc.bubbleText.length, enc.bubbleTyped + 1);
      if (enc.tick % 2 === 0) enc.hooks.onSfx('text');
    }
    return;
  }

  if (enc.state === 'GAMEOVER') {
    enc.strikeTick++;
    if (enc.strikeTick === 24) enc.hooks.onSfx('shatter-burst');
    for (const sh of enc.shards) {
      sh.x += sh.vx;
      sh.y += sh.vy;
      sh.vy += 0.24;
    }
    return;
  }

  if (enc.state === 'WAVE' && enc.wave) {
    const w = enc.wave;
    const atk = w.attack;
    stepArena(enc.arena);
    atk.step?.(w.tick, w.ctx);

    stepSoul(enc.soul, enc.arena, input, {
      onSlamImpact: () => enc.hooks.onSfx('slam'),
    });

    const spawned = [];
    stepHazards(
      enc.hazards,
      enc.soul,
      enc.arena,
      spawned,
      {onSfx: name => enc.hooks.onSfx(name)},
      enc.rng,
    );
    if (spawned.length) enc.hazards.push(...spawned);
    for (let i = enc.hazards.length - 1; i >= 0; i--) {
      if (enc.hazards[i].done) enc.hazards.splice(i, 1);
    }

    const heartAngle = enc.soul.mode === 'blue'
      ? ({down: 0, up: 180, left: 90, right: -90}[enc.soul.gravityDir] ?? 0)
      : 0;
    const hPoly = heartPolygon(enc.soul.cx, enc.soul.cy, heartAngle);
    const gPoly = grazePolygon(enc.soul.cx, enc.soul.cy, 25);

    const {timeShaved} = evaluateWaveCollisions({
      hazards: enc.hazards,
      soul: enc.soul,
      arena: enc.arena,
      heartPoly: hPoly,
      grazePoly: gPoly,
      krEnabled: Boolean(atk.kr),
      onHit: () => {
        if (enc.godMode && enc.soul.hp <= 0) enc.soul.hp = 1;
        enc.hooks.onSfx('hurt');
      },
      onGraze: (_h, first) => {
        if (first) enc.hooks.onSfx('graze');
      },
    });

    if (atk.kr) {
      stepKarma(enc.soul);
    }
    if (enc.godMode && enc.soul.hp <= 0) {
      enc.soul.hp = enc.soul.maxHp;
    }

    if (enc.soul.hp <= 0) {
      triggerGameOver(enc);
      return;
    }

    w.tick++;
    w.ticksRemaining -= 1 + timeShaved;
    const remainingFromFloor = w.minFloor - w.tick;
    if (w.ticksRemaining <= 0 && remainingFromFloor <= 0) {
      finishWave(enc);
    }
  }
}
