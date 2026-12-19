import {
  BaseItemId,
  ChampionDef,
  CompletedItemId,
  ItemDef,
  ItemId,
  ShopSlot,
  TraitDef,
  TraitId,
  UnitInstance,
} from './types';

export const ASSET_PATHS = {
  arenaBackdrop: '/src/assets/images/arena_backdrop_1797191227722.jpg',
  titleKeyArt: '/src/assets/images/title_key_art_1797191224707.jpg',
  emblemCrest: '/src/assets/images/emblem_crest_1797191226230.jpg',
  pveGuardian: '/src/assets/images/pve_guardian_1797191226768.jpg',
} as const;

export const TRAITS: Record<TraitId, TraitDef> = {
  fogo: {
    id: 'fogo',
    name: 'Fogo',
    category: 'classe',
    color: '#F97316',
    description:
      'Unidades Fogo causam dano e recebem roubo de vida adicional, além de incinerarem casas da mesa inimiga por 7 segundos (dano progressivo e -60% cura/escudos). Com 5 unidades, desbloqueia o Tornado de Chamas: ativa após 10s de luta (1500 de dano em 5s) e reaparece a cada 5s aumentando +50% de dano a cada nova ativação.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: '+9% de dano, +10% Roubo de Vida e queima 2 casas.' },
      { count: 3, tier: 'silver', summary: '+16% de dano, +20% Roubo de Vida e queima 3 casas.' },
      {
        count: 5,
        tier: 'gold',
        summary:
          '+30% de dano, +40% Roubo de Vida, queima 5 casas e invoca o Tornado de Chamas aos 10s (reaparece a cada 5s com +50% de dano por ativação).',
      },
    ],
  },
  agua: {
    id: 'agua',
    name: 'Água',
    category: 'classe',
    color: '#38BDF8',
    description:
      'Unidades Água regeneram vida e mana passivamente a cada segundo. Em níveis mais altos surgem casas com bônus extras para as unidades que começam a rodada sobre elas (Geral: +15% Vel. Ataque, +20% Curas mais fortes e +20% PdH · Água: +25% Vel. Ataque, +35% Curas mais fortes e +40% PdH). No último nível, um Tsunami atinge a arena a cada 7s causando 1500 de dano e curando 750 de vida (+500 em cada efeito a cada nova ativação).',
    breakpoints: [
      { count: 1, tier: 'bronze', summary: 'Regenera 20 de Vida e Mana/s.' },
      {
        count: 3,
        tier: 'silver',
        summary: 'Regenera 35 de Vida e Mana/s e surge 1 casa com bônus.',
      },
      {
        count: 5,
        tier: 'gold',
        summary: 'Regenera 55 de Vida e Mana/s e surgem 3 casas com bônus.',
      },
      {
        count: 7,
        tier: 'prismatic',
        summary:
          'Regenera 90 de Vida e Mana/s, +70 de PdH, surgem 5 casas com bônus e Tsunami a cada 7s (1500 dano / 750 cura, +500 por ativação).',
      },
    ],
  },
  divino: {
    id: 'divino',
    name: 'Divino',
    category: 'classe',
    color: '#F59E0B',
    description:
      'Unidades Divino recebem Armadura, Resistência Mágica e Velocidade de Ataque adicionais. Enquanto ativa, a cada 4 rolagens da loja (automáticas ou compradas), abre uma loja somente com peças Divino. Quando todas as unidades Divino alcançarem 3 estrelas pela primeira vez, o jogador recebe +50 de ouro e passa a gerar +2 de ouro por segundo até o fim da partida.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: '+25 Armadura/Res. Mágica e +15% Vel. Ataque' },
      { count: 4, tier: 'silver', summary: '+40 Armadura/Res. Mágica e +20% Vel. Ataque' },
      { count: 6, tier: 'gold', summary: '+70 Armadura/Res. Mágica e +50% Vel. Ataque' },
      {
        count: 7,
        tier: 'prismatic',
        summary: 'Aumenta o espaço de invocação em +2.',
        hidden: true,
      },
    ],
  },
  sombrio: {
    id: 'sombrio',
    name: 'Sombrio',
    category: 'classe',
    color: '#A855F7',
    description:
      'Unidades Sombrio executam instantaneamente inimigos com pouca vida e, ao atingirem 50% de vida, se escondem ficando intangíveis (não podem ser acertadas nem receber nenhum tipo de dano) por 6 segundos. Ao atingir os níveis da classe, invoca unidades extras que não consomem espaço na mesa e ficam compráveis na loja (Gangnyr no Nvl 1 e Barelio no Nvl 2).',
    breakpoints: [
      {
        count: 2,
        tier: 'bronze',
        summary:
          'Executa ≤15% HP, fica intangível por 6s ao atingir 50% HP, invoca Gangnyr (espaço extra) e o libera na loja.',
      },
      {
        count: 4,
        tier: 'gold',
        summary:
          'Executa ≤35% HP, fica intangível por 6s ao atingir 50% HP, invoca Barelio (espaço extra) e o libera na loja.',
      },
    ],
  },
  tank: {
    id: 'tank',
    name: 'Tank',
    category: 'subclasse',
    color: '#10B981',
    description: 'Tanks recebem vida máxima adicional.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: '+30% de Vida Máxima.' },
      { count: 4, tier: 'gold', summary: '+50% de Vida Máxima.' },
    ],
  },
  lutador: {
    id: 'lutador',
    name: 'Lutador',
    category: 'subclasse',
    color: '#EF4444',
    description: 'Lutadores recebem vida e dano adicional.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: '+20% de Vida Máxima e +20% de AD/AP.' },
      { count: 3, tier: 'silver', summary: '+30% de Vida Máxima e +25% de AD/AP.' },
      { count: 5, tier: 'gold', summary: '+40% de Vida Máxima e +35% de AD/AP.' },
    ],
  },
  atirador: {
    id: 'atirador',
    name: 'Atirador',
    category: 'subclasse',
    color: '#FACC15',
    description: 'Atiradores recebem + Vel. de Ataque.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: '+25% Vel. Ataque.' },
      { count: 5, tier: 'gold', summary: '+45% Vel. Ataque.' },
    ],
  },
  mago: {
    id: 'mago',
    name: 'Mago',
    category: 'subclasse',
    color: '#818CF8',
    description:
      'Magos recebem Poder de Habilidade (AP) adicional e, em níveis mais altos, reduzem o custo de mana e regeneram mana por segundo.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: '+30 de AP.' },
      { count: 4, tier: 'silver', summary: '+45 de AP e -20% custo de mana.' },
      {
        count: 6,
        tier: 'gold',
        summary: '+70 de AP, -30% custo de mana e regenera 20 de mana/s.',
      },
      {
        count: 8,
        tier: 'prismatic',
        summary: '+100 de AP, -50% custo de mana e regenera 30 de mana/s.',
      },
    ],
  },
  dragao: {
    id: 'dragao',
    name: 'Dragão',
    category: 'subclasse',
    color: '#FB7185',
    description:
      'Dragões recebem Armadura e Resistência Mágica adicionais e, a cada 3 ataques, lançam uma baforada poderosa que causa dano em área.',
    breakpoints: [
      {
        count: 2,
        tier: 'gold',
        summary: '+25% Armadura/Res. Mágica e baforada em área a cada 3 ataques.',
      },
    ],
  },
  arcanjo: {
    id: 'arcanjo',
    name: 'Arcanjos',
    category: 'subclasse',
    color: '#FEF08A',
    description:
      'Arcanjos recebem Velocidade de Ataque adicional e regeneração passiva de vida.',
    breakpoints: [
      {
        count: 2,
        tier: 'gold',
        summary: '+35% Vel. Ataque e regenera 40 HP/s.',
      },
    ],
  },
  fada: {
    id: 'fada',
    name: 'Fadas',
    category: 'subclasse',
    color: '#F472B6',
    description:
      'Fadas recebem grande Resistência Mágica e iniciam cada rodada com um Escudo Mágico de 800 de sobrevida.',
    breakpoints: [
      {
        count: 2,
        tier: 'gold',
        summary: '+50 de Res. Mágica e Escudo Mágico de 800 por rodada.',
      },
    ],
  },
  fera: {
    id: 'fera',
    name: 'Feras',
    category: 'subclasse',
    color: '#34D399',
    description: 'Feras geram ouro a cada inimigo eliminado durante o combate.',
    breakpoints: [
      { count: 2, tier: 'bronze', summary: 'Gera +1 de ouro por eliminação.' },
      { count: 4, tier: 'gold', summary: 'Gera +3 de ouro por eliminação.' },
    ],
  },
};

