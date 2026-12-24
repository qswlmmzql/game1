(function () {
  'use strict';

  const A = (type, opts) => Object.assign({ type }, opts || {});

  const DEFAULTS = {
    fan: { n: 5, spread: 0.9, speed: 280, dmg: 10, radius: 8, windup: 0.52, bursts: 1, burstDelay: 0.18, life: 6 },
    ring: { n: 14, speed: 230, dmg: 10, radius: 8, windup: 0.6, rings: 1, ringDelay: 0.24, offset: 0.12, life: 6 },
    spiral: { dur: 2.3, interval: 0.08, arms: 2, speed: 225, dmg: 10, radius: 8, windup: 0.58, rot: 0.2, life: 6 },
    dash: { speed: 720, windup: 0.72, trackTail: 0.23, dur: 0.52, dmg: 22, width: 74 },
    rain: { count: 5, radius: 70, delay: 0.9, interval: 0.16, dmg: 16, life: 0.3, windup: 0.52 },
    slam: { radius: 135, delay: 0.72, dmg: 21 },
    summon: { count: 2, windup: 0.48 },
  };

  const THEMES = {
    roof: {
      key: 'roof', name: '天台鸽哨', sub: '城市天台 · 夜', pattern: 'roof', glyph: '鸽',
      bg1: '#0a1b2a', bg2: '#0e2b3a', floor: '#102c38',
      accent: '#f0b43c', accentRgb: '240,180,60', hot: '#e0432e', hotRgb: '224,67,46', cool: '#37c7b3', coolRgb: '55,199,179',
      bullet: '255,150,80',
      prop: { pillar: '#3a5868', pillarDark: '#172b36', crate: '#8f5c2d', crateDark: '#4a2c14', lamp: '#ffd36a', lampDark: '#ff8a3c', table: '#c23b2b', tableAlt: '#f2dfbb', tag: '宵' },
    },
    sea: {
      key: 'sea', name: '潮汐栈桥', sub: '海边栈桥 · 黄昏', pattern: 'planks', glyph: '潮',
      bg1: '#07242b', bg2: '#0c3d40', floor: '#0f3a3d',
      accent: '#ffcf6a', accentRgb: '255,207,106', hot: '#ff7a59', hotRgb: '255,122,89', cool: '#55d8cf', coolRgb: '85,216,207',
      bullet: '255,128,92',
      prop: { pillar: '#d8c7a0', pillarDark: '#6b5a3e', crate: '#8b6a3e', crateDark: '#4b351e', lamp: '#8ff0e6', lampDark: '#2aa7b5', table: '#ff8a62', tableAlt: '#f7e7c6', tag: '鲜' },
    },
    disco: {
      key: 'disco', name: '霓虹八拍', sub: '午夜舞台 · 电音', pattern: 'disco', glyph: '拍',
      bg1: '#140b2e', bg2: '#28114e', floor: '#1a0f3d',
      accent: '#ffcf5a', accentRgb: '255,207,90', hot: '#ff4fa3', hotRgb: '255,79,163', cool: '#38e8ff', coolRgb: '56,232,255',
      bullet: '255,95,170',
      prop: { pillar: '#5a3bb5', pillarDark: '#24164f', crate: '#3e2b78', crateDark: '#1c1242', lamp: '#ff6ab5', lampDark: '#a31662', table: '#38e8ff', tableAlt: '#1a0f3d', tag: '音' },
    },
    cafe: {
      key: 'cafe', name: '猫咖午后', sub: '街角猫咖 · 暖光', pattern: 'wood', glyph: '喵',
      bg1: '#281810', bg2: '#3d2619', floor: '#38241a',
      accent: '#ffcf8a', accentRgb: '255,207,138', hot: '#e56b6f', hotRgb: '229,107,111', cool: '#79c4a8', coolRgb: '121,196,168',
      bullet: '255,150,120',
      prop: { pillar: '#9a6a42', pillarDark: '#4a2d1a', crate: '#b07a4a', crateDark: '#5d3b20', lamp: '#ffd08a', lampDark: '#d98b3e', table: '#e56b6f', tableAlt: '#f3e3c6', tag: '茶' },
    },
    silver: {
      key: 'silver', name: '银月实验室', sub: '高空实验舱 · 冷光', pattern: 'hex', glyph: '银',
      bg1: '#0e1922', bg2: '#1b2d39', floor: '#162630',
      accent: '#d7ebf5', accentRgb: '215,235,245', hot: '#ff8b4d', hotRgb: '255,139,77', cool: '#5be0e6', coolRgb: '91,224,230',
      bullet: '255,150,95',
      prop: { pillar: '#708d9d', pillarDark: '#293e4b', crate: '#3f5868', crateDark: '#1d2e39', lamp: '#8ff2ff', lampDark: '#2a9cb5', table: '#d8e4ea', tableAlt: '#273b47', tag: '验' },
    },
    dojo: {
      key: 'dojo', name: '忍者道场', sub: '木叶道场 · 灯下', pattern: 'tatami', glyph: '忍',
      bg1: '#241710', bg2: '#352116', floor: '#2c1c12',
      accent: '#ffe3a8', accentRgb: '255,227,168', hot: '#d9462e', hotRgb: '217,70,46', cool: '#e5c88a', coolRgb: '229,200,138',
      bullet: '255,156,96',
      prop: { pillar: '#6b3f24', pillarDark: '#2e1a0e', crate: '#b1793d', crateDark: '#573617', lamp: '#ffcf7a', lampDark: '#d96b2f', table: '#c23b2b', tableAlt: '#f2dfbb', tag: '印' },
    },
    clouds: {
      key: 'clouds', name: '云上神殿', sub: '九重云海 · 星辉', pattern: 'clouds', glyph: '云',
      bg1: '#15143a', bg2: '#261d5c', floor: '#231d55',
      accent: '#ffd88a', accentRgb: '255,216,138', hot: '#ff8fb8', hotRgb: '255,143,184', cool: '#8dcfff', coolRgb: '141,207,255',
      bullet: '255,170,190',
      prop: { pillar: '#6f5fc2', pillarDark: '#2c2563', crate: '#514194', crateDark: '#261f56', lamp: '#ffd88a', lampDark: '#e89a4a', table: '#ff8fb8', tableAlt: '#f3e3c6', tag: '悟' },
    },
    star: {
      key: 'star', name: '星舰甲板', sub: '远航星舰 · 深空', pattern: 'star', glyph: '星',
      bg1: '#050b1c', bg2: '#0c1d3a', floor: '#0a1930',
      accent: '#67e8ff', accentRgb: '103,232,255', hot: '#ff5fa2', hotRgb: '255,95,162', cool: '#ffd36e', coolRgb: '255,211,110',
      bullet: '255,120,170',
      prop: { pillar: '#33557f', pillarDark: '#12233f', crate: '#203a60', crateDark: '#0d1c33', lamp: '#67e8ff', lampDark: '#1e88b8', table: '#ff5fa2', tableAlt: '#1b2e52', tag: '星' },
    },
    dream: {
      key: 'dream', name: '梦境卧室', sub: '晚安之后 · 梦乡', pattern: 'dream', glyph: '梦',
      bg1: '#1a1236', bg2: '#2d1c58', floor: '#2a1b52',
      accent: '#ffe6a3', accentRgb: '255,230,163', hot: '#b799ff', hotRgb: '183,153,255', cool: '#74e1e6', coolRgb: '116,225,230',
      bullet: '205,165,255',
      prop: { pillar: '#5d49a4', pillarDark: '#2a205a', crate: '#41327d', crateDark: '#20184a', lamp: '#ffe6a3', lampDark: '#d6a94a', table: '#b799ff', tableAlt: '#f1e5c9', tag: '安' },
    },
    tide: {
      key: 'tide', name: '深海龙宫', sub: '万米海沟 · 真身祭坛', pattern: 'tide', glyph: '潮',
      bg1: '#041a2d', bg2: '#0a3350', floor: '#0a2c46',
      accent: '#7cf5ff', accentRgb: '124,245,255', hot: '#ff6fa8', hotRgb: '255,111,168', cool: '#ffd678', coolRgb: '255,214,120',
      bullet: '255,115,175',
      prop: { pillar: '#2f7690', pillarDark: '#103649', crate: '#1d526b', crateDark: '#0c2c3c', lamp: '#7cf5ff', lampDark: '#1f97bb', table: '#ff6fa8', tableAlt: '#f3e7cd', tag: '水' },
    },
  };

  const MOBS = {
    snake: {
      key: 'snake', name: '万蛇', sprite: 'assets/mobs/snake.webp', hp: 62, speed: 156, r: 23, dmg: 9, size: 96, behave: 'zigzag', color: '205,155,235',
      spit: { interval: 2.5, windup: 0.42, speed: 220, dmg: 8, range: 540 },
    },
    crow: {
      key: 'crow', name: '乌鸦', sprite: 'assets/mobs/crow.webp', hp: 46, speed: 180, r: 19, dmg: 8, size: 84, behave: 'charger', color: '180,172,225',
      charge: { cool: 2.55, windup: 0.46, speed: 640, dur: 0.36, dmg: 10, range: 430, trackTail: 0.13, width: 42 },
    },
    panda: {
      key: 'panda', name: '熊猫', sprite: 'assets/mobs/panda.webp', hp: 124, speed: 88, r: 30, dmg: 12, size: 116, behave: 'charger', color: '225,225,225',
      charge: { cool: 3.9, windup: 0.78, speed: 490, dur: 0.58, dmg: 15, range: 470, trackTail: 0.26, width: 62 },
    },
    crab: {
      key: 'crab', name: '螃蟹', sprite: 'assets/mobs/crab.webp', hp: 80, speed: 102, r: 26, dmg: 8, size: 96, behave: 'shooter', color: '255,130,95',
      shot: { interval: 1.85, speed: 205, dmg: 8, windup: 0.4, range: 620 },
    },
    shark: {
      key: 'shark', name: '鲨鱼', sprite: 'assets/mobs/shark.webp', hp: 94, speed: 120, r: 28, dmg: 13, size: 106, behave: 'charger', color: '120,195,255',
      charge: { cool: 2.9, windup: 0.58, speed: 610, dur: 0.5, dmg: 14, range: 560, trackTail: 0.2, width: 56 },
    },
  };

  const BOSSES = [
    {
      level: 1, name: '鸽子', title: '压力爆缸', theme: 'roof', mobs: ['crow'], goal: 12, maxAlive: 4, par: 50,
      taunts: ['咕咕试探', '贴脸俯冲', '鸽王展翅'],
      forms: [
        { hp: 205, speed: 118, gap: 1.2, actions: [A('fan', { n: 3, spread: 0.55, speed: 250, windup: 0.58 }), A('dash', { speed: 640, windup: 0.88, dur: 0.5, dmg: 18 })] },
        { hp: 215, speed: 130, gap: 1.1, actions: [A('dash', { speed: 690, windup: 0.76, dur: 0.52 }), A('fan', { n: 5, spread: 0.85, speed: 275, windup: 0.52, bursts: 2, burstDelay: 0.2 }), A('dash', { speed: 690, windup: 0.78, dur: 0.5 })] },
        { hp: 245, speed: 140, gap: 1.0, actions: [A('fan', { n: 7, spread: 1.05, speed: 300, windup: 0.48, bursts: 2, burstDelay: 0.18 }), A('dash', { speed: 740, windup: 0.66, dur: 0.54 }), A('ring', { n: 12, speed: 230, windup: 0.6, offset: 0.2 })] },
      ],
    },
    {
      level: 2, name: '看海', title: '过年的猪', theme: 'sea', mobs: ['crab', 'crow'], goal: 14, maxAlive: 5, par: 60,
      taunts: ['浅滩拍浪', '潮汐回响', '海啸来了'],
      forms: [
        { hp: 230, speed: 112, gap: 1.15, actions: [A('fan', { n: 5, spread: 1.0, speed: 230, windup: 0.66 }), A('slam', { radius: 125, delay: 0.8, dmg: 18 }), A('fan', { n: 5, spread: 1.0, speed: 240, windup: 0.6 })] },
        { hp: 250, speed: 122, gap: 1.08, actions: [A('ring', { n: 14, speed: 210, windup: 0.66, rings: 2, ringDelay: 0.28 }), A('rain', { count: 4, radius: 72, delay: 0.96, interval: 0.2, dmg: 15 }), A('fan', { n: 7, spread: 1.2, speed: 250, windup: 0.56 })] },
        { hp: 275, speed: 132, gap: 0.98, actions: [A('ring', { n: 18, speed: 230, windup: 0.6, rings: 2, ringDelay: 0.25 }), A('rain', { count: 6, radius: 78, delay: 0.92, interval: 0.16, dmg: 16 }), A('slam', { radius: 150, delay: 0.8, dmg: 22 }), A('fan', { n: 9, spread: 1.35, speed: 270, windup: 0.5, bursts: 2 })] },
      ],
    },
    {
      level: 3, name: '奇拉比', title: '本质强剑饭', theme: 'disco', mobs: ['snake', 'crow'], goal: 16, maxAlive: 5, par: 68,
      taunts: ['热身 Freestyle', '电音副歌', '全场高潮'],
      forms: [
        { hp: 260, speed: 128, gap: 1.05, actions: [A('fan', { n: 5, spread: 0.7, speed: 292, windup: 0.46, bursts: 3, burstDelay: 0.16 }), A('dash', { speed: 700, windup: 0.72, dur: 0.5 })] },
        { hp: 280, speed: 138, gap: 0.98, actions: [A('rain', { count: 5, radius: 64, delay: 0.86, interval: 0.14, dmg: 15 }), A('fan', { n: 7, spread: 0.9, speed: 300, windup: 0.45, bursts: 2, burstDelay: 0.16 }), A('ring', { n: 14, speed: 240, windup: 0.58, offset: 0.15 })] },
        { hp: 300, speed: 148, gap: 0.9, actions: [A('spiral', { dur: 2.2, interval: 0.08, arms: 2, speed: 240, windup: 0.6, rot: 0.21 }), A('rain', { count: 6, radius: 68, delay: 0.84, interval: 0.13, dmg: 16 }), A('dash', { speed: 760, windup: 0.62, dur: 0.52 }), A('fan', { n: 9, spread: 1.0, speed: 310, windup: 0.42, bursts: 2 })] },
      ],
    },
    {
      level: 4, name: 'Coke', title: '温顺小猫', theme: 'cafe', mobs: ['panda', 'crow'], goal: 18, maxAlive: 6, par: 80,
      taunts: ['奶猫亮爪', '飞扑连击', '炸毛模式'],
      forms: [
        { hp: 290, speed: 134, gap: 0.94, actions: [A('dash', { speed: 700, windup: 0.74, dur: 0.5 }), A('slam', { radius: 120, delay: 0.68, dmg: 20 }), A('dash', { speed: 720, windup: 0.7, dur: 0.48 })] },
        { hp: 310, speed: 144, gap: 0.88, actions: [A('slam', { radius: 135, delay: 0.66, dmg: 21 }), A('fan', { n: 5, spread: 0.8, speed: 280, windup: 0.46, bursts: 2 }), A('dash', { speed: 760, windup: 0.64, dur: 0.5 })] },
        { hp: 340, speed: 154, gap: 0.8, actions: [A('dash', { speed: 790, windup: 0.58, dur: 0.55 }), A('ring', { n: 14, speed: 250, windup: 0.55, rings: 2, ringDelay: 0.22 }), A('slam', { radius: 150, delay: 0.68, dmg: 23 }), A('fan', { n: 7, spread: 1.0, speed: 300, windup: 0.44, bursts: 2 })] },
      ],
    },
    {
      level: 5, name: '银色', title: '反应的主人', theme: 'silver', mobs: ['crab', 'snake'], goal: 20, maxAlive: 6, par: 94,
      taunts: ['冷光校准', '银月弹幕', '超频失控'],
      forms: [
        { hp: 320, speed: 128, gap: 1.02, actions: [A('ring', { n: 12, speed: 230, windup: 0.6, offset: 0.2 }), A('fan', { n: 5, spread: 0.7, speed: 290, windup: 0.5, bursts: 2 }), A('ring', { n: 16, speed: 240, windup: 0.58 })] },
        { hp: 345, speed: 138, gap: 0.95, actions: [A('spiral', { dur: 2.3, interval: 0.08, arms: 2, speed: 225, windup: 0.6, rot: 0.2 }), A('fan', { n: 7, spread: 0.9, speed: 300, windup: 0.48, bursts: 2 }), A('ring', { n: 18, speed: 245, windup: 0.55, rings: 2, ringDelay: 0.22 })] },
        { hp: 375, speed: 148, gap: 0.86, actions: [A('spiral', { dur: 2.8, interval: 0.07, arms: 3, speed: 220, windup: 0.55, rot: 0.18 }), A('dash', { speed: 760, windup: 0.62, dur: 0.52 }), A('ring', { n: 20, speed: 250, windup: 0.52, rings: 2, ringDelay: 0.22 }), A('fan', { n: 9, spread: 1.1, speed: 310, windup: 0.44 })] },
      ],
    },
    {
      level: 6, name: '世一柱', title: '胡巴出击', theme: 'dojo', mobs: ['panda', 'snake', 'crow'], goal: 22, maxAlive: 6, par: 104,
      taunts: ['结印试探', '体术连打', '柱之力全开'],
      forms: [
        { hp: 350, speed: 132, gap: 1.0, actions: [A('dash', { speed: 720, windup: 0.74, dur: 0.52 }), A('slam', { radius: 130, delay: 0.72, dmg: 21 }), A('fan', { n: 5, spread: 0.8, speed: 285, windup: 0.48 })] },
        { hp: 375, speed: 142, gap: 0.94, actions: [A('dash', { speed: 760, windup: 0.66, dur: 0.52 }), A('slam', { radius: 140, delay: 0.68, dmg: 22 }), A('summon', { count: 2, windup: 0.46 }), A('ring', { n: 14, speed: 240, windup: 0.58 })] },
        { hp: 410, speed: 152, gap: 0.84, actions: [A('dash', { speed: 800, windup: 0.58, dur: 0.58 }), A('slam', { radius: 155, delay: 0.66, dmg: 24 }), A('ring', { n: 18, speed: 250, windup: 0.55, rings: 2, ringDelay: 0.22 }), A('fan', { n: 9, spread: 1.2, speed: 300, windup: 0.42, bursts: 2 })] },
      ],
    },
    {
      level: 7, name: '悟悟', title: '猴王来袭', theme: 'clouds', mobs: ['crow', 'crab', 'shark'], goal: 24, maxAlive: 6, par: 124,
      taunts: ['云上试探', '筋斗突进', '大闹天宫'],
      forms: [
        { hp: 385, speed: 136, gap: 0.98, actions: [A('fan', { n: 5, spread: 0.8, speed: 280, windup: 0.5, bursts: 2 }), A('summon', { count: 2, windup: 0.46 }), A('slam', { radius: 125, delay: 0.75, dmg: 20 })] },
        { hp: 410, speed: 146, gap: 0.9, actions: [A('ring', { n: 16, speed: 235, windup: 0.58, rings: 2, ringDelay: 0.24 }), A('rain', { count: 5, radius: 68, delay: 0.88, interval: 0.16, dmg: 15 }), A('fan', { n: 7, spread: 1.0, speed: 290, windup: 0.46, bursts: 2 })] },
        { hp: 450, speed: 156, gap: 0.82, actions: [A('spiral', { dur: 2.5, interval: 0.078, arms: 2, speed: 230, windup: 0.58, rot: 0.21 }), A('rain', { count: 6, radius: 70, delay: 0.86, interval: 0.14, dmg: 16 }), A('dash', { speed: 760, windup: 0.62, dur: 0.52 }), A('fan', { n: 9, spread: 1.15, speed: 300, windup: 0.44 })] },
      ],
    },
    {
      level: 8, name: '将星', title: '熊心归来', theme: 'star', mobs: ['panda', 'shark', 'crab'], goal: 24, maxAlive: 6, par: 136,
      taunts: ['星图锁定', '轨道轰炸', '超新星'],
      forms: [
        { hp: 420, speed: 136, gap: 0.98, actions: [A('ring', { n: 14, speed: 240, windup: 0.58, offset: 0.15 }), A('rain', { count: 4, radius: 70, delay: 0.9, interval: 0.18, dmg: 15 }), A('fan', { n: 5, spread: 0.75, speed: 300, windup: 0.46 })] },
        { hp: 450, speed: 146, gap: 0.9, actions: [A('rain', { count: 6, radius: 72, delay: 0.86, interval: 0.14, dmg: 16 }), A('ring', { n: 16, speed: 245, windup: 0.55, rings: 2, ringDelay: 0.24 }), A('dash', { speed: 750, windup: 0.64, dur: 0.52 })] },
        { hp: 495, speed: 156, gap: 0.82, actions: [A('ring', { n: 20, speed: 250, windup: 0.52, rings: 3, ringDelay: 0.22 }), A('rain', { count: 7, radius: 74, delay: 0.82, interval: 0.12, dmg: 16 }), A('spiral', { dur: 2.4, interval: 0.075, arms: 3, speed: 225, windup: 0.55, rot: 0.2 }), A('dash', { speed: 780, windup: 0.6, dur: 0.55 })] },
      ],
    },
    {
      level: 9, name: '晚安', title: '韩国皮蛋', theme: 'dream', mobs: ['snake', 'shark', 'crow', 'crab'], goal: 24, maxAlive: 5, par: 124,
      taunts: ['睡前故事', '梦游弹幕', '深度梦魇'],
      forms: [
        { hp: 460, speed: 128, gap: 1.0, actions: [A('ring', { n: 12, speed: 210, windup: 0.65, rings: 2, ringDelay: 0.28, offset: 0.12 }), A('rain', { count: 4, radius: 70, delay: 0.95, interval: 0.18, dmg: 15 }), A('summon', { count: 1, windup: 0.46 })] },
        { hp: 495, speed: 138, gap: 0.92, actions: [A('rain', { count: 6, radius: 74, delay: 0.92, interval: 0.16, dmg: 16 }), A('fan', { n: 7, spread: 1.1, speed: 260, windup: 0.5, bursts: 2 }), A('ring', { n: 16, speed: 225, windup: 0.6, rings: 2, ringDelay: 0.26 })] },
        { hp: 535, speed: 148, gap: 0.84, actions: [A('spiral', { dur: 2.6, interval: 0.08, arms: 3, speed: 215, windup: 0.6, rot: 0.19 }), A('slam', { radius: 145, delay: 0.72, dmg: 22 }), A('ring', { n: 18, speed: 235, windup: 0.58, rings: 2, ringDelay: 0.24 }), A('rain', { count: 6, radius: 70, delay: 0.88, interval: 0.14, dmg: 16 })] },
      ],
    },
    {
      level: 10, name: '水姐', title: '深海舞者', theme: 'tide', mobs: ['snake', 'crow', 'panda', 'crab', 'shark'], goal: 28, maxAlive: 6, par: 178,
      taunts: ['水波试探', '潮汐双打', '绝对力量', '怒海狂笑', '真身降临'],
      forms: [
        { hp: 420, speed: 138, gap: 1.0, actions: [A('fan', { n: 7, spread: 1.0, speed: 290, windup: 0.48, bursts: 2 }), A('dash', { speed: 740, windup: 0.68, dur: 0.52 }), A('ring', { n: 14, speed: 235, windup: 0.56, rings: 2, ringDelay: 0.22 })] },
        { hp: 455, speed: 146, gap: 0.95, actions: [A('slam', { radius: 140, delay: 0.7, dmg: 22 }), A('dash', { speed: 780, windup: 0.62, dur: 0.54 }), A('fan', { n: 7, spread: 0.9, speed: 300, windup: 0.44, bursts: 3, burstDelay: 0.16 })] },
        { hp: 500, speed: 154, gap: 0.9, actions: [A('slam', { radius: 155, delay: 0.66, dmg: 24 }), A('dash', { speed: 790, windup: 0.6, dur: 0.55 }), A('ring', { n: 18, speed: 250, windup: 0.52, rings: 2, ringDelay: 0.22 }), A('rain', { count: 5, radius: 70, delay: 0.86, interval: 0.15, dmg: 16 })] },
        { hp: 550, speed: 162, gap: 0.85, actions: [A('spiral', { dur: 2.6, interval: 0.075, arms: 3, speed: 230, windup: 0.55, rot: 0.18 }), A('rain', { count: 6, radius: 72, delay: 0.84, interval: 0.14, dmg: 16 }), A('ring', { n: 20, speed: 255, windup: 0.5, rings: 2, ringDelay: 0.2 }), A('fan', { n: 9, spread: 1.15, speed: 310, windup: 0.42, bursts: 2 })] },
        { hp: 640, speed: 170, gap: 0.76, actions: [A('fan', { n: 9, spread: 1.2, speed: 320, windup: 0.42, bursts: 2, burstDelay: 0.15 }), A('spiral', { dur: 2.8, interval: 0.07, arms: 3, speed: 240, windup: 0.5, rot: 0.2 }), A('dash', { speed: 820, windup: 0.54, dur: 0.58 }), A('ring', { n: 22, speed: 260, windup: 0.48, rings: 3, ringDelay: 0.2 }), A('rain', { count: 7, radius: 74, delay: 0.82, interval: 0.12, dmg: 16 }), A('slam', { radius: 160, delay: 0.64, dmg: 25 })] },
      ],
    },
  ];

  const OBSTACLES = [
    [
      { x: 330, y: 350, r: 62, type: 'crate' }, { x: 1270, y: 350, r: 62, type: 'crate' }, { x: 330, y: 670, r: 56, type: 'crate' }, { x: 1270, y: 670, r: 56, type: 'crate' }, { x: 560, y: 300, r: 44, type: 'lamp' }, { x: 1040, y: 300, r: 44, type: 'lamp' },
    ],
    [
      { x: 300, y: 300, r: 58, type: 'pillar' }, { x: 1300, y: 300, r: 58, type: 'pillar' }, { x: 260, y: 690, r: 50, type: 'crate' }, { x: 1340, y: 690, r: 50, type: 'crate' }, { x: 560, y: 560, r: 44, type: 'lamp' }, { x: 1040, y: 560, r: 44, type: 'lamp' },
    ],
    [
      { x: 350, y: 300, r: 46, type: 'lamp' }, { x: 1250, y: 300, r: 46, type: 'lamp' }, { x: 800, y: 250, r: 46, type: 'lamp' }, { x: 360, y: 680, r: 54, type: 'pillar' }, { x: 1240, y: 680, r: 54, type: 'pillar' }, { x: 620, y: 600, r: 40, type: 'table' }, { x: 980, y: 600, r: 40, type: 'table' },
    ],
    [
      { x: 360, y: 320, r: 58, type: 'table' }, { x: 1240, y: 320, r: 58, type: 'table' }, { x: 280, y: 640, r: 50, type: 'crate' }, { x: 1320, y: 640, r: 50, type: 'crate' }, { x: 600, y: 560, r: 46, type: 'table' }, { x: 1000, y: 560, r: 46, type: 'table' },
    ],
    [
      { x: 300, y: 360, r: 62, type: 'pillar' }, { x: 1300, y: 360, r: 62, type: 'pillar' }, { x: 520, y: 300, r: 44, type: 'lamp' }, { x: 1080, y: 300, r: 44, type: 'lamp' }, { x: 300, y: 700, r: 52, type: 'crate' }, { x: 1300, y: 700, r: 52, type: 'crate' }, { x: 800, y: 690, r: 44, type: 'lamp' },
    ],
    [
      { x: 360, y: 300, r: 56, type: 'pillar' }, { x: 1240, y: 300, r: 56, type: 'pillar' }, { x: 360, y: 690, r: 56, type: 'pillar' }, { x: 1240, y: 690, r: 56, type: 'pillar' }, { x: 620, y: 540, r: 42, type: 'crate' }, { x: 980, y: 540, r: 42, type: 'crate' },
    ],
    [
      { x: 280, y: 430, r: 48, type: 'lamp' }, { x: 1320, y: 430, r: 48, type: 'lamp' }, { x: 520, y: 300, r: 52, type: 'pillar' }, { x: 1080, y: 300, r: 52, type: 'pillar' }, { x: 520, y: 640, r: 52, type: 'pillar' }, { x: 1080, y: 640, r: 52, type: 'pillar' },
    ],
    [
      { x: 340, y: 300, r: 58, type: 'pillar' }, { x: 1260, y: 300, r: 58, type: 'pillar' }, { x: 260, y: 620, r: 46, type: 'lamp' }, { x: 1340, y: 620, r: 46, type: 'lamp' }, { x: 640, y: 540, r: 42, type: 'crate' }, { x: 960, y: 540, r: 42, type: 'crate' }, { x: 800, y: 700, r: 42, type: 'lamp' },
    ],
    [
      { x: 300, y: 360, r: 52, type: 'table' }, { x: 1300, y: 360, r: 52, type: 'table' }, { x: 560, y: 300, r: 44, type: 'lamp' }, { x: 1040, y: 300, r: 44, type: 'lamp' }, { x: 320, y: 680, r: 50, type: 'crate' }, { x: 1280, y: 680, r: 50, type: 'crate' }, { x: 600, y: 610, r: 46, type: 'table' }, { x: 1000, y: 610, r: 46, type: 'table' },
    ],
    [
      { x: 280, y: 330, r: 58, type: 'pillar' }, { x: 1320, y: 330, r: 58, type: 'pillar' }, { x: 280, y: 680, r: 58, type: 'pillar' }, { x: 1320, y: 680, r: 58, type: 'pillar' }, { x: 560, y: 300, r: 44, type: 'lamp' }, { x: 1040, y: 300, r: 44, type: 'lamp' }, { x: 560, y: 620, r: 44, type: 'table' }, { x: 1040, y: 620, r: 44, type: 'table' },
    ],
  ];

  const POSTS = [
    { x: 34, y: 150, side: 0 }, { x: 34, y: 500, side: 1 }, { x: 34, y: 850, side: 0 },
    { x: 1566, y: 150, side: 1 }, { x: 1566, y: 500, side: 0 }, { x: 1566, y: 850, side: 1 },
    { x: 220, y: 28, side: 1 }, { x: 800, y: 28, side: 0 }, { x: 1380, y: 28, side: 1 },
    { x: 220, y: 972, side: 0 }, { x: 800, y: 972, side: 1 }, { x: 1380, y: 972, side: 0 },
  ];

  window.BUDO_DATA = { DEFAULTS, THEMES, MOBS, BOSSES, OBSTACLES, POSTS };
})();