export const CHAMPIONS: ChampionDef[] = [
  // =========================================================================
  // FOGO (5 peças): 2x T1 (Tank, Mago), 1x T2 (Mago), 1x T3 (Atirador), 1x T5 (Lutador)
  // =========================================================================
  {
    id: 'gael',
    name: 'Gael',
    title: 'Escudo das Brasas',
    role: 'Tank',
    cost: 1,
    traits: ['fogo', 'tank', 'fera'],
    maxHp: 780,
    ad: 50,
    armor: 46,
    mr: 36,
    attackSpeed: 0.62,
    range: 1,
    maxMana: 70,
    startMana: 20,
    abilityName: 'Escudo Ígneo',
    abilityDesc:
      'Ativa um escudo de 20% / 30% / 45% da sua Vida máxima. Enquanto o escudo estiver ativo, cura 20 (35 / 55) de vida/s de Fernando (ou do aliado mais ferido se Fernando não estiver em campo). Quando o escudo acaba, explode em área causando dano mágico de fogo.',
    spellType: 'gael_shield',
    spellPower: [150, 240, 390],
    visual: 'knight',
    primaryColor: '#DC2626',
    accentColor: '#FDBA74',
  },
  {
    id: 'vilma',
    name: 'Vilma',
    title: 'Portadora da Chama',
    role: 'Mago',
    cost: 1,
    traits: ['fogo', 'mago'],
    maxHp: 510,
    ad: 44,
    armor: 20,
    mr: 26,
    attackSpeed: 0.7,
    range: 3,
    maxMana: 65,
    startMana: 25,
    abilityName: 'Esfera Incandescente',
    abilityDesc:
      'Lança uma esfera de fogo que explode causando dano mágico ao alvo e adjacentes e deixa o chão onde a unidade inimiga está queimando por 5s, aplicando dano contínuo de fogo.',
    spellType: 'vilma_fire_orb',
    spellPower: [155, 245, 405],
    visual: 'mage',
    primaryColor: '#EA580C',
    accentColor: '#FEF08A',
  },
  {
    id: 'salazar',
    name: 'Salazar',
    title: 'Piromante do Cráter',
    role: 'Mago',
    cost: 2,
    traits: ['fogo', 'mago', 'fada'],
    maxHp: 600,
    ad: 50,
    armor: 24,
    mr: 30,
    attackSpeed: 0.72,
    range: 3,
    maxMana: 75,
    startMana: 30,
    abilityName: 'Meteoros Gêmeos',
    abilityDesc:
      'Invoca impactos flamejantes em 2 inimigos simultaneamente, incinerando em área e atordoando por 1s.',
    spellType: 'salazar_dual_meteor',
    spellPower: [185, 295, 490],
    visual: 'mage',
    primaryColor: '#B91C1C',
    accentColor: '#FDE047',
  },
  {
    id: 'inariel',
    name: 'Inariel',
    title: 'Artilheira Escarlate',
    role: 'Atirador',
    cost: 3,
    traits: ['fogo', 'atirador', 'arcanjo'],
    maxHp: 670,
    ad: 76,
    armor: 26,
    mr: 24,
    attackSpeed: 0.88,
    range: 4,
    maxMana: 70,
    startMana: 20,
    abilityName: 'Salva Sobrecarregada',
    abilityDesc:
      'Dispara 3 bombas explosivas de longo alcance em área. A cada ativação ganha +25% de Velocidade de Ataque adicional (acumula até 4 vezes).',
    spellType: 'inariel_barrage',
    spellPower: [165, 265, 450],
    visual: 'cannon',
    primaryColor: '#EA580C',
    accentColor: '#FED7AA',
  },
  {
    id: 'helio',
    name: 'Hélio',
    title: 'Portador do Sol',
    role: 'Lutador',
    cost: 5,
    traits: ['fogo', 'lutador'],
    maxHp: 1320,
    ad: 102,
    armor: 56,
    mr: 48,
    attackSpeed: 0.8,
    range: 1,
    maxMana: 75,
    startMana: 35,
    abilityName: 'Esfera Solar Gigante',
    abilityDesc:
      '1ª conjuração: cria e carrega uma Esfera Solar gigante sobre si, ganhando escudo flamejante. 2ª conjuração: lança a esfera no tabuleiro causando dano mágico massivo em todos os inimigos.',
    spellType: 'helio_solar_sphere',
    spellPower: [420, 720, 10000],
    visual: 'hammer',
    primaryColor: '#991B1B',
    accentColor: '#FDE047',
  },

  // =========================================================================
  // ÁGUA (7 peças): 2x T1 (Tank, Lutador), 2x T2 (2 Magos), 1x T3 (Tank), 1x T4 (Atirador), 1x T5 (Mago)
  // =========================================================================
  {
    id: 'charmagon',
    name: 'Charmagon',
    title: 'Guardião do Recife',
    role: 'Tank',
    cost: 1,
    traits: ['agua', 'tank'],
    maxHp: 800,
    ad: 48,
    armor: 46,
    mr: 38,
    attackSpeed: 0.6,
    range: 1,
    maxMana: 90,
    startMana: 15,
    abilityName: 'Égide do Recife',
    abilityDesc:
      'Recebe 300/650/1050 de escudo e concede 150/300/450 de escudo a 1 aliado próximo.',
    spellType: 'charmagon_aegis',
    spellPower: [300, 650, 1050],
    visual: 'knight',
    primaryColor: '#0369A1',
    accentColor: '#7DD3FC',
  },
  {
    id: 'titano',
    name: 'Titano',
    title: 'Lanceiro da Correnteza',
    role: 'Lutador',
    cost: 1,
    traits: ['agua', 'lutador'],
    maxHp: 680,
    ad: 62,
    armor: 34,
    mr: 28,
    attackSpeed: 0.78,
    range: 1,
    maxMana: 80,
    startMana: 15,
    abilityName: 'Estocada das Marés',
    abilityDesc:
      'Desfere um golpe crítico no inimigo que causa 130/260/470 (+40% da vida do inimigo) de dano. Titano cura 80% desse valor e atordoa o alvo por 1,5 segundos.',
    spellType: 'titano_strike',
    spellPower: [130, 260, 470],
    visual: 'spear',
    primaryColor: '#0284C7',
    accentColor: '#BAE6FD',
  },
  {
    id: 'cristalys',
    name: 'Cristalys',
    title: 'Oráculo das Fontes',
    role: 'Mago',
    cost: 2,
    traits: ['agua', 'mago', 'fada'],
    maxHp: 610,
    ad: 46,
    armor: 24,
    mr: 32,
    attackSpeed: 0.7,
    range: 3,
    maxMana: 85,
    startMana: 10,
    abilityName: 'Maré Restauradora',
    abilityDesc:
      'Cura 250/350/600 de vida de 2 aliados feridos em campo (pode incluir a si mesma) e causa 200/340/650 de dano mágico em 2 inimigos próximos aos aliados curados.',
    spellType: 'solar_heal',
    spellPower: [250, 350, 600],
    visual: 'cleric',
    primaryColor: '#0891B2',
    accentColor: '#A5F3FC',
  },
  {
    id: 'farren',
    name: 'Farren',
    title: 'Canalizador Oceânico',
    role: 'Mago',
    cost: 2,
    traits: ['agua', 'mago', 'fera'],
    maxHp: 580,
    ad: 48,
    armor: 22,
    mr: 30,
    attackSpeed: 0.72,
    range: 3,
    maxMana: 90,
    startMana: 5,
    abilityName: 'Laser Oceânico',
    abilityDesc:
      'Emite um laser mágico de energia oceânica por 6s causando 310/520/730 de dano contínuo (1/2/3 inimigos simultâneos conforme o nível de estrela). A cada segundo canalizando o dano aumenta em +50% até o fim da duração. 80% do dano causado cura Farren.',
    spellType: 'farren_ocean_laser',
    spellPower: [310, 520, 730],
    visual: 'mage',
    primaryColor: '#0EA5E9',
    accentColor: '#E0F2FE',
  },
  {
    id: 'guadan',
    name: 'Guadan',
    title: 'Colosso das Profundezas',
    role: 'Tank',
    cost: 3,
    traits: ['agua', 'tank'],
    maxHp: 1060,
    ad: 62,
    armor: 56,
    mr: 46,
    attackSpeed: 0.64,
    range: 1,
    maxMana: 80,
    startMana: 25,
    abilityName: 'Carapaça Abissal',
    abilityDesc:
      'Gera um escudo massivo de 450/600/1100 e recebe 30% de redução de dano geral enquanto o escudo estiver ativo. Quando o escudo quebrar, explode causando 500/750/1000 de dano mágico ao redor. Um novo escudo só é aplicado quando o atual quebra.',
    spellType: 'boreal_reflect',
    spellPower: [450, 600, 1100],
    visual: 'knight',
    primaryColor: '#1D4ED8',
    accentColor: '#93C5FD',
  },
  {
    id: 'fanael',
    name: 'Fanael',
    title: 'Arqueira das Marés',
    role: 'Atirador',
    cost: 4,
    traits: ['agua', 'atirador', 'arcanjo'],
    maxHp: 780,
    ad: 86,
    armor: 30,
    mr: 28,
    attackSpeed: 0.92,
    range: 4,
    maxMana: 110,
    startMana: 20,
    abilityName: 'Chuva das Correntes',
    abilityDesc:
      'Dispara uma rajada dupla de flechas mágicas no alvo causando 350/550/1750 de dano cada e lança uma flecha de cura em um aliado ferido (250/400/1200 de vida). Recebe +35% de Vel. Ataque a cada conjuração (não escala).',
    spellType: 'fanael_arrow_rain',
    spellPower: [350, 550, 1750],
    visual: 'archer',
    primaryColor: '#0284C7',
    accentColor: '#67E8F9',
  },
  {
    id: 'gohr',
    name: 'Gohr',
    title: 'Soberano do Oceano',
    role: 'Mago',
    cost: 5,
    traits: ['agua', 'mago', 'dragao'],
    maxHp: 1010,
    ad: 74,
    armor: 38,
    mr: 46,
    attackSpeed: 0.84,
    range: 4,
    maxMana: 150,
    startMana: 45,
    abilityName: 'Orbe Abissal',
    abilityDesc:
      'Lança um orbe de água gigante no centro da arena que explode após 3 segundos causando 500/850/10000 de dano mágico a todos os inimigos. Gohr cura 30% do dano causado a cada inimigo.',
    spellType: 'gohr_water_orb',
    spellPower: [500, 850, 10000],
    visual: 'titan',
    primaryColor: '#0369A1',
    accentColor: '#38BDF8',
  },

  // =========================================================================
  // DIVINO (6 peças): 1x T1 (Tank), 2x T2 (Atirador, Mago), 2x T3 (2 Lutadores), 1x T4 (Atirador)
  // =========================================================================
  {
    id: 'ambroz',
    name: 'Ambroz',
    title: 'Paladino da Aurora',
    role: 'Tank',
    cost: 1,
    traits: ['divino', 'tank'],
    maxHp: 790,
    ad: 52,
    armor: 48,
    mr: 38,
    attackSpeed: 0.64,
    range: 1,
    maxMana: 70,
    startMana: 20,
    abilityName: 'Julgamento do Escudo',
    abilityDesc:
      'Atordoa o alvo por 1,5s, causa dano mágico, cria um escudo sagrado e recebe +20% de Velocidade de Ataque ao ativar.',
    spellType: 'shield_stun',
    spellPower: [145, 230, 375],
    visual: 'knight',
    primaryColor: '#D97706',
    accentColor: '#FDE68A',
  },
  {
    id: 'mavie',
    name: 'Mavie',
    title: 'Arqueira Celestial',
    role: 'Atirador',
    cost: 2,
    traits: ['divino', 'atirador'],
    maxHp: 570,
    ad: 64,
    armor: 24,
    mr: 24,
    attackSpeed: 0.84,
    range: 4,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Rajada Luminosa',
    abilityDesc:
      'Dispara 3 flechas de luz pura contra os inimigos mais próximos. Passiva: ao eliminar ou participar da eliminação de um inimigo, recebe 40% de Roubo de Vida e Dano adicional com escala infinita.',
    spellType: 'twilight_volley',
    spellPower: [135, 215, 355],
    visual: 'archer',
    primaryColor: '#EAB308',
    accentColor: '#FEF9C3',
  },
  {
    id: 'falanx',
    name: 'Falanx',
    title: 'Sacerdotisa Astral',
    role: 'Mago',
    cost: 2,
    traits: ['divino', 'mago'],
    maxHp: 620,
    ad: 48,
    armor: 26,
    mr: 34,
    attackSpeed: 0.72,
    range: 3,
    maxMana: 75,
    startMana: 30,
    abilityName: 'Pulso Consagrado',
    abilityDesc:
      'Libera uma onda divina em formato de cone que atravessa todas as casas à sua frente, curando aliados no trajeto e causando dano mágico que aumenta conforme a distância dos inimigos.',
    spellType: 'ethereal_pulse',
    spellPower: [175, 280, 465],
    visual: 'cleric',
    primaryColor: '#CA8A04',
    accentColor: '#FEF08A',
  },
  {
    id: 'lucent',
    name: 'Lucent',
    title: 'Campeão do Sol',
    role: 'Lutador',
    cost: 3,
    traits: ['divino', 'lutador'],
    maxHp: 900,
    ad: 78,
    armor: 42,
    mr: 36,
    attackSpeed: 0.82,
    range: 1,
    maxMana: 70,
    startMana: 25,
    abilityName: 'Impacto Consagrado',
    abilityDesc:
      'Golpeia o chão 3 vezes seguidas causando dano físico aos inimigos ao redor. O 3º golpe atordoa todas as unidades inimigas à sua volta por 2 segundos.',
    spellType: 'seismic_slam',
    spellPower: [230, 365, 610],
    visual: 'hammer',
    primaryColor: '#B45309',
    accentColor: '#FDE68A',
  },
  {
    id: 'kamui',
    name: 'Kamui',
    title: 'Vingador Alado',
    role: 'Lutador',
    cost: 3,
    traits: ['divino', 'lutador'],
    maxHp: 870,
    ad: 82,
    armor: 38,
    mr: 34,
    attackSpeed: 0.85,
    range: 1,
    maxMana: 65,
    startMana: 25,
    abilityName: 'Ruptura Celestial',
    abilityDesc:
      'Explode luz arcana ao redor do alvo causando dano mágico crítico em área. Passiva: na primeira vez que Kamui ou um aliado morrer, ele renasce uma vez com toda a vida, +100% de Vel. Ataque por 5s e emana uma aura divina que drena vida dos inimigos a 1 casa de distância.',
    spellType: 'astral_rift',
    spellPower: [235, 380, 640],
    visual: 'spear',
    primaryColor: '#F59E0B',
    accentColor: '#FFFBEB',
  },
  {
    id: 'xeno',
    name: 'Xeno',
    title: 'Sentinela Radiante',
    role: 'Atirador',
    cost: 4,
    traits: ['divino', 'atirador'],
    maxHp: 800,
    ad: 90,
    armor: 32,
    mr: 30,
    attackSpeed: 0.94,
    range: 4,
    maxMana: 70,
    startMana: 25,
    abilityName: 'Lança do Zênite',
    abilityDesc:
      'Dispara um feixe solar concentrado que ignora defesas causando dano verdadeiro massivo. Nas 2 primeiras ativações, cria até 2 Drones Divinos ao seu lado que disparam o mesmo laser no alvo.',
    spellType: 'radiant_lance',
    spellPower: [340, 550, 2400],
    visual: 'spear',
    primaryColor: '#D97706',
    accentColor: '#FEF08A',
  },
  {
    id: 'kaliel',
    name: 'Kaliel',
    title: 'Arcanjo do Panteão',
    role: 'Lutador',
    cost: 5,
    traits: ['divino', 'lutador', 'arcanjo'],
    maxHp: 1380,
    ad: 108,
    armor: 58,
    mr: 52,
    attackSpeed: 0.86,
    range: 1,
    maxMana: 80,
    startMana: 35,
    abilityName: 'Hino da Ascensão',
    abilityDesc:
      'Regenera 200 / 500 / 10000 de vida ao longo de 3s de todos os aliados em combate e aumenta o dano causado por eles em 15% / 20% / 100% por 5s. Em 3★, ressuscita cada aliado morto em combate a cada 2 segundos. Unidade extra: não consome espaço na mesa.',
    spellType: 'kaliel_blessing',
    spellPower: [200, 500, 10000],
    visual: 'titan',
    primaryColor: '#F59E0B',
    accentColor: '#FEF9C3',
    requiresUnlock: 'divino_all_3',
    doesNotCountTowardBoardCap: true,
  },

  // =========================================================================
  // SOMBRIO (4 peças base + Gangnyr no Sombrio 2 + Barelio no Sombrio 4)
  // =========================================================================
  {
    id: 'olga',
    name: 'Olga',
    title: 'Tecelã do Crepúsculo',
    role: 'Mago',
    cost: 2,
    traits: ['sombrio', 'mago', 'fera'],
    maxHp: 590,
    ad: 48,
    armor: 22,
    mr: 30,
    attackSpeed: 0.72,
    range: 3,
    maxMana: 65,
    startMana: 25,
    abilityName: 'Orbe do Vazio',
    abilityDesc: 'Dispara energia sombria que explode em área, enfraquecendo alvos para execução.',
    spellType: 'arcane_orb',
    spellPower: [185, 295, 485],
    visual: 'mage',
    primaryColor: '#7E22CE',
    accentColor: '#E9D5FF',
  },
  {
    id: 'gangnyr',
    name: 'Gangnyr',
    title: 'Fera do Abismo',
    role: 'Lutador',
    cost: 2,
    traits: ['sombrio', 'fera'],
    maxHp: 780,
    ad: 68,
    armor: 34,
    mr: 30,
    attackSpeed: 0.86,
    range: 1,
    maxMana: 60,
    startMana: 25,
    abilityName: 'Mordida Abissal',
    abilityDesc:
      'Avança contra o inimigo mais vulnerável causando dano físico feroz e recuperando vida. Desbloqueado ao ativar Sombrio (2). Unidade extra: não consome espaço na mesa.',
    spellType: 'shadow_strike',
    spellPower: [190, 305, 510],
    visual: 'assassin',
    primaryColor: '#581C87',
    accentColor: '#34D399',
    requiresUnlock: 'sombrio_2',
    doesNotCountTowardBoardCap: true,
  },
  {
    id: 'o_corcel',
    name: 'O Corcel',
    title: 'Cavaleiro do Eclipse',
    role: 'Lutador',
    cost: 3,
    traits: ['sombrio', 'lutador'],
    maxHp: 880,
    ad: 86,
    armor: 36,
    mr: 32,
    attackSpeed: 0.88,
    range: 1,
    maxMana: 60,
    startMana: 25,
    abilityName: 'Corte do Eclipse',
    abilityDesc: 'Avança no inimigo com menor vida e desfere um golpe crítico devastador.',
    spellType: 'eclipse_execute',
    spellPower: [275, 435, 730],
    visual: 'assassin',
    primaryColor: '#9333EA',
    accentColor: '#F5D0FE',
  },
  {
    id: 'targor',
    name: 'Targor',
    title: 'Caçador da Penumbra',
    role: 'Atirador',
    cost: 3,
    traits: ['sombrio', 'atirador', 'dragao'],
    maxHp: 660,
    ad: 78,
    armor: 24,
    mr: 24,
    attackSpeed: 0.9,
    range: 4,
    maxMana: 60,
    startMana: 20,
    abilityName: 'Chuva Crepuscular',
    abilityDesc: 'Dispara 3 dardos sombrios velozes em alvos distintos para acionar execuções.',
    spellType: 'twilight_volley',
    spellPower: [170, 270, 450],
    visual: 'archer',
    primaryColor: '#6B21A8',
    accentColor: '#F0ABFC',
  },
  {
    id: 'barelio',
    name: 'Barelio',
    title: 'Carcereiro das Sombras',
    role: 'Lutador',
    cost: 4,
    traits: ['sombrio', 'lutador'],
    maxHp: 1020,
    ad: 84,
    armor: 44,
    mr: 42,
    attackSpeed: 0.84,
    range: 2,
    maxMana: 70,
    startMana: 30,
    abilityName: 'Prisão de Vitalidade',
    abilityDesc:
      'Prende um inimigo por 2,5s, drena sua vitalidade continuamente causando dano mágico e cura Barelio em 100% do valor drenado. Desbloqueado ao fechar 4 Sombrios. Unidade extra: não consome espaço na mesa.',
    spellType: 'barelio_drain',
    spellPower: [380, 620, 2850],
    visual: 'titan',
    primaryColor: '#4C1D95',
    accentColor: '#E879F9',
    requiresUnlock: 'sombrio_4',
    doesNotCountTowardBoardCap: true,
  },
  {
    id: 'nelar',
    name: 'Nelar',
    title: 'Arquimago do Abismo',
    role: 'Mago',
    cost: 5,
    traits: ['sombrio', 'mago'],
    maxHp: 980,
    ad: 76,
    armor: 36,
    mr: 46,
    attackSpeed: 0.84,
    range: 4,
    maxMana: 90,
    startMana: 40,
    abilityName: 'Colapso Sombrio',
    abilityDesc: 'Invoca estrelas do vazio em até 5 inimigos, ceifando alvos feridos em massa.',
    spellType: 'star_tempest',
    spellPower: [345, 585, 10000],
    visual: 'titan',
    primaryColor: '#581C87',
    accentColor: '#D8B4FE',
  },
];

export const NEUTRAL_CHAMPIONS: Record<string, ChampionDef> = {
  sentinela: {
    id: 'sentinela',
    name: 'Sentinela de Pedra',
    title: 'Guardião da Arena',
    role: 'Guardião',
    cost: 1,
    traits: [],
    maxHp: 380,
    ad: 34,
    armor: 18,
    mr: 15,
    attackSpeed: 0.62,
    range: 1,
    maxMana: 100,
    startMana: 0,
    abilityName: 'Golpe Rúnico',
    abilityDesc: 'Bate com força causando dano físico.',
    spellType: 'golem_smash',
    spellPower: [80, 120, 180],
    visual: 'golem',
    primaryColor: '#475569',
    accentColor: '#F59E0B',
    isNeutral: true,
  },
  golem_runico: {
    id: 'golem_runico',
    name: 'Golem Rúnico',
    title: 'Protetor Ancestral',
    role: 'Guardião',
    cost: 3,
    traits: [],
    maxHp: 1150,
    ad: 70,
    armor: 35,
    mr: 30,
    attackSpeed: 0.68,
    range: 1,
    maxMana: 90,
    startMana: 20,
    abilityName: 'Impacto Sísmico',
    abilityDesc: 'Esmaga o chão ferindo inimigos adjacentes.',
    spellType: 'golem_smash',
    spellPower: [155, 220, 320],
    visual: 'golem',
    primaryColor: '#334155',
    accentColor: '#F59E0B',
    isNeutral: true,
  },
  guardiao_obsidiana: {
    id: 'guardiao_obsidiana',
    name: 'Guardião de Obsidiana',
    title: 'Chefe do Estágio 1',
    role: 'Guardião',
    cost: 2,
    traits: [],
    maxHp: 1350,
    ad: 64,
    armor: 32,
    mr: 28,
    attackSpeed: 0.68,
    range: 1,
    maxMana: 90,
    startMana: 25,
    abilityName: 'Esmagamento Obsidiano',
    abilityDesc: 'Golpeia a arena causando dano físico em área nos inimigos próximos.',
    spellType: 'golem_smash',
    spellPower: [145, 220, 320],
    visual: 'golem',
    primaryColor: '#7C2D12',
    accentColor: '#F59E0B',
    isNeutral: true,
    isBoss: true,
  },
  colosso_runico: {
    id: 'colosso_runico',
    name: 'Colosso Rúnico',
    title: 'Chefe do Estágio 2',
    role: 'Guardião',
    cost: 4,
    traits: [],
    maxHp: 2150,
    ad: 96,
    armor: 44,
    mr: 38,
    attackSpeed: 0.74,
    range: 1,
    maxMana: 85,
    startMana: 30,
    abilityName: 'Terremoto Rúnico',
    abilityDesc: 'Abala o campo com uma onda rúnica que fere todos os inimigos ao redor.',
    spellType: 'golem_smash',
    spellPower: [215, 315, 450],
    visual: 'titan',
    primaryColor: '#4338CA',
    accentColor: '#FBBF24',
    isNeutral: true,
    isBoss: true,
  },
  tita_ancestral: {
    id: 'tita_ancestral',
    name: 'Titã Ancestral',
    title: 'Chefe do Estágio 3',
    role: 'Guardião',
    cost: 5,
    traits: [],
    maxHp: 2850,
    ad: 122,
    armor: 52,
    mr: 46,
    attackSpeed: 0.78,
    range: 1,
    maxMana: 85,
    startMana: 30,
    abilityName: 'Colapso Rúnico',
    abilityDesc: 'Explosão rúnica que abala todos os inimigos próximos.',
    spellType: 'golem_smash',
    spellPower: [280, 410, 560],
    visual: 'titan',
    primaryColor: '#1E293B',
    accentColor: '#FBBF24',
    isNeutral: true,
    isBoss: true,
  },
  soberano_solar: {
    id: 'soberano_solar',
    name: 'Soberano Solar',
    title: 'Chefe Supremo',
    role: 'Guardião',
    cost: 5,
    traits: [],
    maxHp: 3900,
    ad: 148,
    armor: 60,
    mr: 56,
    attackSpeed: 0.84,
    range: 2,
    maxMana: 85,
    startMana: 35,
    abilityName: 'Julgamento do Sol',
    abilityDesc: 'Invoca um meteoro solar ardente sobre o grupo inimigo causando dano mágico em área.',
    spellType: 'solar_meteor',
    spellPower: [340, 490, 680],
    visual: 'titan',
    primaryColor: '#B45309',
    accentColor: '#FDE047',
    isNeutral: true,
    isBoss: true,
  },
};

export const CHAMPION_MAP: Record<string, ChampionDef> = {
  ...Object.fromEntries(CHAMPIONS.map((c) => [c.id, c])),
  ...NEUTRAL_CHAMPIONS,
};

export const BASE_ITEMS: BaseItemId[] = [
  'espada',
  'cajado',
  'esmeralda',
  'manitra',
  'colete',
  'serra',
];

export const ITEMS: Record<ItemId, ItemDef> = {
  // BASE COMPONENTS (6)
  espada: {
    id: 'espada',
    name: 'Espada',
    isComponent: true,
    color: '#F59E0B',
    shortStat: '+20 AD',
    attributes: ['+20 AD'],
    description: 'Componente básico. Combine com outro componente para forjar um item completo.',
    stats: { ad: 20 },
  },
  cajado: {
    id: 'cajado',
    name: 'Cajado',
    isComponent: true,
    color: '#A855F7',
    shortStat: '+30 PdH',
    attributes: ['+30 PdH'],
    description: 'Componente básico. Combine com outro componente para forjar um item completo.',
    stats: { ap: 30 },
  },
  esmeralda: {
    id: 'esmeralda',
    name: 'Esmeralda',
    isComponent: true,
    color: '#10B981',
    shortStat: '+200 Vida Máx.',
    attributes: ['+200 Vida Máxima'],
    description: 'Componente básico. Combine com outro componente para forjar um item completo.',
    stats: { hp: 200 },
  },
  manitra: {
    id: 'manitra',
    name: 'Manitra',
    isComponent: true,
    color: '#38BDF8',
    shortStat: '+15 Mana/Atk',
    attributes: ['+15 Mana por golpe'],
    description: 'Componente básico. Combine com outro componente para forjar um item completo.',
    stats: { manaOnAttack: 15 },
  },
  colete: {
    id: 'colete',
    name: 'Colete',
    isComponent: true,
    color: '#94A3B8',
    shortStat: '+25 Arm/RM',
    attributes: ['+25 Arm/RM'],
    description: 'Componente básico. Combine com outro componente para forjar um item completo.',
    stats: { armor: 25, mr: 25 },
  },
  serra: {
    id: 'serra',
    name: 'Serra',
    isComponent: true,
    color: '#EF4444',
    shortStat: '+25% Vel. Atk',
    attributes: ['+25% Vel. Ataque'],
    description: 'Componente básico. Combine com outro componente para forjar um item completo.',
    stats: { attackSpeed: 0.25 },
  },

  // COMPLETED ITEMS (21 recipes)
  // --- ESPADA ---
  lamina_sagrada: {
    id: 'lamina_sagrada',
    name: 'Lâmina Sagrada',
    isComponent: false,
    recipe: ['espada', 'espada'],
    color: '#FBBF24',
    shortStat: '+65 AD · +50% Crít',
    attributes: ['+65 AD', '+50% Chance de Crítico'],
    bonusText: 'Aumenta o dano crítico em +25%.',
    description: 'Concede +65 AD e +50% de chance de Crítico. Aumenta o dano crítico em +25%.',
    stats: { ad: 65, critChance: 0.5, critDamageBonus: 0.25 },
  },
  cajado_runico: {
    id: 'cajado_runico',
    name: 'Cajado Rúnico',
    isComponent: false,
    recipe: ['espada', 'cajado'],
    color: '#C084FC',
    shortStat: '+40 AD · +55 PdH',
    attributes: ['+40 AD', '+55 PdH'],
    bonusText: 'Concede 30% de Vampirismo (cura tanto por golpes quanto pelo dano das habilidades).',
    description: 'Concede +40 AD, +55 PdH e 30% de Vampirismo.',
    stats: { ad: 40, ap: 55, omnivamp: 0.3 },
  },
  martelo_vivaz: {
    id: 'martelo_vivaz',
    name: 'Martelo Vivaz',
    isComponent: false,
    recipe: ['espada', 'esmeralda'],
    color: '#34D399',
    shortStat: '+550 Vida · +35 AD',
    attributes: ['+550 Vida Máxima', '+35 AD'],
    bonusText: 'Atordoa o alvo por 1s a cada golpe.',
    description: 'Concede +550 Vida Máxima e +35 AD. Atordoa o alvo por 1s a cada golpe.',
    stats: { hp: 550, ad: 35, stunOnHit: 1.0 },
  },
  cetro_safira: {
    id: 'cetro_safira',
    name: 'Cetro de Safira',
    isComponent: false,
    recipe: ['espada', 'manitra'],
    color: '#0EA5E9',
    shortStat: '+45 PdH · +50 Mana',
    attributes: ['+45 PdH', '+50 Mana Máxima'],
    bonusText: '+25 de mana por golpe. Converte 40% da Mana Máxima em PdH.',
    description: 'Concede +45 PdH e +50 Mana Máxima. +25 de mana por golpe e converte 40% da Mana Máxima em PdH.',
    stats: { ap: 45, startMana: 50, manaOnAttack: 25, maxManaToApPct: 0.4 },
  },
  tunica_guerra: {
    id: 'tunica_guerra',
    name: 'Túnica de Guerra',
    isComponent: false,
    recipe: ['espada', 'colete'],
    color: '#D97706',
    shortStat: '+30 AD · +45 Arm/RM',
    attributes: ['+30 AD', '+45 Arm/RM'],
    bonusText: 'Inicia cada combate com 1200 de escudo.',
    description: 'Concede +30 AD e +45 Arm/RM. Inicia cada combate com 1200 de escudo.',
    stats: { ad: 30, armor: 45, mr: 45, startShield: 1200 },
  },
  cutelo_serrado: {
    id: 'cutelo_serrado',
    name: 'Cutelo Serrado',
    isComponent: false,
    recipe: ['espada', 'serra'],
    color: '#F97316',
    shortStat: '+35 AD · +40% Vel. Atk',
    attributes: ['+35 AD', '+40% Vel. Ataque'],
    bonusText: 'Concede um golpe extra a cada ataque.',
    description: 'Concede +35 AD e +40% Vel. Ataque. Concede um golpe extra a cada ataque.',
    stats: { ad: 35, attackSpeed: 0.4, doubleAttack: true },
  },

  // --- CAJADO ---
  forca_cosmica: {
    id: 'forca_cosmica',
    name: 'Força Cósmica',
    isComponent: false,
    recipe: ['cajado', 'cajado'],
    color: '#818CF8',
    shortStat: '+95 PdH',
    attributes: ['+95 PdH'],
    bonusText: 'Concede bônus de +35% de PdH.',
    description: 'Concede +95 PdH e um bônus adicional de +35% de PdH.',
    stats: { ap: 95, apMultBonus: 0.35 },
  },
  coracao_mistico: {
    id: 'coracao_mistico',
    name: 'Coração Místico',
    isComponent: false,
    recipe: ['cajado', 'esmeralda'],
    color: '#2DD4BF',
    shortStat: '+50 PdH · +450 Vida',
    attributes: ['+50 PdH', '+450 Vida Máxima'],
    bonusText: 'Concede 1200 de escudo mágico. Cura 60% do dano causado por habilidades.',
    description: 'Concede +50 PdH e +450 Vida Máxima. Concede 1200 de escudo mágico e cura 60% do dano causado por habilidades.',
    stats: { ap: 50, hp: 450, magicShield: 1200, spellVamp: 0.6 },
  },
  manatryz: {
    id: 'manatryz',
    name: 'Manatryz',
    isComponent: false,
    recipe: ['cajado', 'manitra'],
    color: '#6366F1',
    shortStat: '+65 PdH · +70 Mana',
    attributes: ['+65 PdH', '+70 Mana Máxima'],
    bonusText: 'Regenera 30 de mana a cada 2 segundos.',
    description: 'Concede +65 PdH e +70 Mana Máxima. Regenera 30 de mana a cada 2 segundos.',
    stats: { ap: 65, startMana: 70, periodicMana: { amount: 30, interval: 2 } },
  },
  tomo_sobrevivente: {
    id: 'tomo_sobrevivente',
    name: 'Tomo Sobrevivente',
    isComponent: false,
    recipe: ['cajado', 'colete'],
    color: '#EC4899',
    shortStat: '+50 PdH · +45 Arm/RM',
    attributes: ['+50 PdH', '+45 Arm/RM'],
    bonusText: 'Recebe 900 de escudo e converte 20% do escudo que possui em Vida Máxima.',
    description: 'Concede +50 PdH e +45 Arm/RM. Recebe 900 de escudo e converte 20% do escudo que possui em Vida Máxima.',
    stats: { ap: 50, armor: 45, mr: 45, startShield: 900, shieldToMaxHpPct: 0.2 },
  },
  repetidora: {
    id: 'repetidora',
    name: 'Repetidora',
    isComponent: false,
    recipe: ['cajado', 'serra'],
    color: '#E879F9',
    shortStat: '+50 PdH · +40% Vel. Atk',
    attributes: ['+50 PdH', '+40% Vel. Ataque'],
    bonusText: 'Recebe +20% de Vel. Ataque por golpe (escala até 4 vezes).',
    description: 'Concede +50 PdH e +40% Vel. Ataque. Recebe +20% de Vel. Ataque por golpe, acumulando até 4 vezes.',
    stats: { ap: 50, attackSpeed: 0.4, stackingAs: { bonusPerStack: 0.2, maxStacks: 4 } },
  },

  // --- ESMERALDA ---
  joia_da_vida: {
    id: 'joia_da_vida',
    name: 'Joia da Vida',
    isComponent: false,
    recipe: ['esmeralda', 'esmeralda'],
    color: '#22C55E',
    shortStat: '+1100 Vida Máx.',
    attributes: ['+1100 Vida Máxima'],
    bonusText: 'Ressuscita 1 vez por combate. Após ressuscitar recebe +500 de Vida Máxima.',
    description: 'Concede +1100 Vida Máxima. Ressuscita 1 vez por combate recebendo +500 de Vida Máxima.',
    stats: { hp: 1100, revive: true, reviveBonusHp: 500 },
  },
  rubi_divino: {
    id: 'rubi_divino',
    name: 'Rubi Divino',
    isComponent: false,
    recipe: ['esmeralda', 'manitra'],
    color: '#F43F5E',
    shortStat: '+800 Vida · +90 Mana',
    attributes: ['+800 Vida Máxima', '+90 Mana Máxima'],
    bonusText: 'Converte 15% da Vida Máxima em Mana. Regenera 30 de Vida e Mana a cada 3 segundos.',
    description: 'Concede +800 Vida Máxima e +90 Mana Máxima. Converte 15% da Vida Máxima em Mana e regenera 30 de Vida e Mana a cada 3s.',
    stats: {
      hp: 800,
      startMana: 90,
      hpToManaPct: 0.15,
      periodicRegen: { hp: 30, mana: 30, interval: 3 },
    },
  },
  selo_dos_deuses: {
    id: 'selo_dos_deuses',
    name: 'Selo dos Deuses',
    isComponent: false,
    recipe: ['esmeralda', 'colete'],
    color: '#14B8A6',
    shortStat: '+600 Vida · +65 Arm/RM',
    attributes: ['+600 Vida Máxima', '+65 Arm/RM'],
    bonusText: 'Reduz todo dano recebido em 40%.',
    description: 'Concede +600 Vida Máxima e +65 Arm/RM. Reduz todo dano recebido em 40%.',
    stats: { hp: 600, armor: 65, mr: 65, damageReduction: 0.4 },
  },
  cortador: {
    id: 'cortador',
    name: 'Cortador',
    isComponent: false,
    recipe: ['esmeralda', 'serra'],
    color: '#84CC16',
    shortStat: '+450 Vida · +40% Vel. Atk',
    attributes: ['+450 Vida Máxima', '+40% Vel. Ataque'],
    bonusText: 'Converte 25% da Vida Máxima em AD e PdH.',
    description: 'Concede +450 Vida Máxima e +40% Vel. Ataque. Converte 25% da Vida Máxima em AD e PdH.',
    stats: { hp: 450, attackSpeed: 0.4, hpToAdApPct: 0.25 },
  },

  // --- MANITRA ---
  nucleo_estelar: {
    id: 'nucleo_estelar',
    name: 'Núcleo Estelar',
    isComponent: false,
    recipe: ['manitra', 'manitra'],
    color: '#3B82F6',
    shortStat: '+120 Mana Máx.',
    attributes: ['+120 Mana Máxima'],
    bonusText: 'Restitui 40% da mana após conjurar a habilidade.',
    description: 'Concede +120 Mana Máxima e restitui 40% da mana após conjurar a habilidade.',
    stats: { startMana: 120, manaRefundPct: 0.4 },
  },
  elmo_de_herox: {
    id: 'elmo_de_herox',
    name: 'Elmo de Herox',
    isComponent: false,
    recipe: ['manitra', 'colete'],
    color: '#60A5FA',
    shortStat: '+80 Mana · +45 Arm/RM',
    attributes: ['+80 Mana Máxima', '+45 Arm/RM'],
    bonusText: 'Reduz 35% do dano mágico recebido.',
    description: 'Concede +80 Mana Máxima e +45 Arm/RM. Reduz 35% do dano mágico recebido.',
    stats: { startMana: 80, armor: 45, mr: 45, magicDamageReduction: 0.35 },
  },
  safirilia: {
    id: 'safirilia',
    name: 'Safirilia',
    isComponent: false,
    recipe: ['manitra', 'serra'],
    color: '#06B6D4',
    shortStat: '+60 Mana · +60% Vel. Atk',
    attributes: ['+60 Mana Máxima', '+60% Vel. Ataque'],
    bonusText: 'Rouba 15 de Mana do inimigo atacado a cada golpe.',
    description: 'Concede +60 Mana Máxima e +60% Vel. Ataque. Rouba 15 de Mana do inimigo atacado a cada golpe.',
    stats: { startMana: 60, attackSpeed: 0.6, manaStealOnHit: 15 },
  },

  // --- COLETE ---
  inabalavel: {
    id: 'inabalavel',
    name: 'Inabalável',
    isComponent: false,
    recipe: ['colete', 'colete'],
    color: '#CBD5E1',
    shortStat: '+90 Arm/RM',
    attributes: ['+90 Arm/RM'],
    bonusText: 'Curas ficam 60% mais fortes.',
    description: 'Concede +90 Arm/RM e torna todas as curas 60% mais fortes.',
    stats: { armor: 90, mr: 90, healAmpBonus: 0.6 },
  },
  ceifador: {
    id: 'ceifador',
    name: 'Ceifador',
    isComponent: false,
    recipe: ['colete', 'serra'],
    color: '#FB7185',
    shortStat: '+50 Arm/RM · +60% Vel. Atk',
    attributes: ['+50 Arm/RM', '+60% Vel. Ataque'],
    bonusText: 'Reduz curas recebidas do inimigo atacado em 50%.',
    description: 'Concede +50 Arm/RM e +60% Vel. Ataque. Reduz curas recebidas do inimigo atacado em 50%.',
    stats: { armor: 50, mr: 50, attackSpeed: 0.6, grievousWounds: 0.5 },
  },

  // --- SERRA ---
  cortador_de_feras: {
    id: 'cortador_de_feras',
    name: 'Cortador de Feras',
    isComponent: false,
    recipe: ['serra', 'serra'],
    color: '#DC2626',
    shortStat: '+110% Vel. Atk',
    attributes: ['+110% Vel. Ataque'],
    bonusText: 'Recebe +40% de AD.',
    description: 'Concede +110% Vel. Ataque e aumenta o AD total em +40%.',
    stats: { attackSpeed: 1.1, adMultBonus: 0.4 },
  },

  // --- RELÍQUIA DE CHEFE ---
  cristal_solar: {
    id: 'cristal_solar',
    name: 'Cristal Solar',
    isComponent: false,
    isSpecial: true,
    color: '#FDE047',
    shortStat: '+35 Todos Atributos · +1 Espaço',
    attributes: [
      '+35 em cada atributo (+350 Vida, +35 AD, +35 PdH, +35 Arm/RM, +35% Vel. Atk, +35% Crít, +35 Mana)',
    ],
    bonusText: '+1 Espaço de tabuleiro.',
    description:
      'Relíquia de Chefe. Concede +35 em cada atributo e +1 espaço adicional no tabuleiro.',
    stats: {
      hp: 350,
      ad: 35,
      ap: 35,
      armor: 35,
      mr: 35,
      attackSpeed: 0.35,
      critChance: 0.35,
      startMana: 35,
      extraBoardSlots: 1,
    },
  },
};

export const COMPLETED_ITEMS: CompletedItemId[] = (
  Object.values(ITEMS).filter((it) => !it.isComponent && !it.isSpecial) as ItemDef[]
).map((it) => it.id as CompletedItemId);

export function getRandomCompletedItem(): CompletedItemId {
  return COMPLETED_ITEMS[Math.floor(Math.random() * COMPLETED_ITEMS.length)];
}

export function findCraftResult(a: ItemId, b: ItemId): CompletedItemId | null {
  const defA = ITEMS[a];
  const defB = ITEMS[b];
  if (!defA?.isComponent || !defB?.isComponent) return null;
  for (const item of Object.values(ITEMS)) {
    if (!item.isComponent && item.recipe) {
      const [r1, r2] = item.recipe;
      if ((r1 === a && r2 === b) || (r1 === b && r2 === a)) {
        return item.id as CompletedItemId;
      }
    }
  }
  return null;
}

export const TIER_COLORS: Record<number, { border: string; text: string; bg: string; label: string }> = {
  1: { border: '#64748B', text: '#CBD5E1', bg: 'rgba(100,116,139,0.16)', label: 'Tier 1' },
  2: { border: '#10B981', text: '#6EE7B7', bg: 'rgba(16,185,129,0.16)', label: 'Tier 2' },
  3: { border: '#38BDF8', text: '#7DD3FC', bg: 'rgba(56,189,248,0.16)', label: 'Tier 3' },
  4: { border: '#C084FC', text: '#E9D5FF', bg: 'rgba(192,132,252,0.16)', label: 'Tier 4' },
  5: { border: '#F59E0B', text: '#FDE68A', bg: 'rgba(245,158,11,0.2)', label: 'Tier 5' },
};

export const MAX_PLAYER_LEVEL = 10;

export const XP_TO_LEVEL: Record<number, number> = {
  1: 2,
  2: 2,
  3: 6,
  4: 10,
  5: 20,
  6: 32,
  7: 48,
  8: 68,
  9: 84,
  10: 999,
};

export const SHOP_ODDS: Record<number, [number, number, number, number, number]> = {
  1: [100, 0, 0, 0, 0],
  2: [100, 0, 0, 0, 0],
  3: [75, 25, 0, 0, 0],
  4: [55, 30, 15, 0, 0],
  5: [42, 35, 18, 5, 0],
  6: [28, 36, 26, 10, 0],
  7: [19, 30, 32, 16, 3],
  8: [14, 22, 31, 25, 8],
  9: [10, 16, 26, 31, 17],
  10: [5, 10, 20, 35, 30],
};

export const RIVAL_PROFILES: Array<{
  id: string;
  name: string;
  preferredTraits: TraitId[];
  accentColor: string;
}> = [
  { id: 'r1', name: 'Helena', preferredTraits: ['fogo'], accentColor: '#F97316' },
  { id: 'r2', name: 'Dante', preferredTraits: ['sombrio', 'fogo'], accentColor: '#A855F7' },
  { id: 'r3', name: 'Yuki', preferredTraits: ['agua'], accentColor: '#38BDF8' },
  { id: 'r4', name: 'Cassio', preferredTraits: ['divino'], accentColor: '#F59E0B' },
  { id: 'r5', name: 'Vitoria', preferredTraits: ['agua', 'divino'], accentColor: '#0EA5E9' },
  { id: 'r6', name: 'Breno', preferredTraits: ['fogo', 'divino'], accentColor: '#EA580C' },
  { id: 'r7', name: 'Nadia', preferredTraits: ['sombrio', 'agua'], accentColor: '#C084FC' },
];

export function getStageLabel(roundNumber: number): {
  stage: number;
  subRound: number;
  label: string;
  isPvE: boolean;
  isBoss: boolean;
  pveTitle?: string;
} {
  const safeRound = Math.max(1, roundNumber);
  const stage = Math.floor((safeRound - 1) / 6) + 1;
  const subRound = ((safeRound - 1) % 6) + 1;

  // Every stage has 6 fights and ends (subRound === 6) with a Stage Boss encounter!
  // Stage 1: 1-1, 1-2, 1-3 Monsters; 1-4, 1-5 Players; 1-6 Stage Boss
  // Stage 2+: X-1, X-2 Players; X-3 Monsters; X-4, X-5 Players; X-6 Stage Boss
  const isBoss = subRound === 6;
  const isPvE = isBoss || (stage === 1 ? subRound <= 3 : subRound === 3);

  let pveTitle: string | undefined;
  if (isBoss) {
    if (stage === 1) pveTitle = 'Chefe: Guardião de Obsidiana';
    else if (stage === 2) pveTitle = 'Chefe: Colosso Rúnico';
    else if (stage === 3) pveTitle = 'Chefe: Titã Ancestral';
    else if (stage === 4) pveTitle = 'Chefe: Soberano Solar';
    else pveTitle = 'Chefe: Soberano Solar Supremo';
  } else if (isPvE) {
    if (stage === 1) {
      const pveNames = ['Sentinelas Iniciais', 'Patrulha de Pedra', 'Guarda do Santuário'];
      pveTitle = pveNames[subRound - 1];
    } else if (stage === 2) {
      pveTitle = 'Golens Rúnicos';
    } else if (stage === 3) {
      pveTitle = 'Sentinelas da Cidadela';
    } else {
      pveTitle = 'Guarda Imperial';
    }
  }

  return {
    stage,
    subRound,
    label: `${stage}-${subRound}`,
    isPvE,
    isBoss,
    pveTitle,
  };
}

/**
 * Shared defeat HP damage rule for all players (human & AI):
 * - While HP > 50: lose at most 7 HP per defeat so matches last longer.
 * - Once HP is 50 or less: damage cap is lifted and defeats deal escalated damage.
 */
export function computePlayerDefeatDamage(
  currentHp: number,
  stage: number,
  enemySurvivors: number,
  isPvE: boolean
): number {
  const survivors = Math.max(1, enemySurvivors);
  const rawDmg = isPvE ? Math.max(2, survivors * 2) : stage * 2 + survivors * 2;

  if (currentHp > 50) {
    return Math.min(7, rawDmg);
  }

  // At 50 HP or below, players take increased damage per defeat
  const escalated = Math.round(rawDmg * 1.35) + 2;
  return Math.max(isPvE ? 8 : 9, escalated);
}

export function getSellValue(cost: number, star: 1 | 2 | 3): number {
  if (star === 1) return cost;
  if (star === 2) return cost === 1 ? 3 : cost * 3 - 1;
  return cost === 1 ? 9 : cost * 9 - 2;
}

/**
 * When the 9-slot bench is full, checks if buying 1–3 copies of `champId`
 * currently available in the shop will immediately merge into an existing owned
 * unit (2★ or 3★) without needing any free bench slot.
 */
export function getBenchFullUpgradeSlots(
  champId: string,
  clickedSlotIndex: number,
  shop: ShopSlot[],
  ownedUnits: UnitInstance[]
): { copiesNeeded: number; slotIndices: number[] } | null {
  const owned1 = ownedUnits.filter((u) => u.champId === champId && u.star === 1).length;
  const owned2 = ownedUnits.filter((u) => u.champId === champId && u.star === 2).length;

  let copiesNeeded = 0;
  if (owned1 >= 2) {
    copiesNeeded = 1;
  } else if (owned1 === 1) {
    copiesNeeded = 2;
  } else if (owned1 === 0 && owned2 >= 2) {
    copiesNeeded = 3;
  } else {
    return null;
  }

  const matchingIndices = shop
    .filter((s) => !s.purchased && s.champId === champId)
    .map((s) => s.slotIndex)
    .sort((a, b) => (a === clickedSlotIndex ? -1 : b === clickedSlotIndex ? 1 : a - b));

  if (matchingIndices.length < copiesNeeded) {
    return null;
  }

  return {
    copiesNeeded,
    slotIndices: matchingIndices.slice(0, copiesNeeded),
  };
}
