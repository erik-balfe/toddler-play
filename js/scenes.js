// Scene definitions: pure data. Positions are % of the stage (centre of the item), sizes in vmin.
// pool      animals that can appear (a random subset is picked on every visit, so scenes vary)
// medium    'land' animals stand on the ground and fall when dropped from the sky; 'water'/'air' animals float where you leave them
// zone      y (%) where the ground/water starts: a background tap above it spawns a sky thing, below it a ground thing
// weather   what lots of taps bring: rain (then a rainbow), snow, bubbles, sparkle
// spawnSky / spawnGround   what a tap on the background makes (cycled): drifters (cloud, balloon, bird, butterfly, bee, fish, bubble,
//           snowflake, sparkle, bat, parrot, hotair) or things that grow from the ground (flower, mushroom, tree, bigleaf, snowman, snowpine, lilypad, reed, animal:<name>)
const HILL = (y, c, d = 'M0 40 Q25 5 55 30 T100 20 V100 H0Z') => ({ y, c, d });
const cloud = (y = [3, 20], dur = [45, 70], size = [16, 25]) => ({ type: 'cross', art: 'cloud', voice: 'cloud', size, dur, y });
const balloon = () => ({ type: 'rise', art: 'balloon', voice: 'balloon', size: [14, 18], dur: [14, 20], hue: true });
const fly = (a, y = [6, 40], size = [10, 13], dur = [14, 22], extra = {}) => ({ type: 'cross', art: 'animal:' + a, voice: a, size, dur, y, wavy: true, ...extra });
const bubble = (size = [8, 14]) => ({ type: 'rise', art: 'bubble', voice: 'bubble', size, dur: [9, 15], sway: true });
const flake = () => ({ type: 'fall', art: 'snowflake', voice: 'snowflake', size: [7, 11], dur: [12, 20] });
const glow = () => ({ type: 'cross', art: 'sparkle', voice: 'sparkle', size: [4, 7], dur: [16, 26], y: [20, 75], wavy: true });
const flower = (x, y = 92, s = 12) => ({ prop: 'flower', x, y, s, tap: 'flower', hue: true });
const sun = (x, y, s) => ({ prop: 'sun', x, y, s, tap: 'sun' });

export const SCENES = [
  { id: 'farm', sky: ['#7fcfff', '#e4f6ff'], medium: 'land', zone: 38, weather: 'rain',
    hills: [HILL(38, '#9bdc73'), HILL(54, '#7fcb5a', 'M0 30 Q30 0 60 22 T100 12 V100 H0Z')],
    deco: [{ prop: 'barn', x: 17, y: 43, s: 36 }, { prop: 'fence', x: 80, y: 47, s: 46 }, sun(84, 11, 22), { prop: 'tractor', x: 15, y: 92, s: 20, tap: 'tractor' },
      flower(33), flower(67), flower(88)],
    drifters: [cloud(), cloud([4, 22], [55, 80], [14, 22]), balloon()],
    pool: ['cow', 'pig', 'sheep', 'horse', 'rooster', 'duck', 'cat', 'dog', 'goat', 'chick', 'donkey', 'goose'],
    spawnSky: ['cloud', 'balloon', 'bird', 'sparkle'], spawnGround: ['flower', 'animal:chick', 'flower', 'mushroom'] },
  { id: 'forest', sky: ['#c3ead0', '#f1fbe9'], medium: 'land', zone: 36, weather: 'rain',
    hills: [HILL(36, '#6fc178', 'M0 30 Q20 0 45 25 T100 10 V100 H0Z'), HILL(52, '#4fae63', 'M0 20 Q30 0 65 24 T100 18 V100 H0Z')],
    deco: [{ prop: 'pine', x: 12, y: 36, s: 40, tap: 'tree' }, { prop: 'pine', x: 88, y: 38, s: 38, tap: 'tree' }, { prop: 'pine', x: 32, y: 34, s: 26, tap: 'tree' }, { prop: 'pine', x: 70, y: 33, s: 24, tap: 'tree' },
      sun(52, 9, 17), { prop: 'mushroom', x: 25, y: 92, s: 12, tap: 'mushroom' }, { prop: 'mushroom', x: 75, y: 92, s: 14, tap: 'mushroom' }],
    drifters: [fly('butterfly', [8, 40], [10, 14], [18, 28]), balloon(), fly('bird', [4, 28])],
    pool: ['bear', 'owl', 'fox', 'rabbit', 'squirrel', 'hedgehog', 'bird', 'deer', 'wolf', 'mouse', 'crow'],
    spawnSky: ['bird', 'butterfly', 'cloud', 'balloon'], spawnGround: ['mushroom', 'flower', 'tree', 'animal:hedgehog'] },
  { id: 'ocean', sky: ['#8be0ff', '#1b6fb8'], medium: 'water', zone: 0, weather: 'bubbles',
    hills: [HILL(88, '#f3dcc0', 'M0 40 Q25 0 50 30 T100 10 V100 H0Z')],
    deco: [{ prop: 'seaweed', x: 7, y: 80, s: 26, tap: 'bubble' }, { prop: 'coral', x: 93, y: 82, s: 24, tap: 'star' }, { prop: 'seaweed', x: 85, y: 88, s: 16, tap: 'bubble' }],
    drifters: [bubble(), bubble([7, 12]), bubble([9, 15]), fly('fish', [10, 70], [10, 14], [14, 22], { hue: true })],
    pool: ['whale', 'dolphin', 'crab', 'octopus', 'turtle', 'starfish', 'fish', 'fish', 'fish', 'seal'],
    spawnSky: ['fish', 'bubble', 'sparkle', 'fish', 'animal:starfish'], spawnGround: ['fish', 'bubble', 'animal:crab', 'sparkle'] },
  { id: 'garden', sky: ['#a6e1ff', '#fff5d6'], medium: 'land', zone: 40, weather: 'rain',
    hills: [HILL(40, '#a4e07a', 'M0 20 Q30 0 60 25 T100 15 V100 H0Z'), HILL(58, '#82d058', 'M0 30 Q35 0 70 22 T100 20 V100 H0Z')],
    deco: [{ prop: 'rainbow', x: 50, y: 22, s: 58, tap: 'rainbow' }, sun(88, 8, 17), ...[14, 28, 72, 86].map((x, i) => flower(x, 92, 12 + (i % 2) * 2))],
    drifters: [fly('butterfly', [10, 60], [10, 14], [16, 26], { hue: true }), fly('bee', [10, 60], [9, 12], [12, 20]), balloon(), cloud([3, 14], [55, 80], [14, 22])],
    pool: ['frog', 'duck', 'ladybug', 'butterfly', 'bee', 'snail', 'bird', 'rabbit', 'mouse', 'cricket'],
    spawnSky: ['butterfly', 'bee', 'cloud', 'balloon'], spawnGround: ['flower', 'animal:ladybug', 'mushroom', 'flower'] },
  { id: 'safari', sky: ['#ffd98a', '#fff3d0'], medium: 'land', zone: 40, weather: 'rain',
    hills: [HILL(40, '#eec06e', 'M0 40 Q30 5 60 28 T100 22 V100 H0Z'), HILL(56, '#dba04a', 'M0 25 Q30 0 70 20 T100 14 V100 H0Z')],
    deco: [sun(78, 14, 28), { prop: 'acacia', x: 13, y: 41, s: 40, tap: 'tree' }, { prop: 'acacia', x: 90, y: 45, s: 32, tap: 'tree' }, flower(30), flower(70)],
    drifters: [cloud([3, 18], [50, 75]), balloon(), fly('parrot', [6, 30])],
    pool: ['elephant', 'giraffe', 'lion', 'zebra', 'hippo', 'monkey'], extras: ['bird', 'butterfly', 'eagle'],
    spawnSky: ['cloud', 'balloon', 'bird', 'sparkle'], spawnGround: ['flower', 'tree', 'animal:mouse', 'flower'] },
  { id: 'jungle', sky: ['#b9f0a8', '#effbd0'], medium: 'land', zone: 36, weather: 'rain',
    hills: [HILL(36, '#3fae5a', 'M0 30 Q25 0 55 24 T100 12 V100 H0Z'), HILL(54, '#2f9a4d', 'M0 25 Q35 0 70 22 T100 16 V100 H0Z')],
    deco: [{ prop: 'palm', x: 10, y: 38, s: 44, tap: 'palm' }, { prop: 'palm', x: 90, y: 40, s: 40, tap: 'palm' }, { prop: 'bigleaf', x: 30, y: 36, s: 24, tap: 'leaf' }, { prop: 'bigleaf', x: 70, y: 36, s: 22, tap: 'leaf' },
      sun(50, 8, 15), { prop: 'bigleaf', x: 20, y: 92, s: 16, tap: 'leaf' }, { prop: 'bigleaf', x: 82, y: 92, s: 18, tap: 'leaf' }],
    drifters: [fly('butterfly', [8, 44], [10, 14], [16, 26], { hue: true }), fly('parrot', [6, 30]), fly('toucan', [8, 34], [11, 14]), balloon()],
    pool: ['monkey', 'parrot', 'tiger', 'toucan', 'panda', 'koala'], extras: ['butterfly', 'bird', 'bee'],
    spawnSky: ['parrot', 'butterfly', 'toucan', 'cloud'], spawnGround: ['bigleaf', 'flower', 'mushroom', 'animal:monkey'] },
  { id: 'arctic', sky: ['#bfe3ff', '#f2fbff'], medium: 'land', zone: 40, weather: 'snow',
    hills: [HILL(40, '#ffffff', 'M0 40 Q30 5 60 28 T100 20 V100 H0Z'), HILL(58, '#e6f3ff', 'M0 25 Q30 0 70 22 T100 12 V100 H0Z')],
    deco: [{ prop: 'igloo', x: 80, y: 46, s: 34, tap: 'igloo' }, { prop: 'iceberg', x: 18, y: 40, s: 38, tap: 'mountain' }, { prop: 'snowpine', x: 94, y: 42, s: 24, tap: 'tree' }, { prop: 'snowpine', x: 5, y: 44, s: 20, tap: 'tree' },
      { prop: 'snowman', x: 50, y: 88, s: 22, tap: 'snowman' }, { prop: 'sun', x: 62, y: 11, s: 18, tap: 'sun' }],
    drifters: [flake(), flake(), cloud([3, 16], [55, 80], [14, 22]), balloon()],
    pool: ['penguin', 'penguin', 'polarbear', 'seal', 'wolf', 'deer', 'rabbit', 'fox'],
    spawnSky: ['snowflake', 'cloud', 'sparkle', 'balloon'], spawnGround: ['snowman', 'snowpine', 'animal:penguin', 'snowflake'] },
  { id: 'pond', sky: ['#9fe3ff', '#eafbe9'], medium: 'land', zone: 36, weather: 'rain',
    hills: [HILL(36, '#8fd37a', 'M0 30 Q25 4 55 26 T100 16 V100 H0Z'), HILL(52, '#58c4e8', 'M0 14 Q30 0 62 12 T100 8 V100 H0Z')],
    deco: [{ prop: 'reed', x: 8, y: 44, s: 28, tap: 'reed' }, { prop: 'reed', x: 92, y: 46, s: 26, tap: 'reed' }, sun(75, 10, 20),
      { prop: 'lilypad', x: 32, y: 91, s: 20, tap: 'lily' }, { prop: 'lilypad', x: 72, y: 90, s: 17, tap: 'lily' }, { prop: 'lilypad', x: 52, y: 95, s: 13, tap: 'lily' }],
    drifters: [fly('butterfly', [8, 40], [10, 14], [18, 28], { hue: true }), cloud(), fly('bird', [4, 28]), balloon()],
    pool: ['frog', 'duck', 'swan', 'goose', 'turtle', 'crocodile', 'fish', 'ladybug'], extras: ['butterfly', 'bee'],
    spawnSky: ['butterfly', 'cloud', 'bird', 'balloon'], spawnGround: ['lilypad', 'reed', 'animal:frog', 'flower'] },
  { id: 'sky', sky: ['#6cc4ff', '#dff4ff'], medium: 'air', zone: 100, weather: 'sparkle',
    hills: [HILL(80, '#ffffff', 'M0 40 Q10 10 22 30 Q34 0 48 28 Q62 2 76 28 Q90 8 100 30 V100 H0Z')],
    deco: [{ prop: 'rainbow', x: 50, y: 30, s: 70, tap: 'rainbow' }, sun(14, 10, 22), { prop: 'hotair', x: 84, y: 22, s: 22, tap: 'hotair' }],
    drifters: [cloud([3, 60], [40, 70], [18, 28]), cloud([10, 70], [50, 80], [14, 22]), balloon(), fly('butterfly', [10, 70], [10, 14], [16, 26], { hue: true })],
    pool: ['bird', 'eagle', 'parrot', 'butterfly', 'bee', 'toucan', 'flamingo', 'swan', 'crow', 'owl'],
    spawnSky: ['cloud', 'balloon', 'sparkle', 'bird', 'hotair'], spawnGround: ['cloud', 'balloon', 'sparkle', 'butterfly'] },
  { id: 'night', sky: ['#1d2a5e', '#4a4f98'], medium: 'land', zone: 40, weather: 'sparkle', tod: 'night',
    hills: [HILL(40, '#2c4a7a', 'M0 40 Q30 5 60 28 T100 20 V100 H0Z'), HILL(56, '#23406c', 'M0 25 Q30 0 70 20 T100 14 V100 H0Z')],
    deco: [{ prop: 'moon', x: 76, y: 15, s: 26, tap: 'moon' }, { prop: 'house', x: 16, y: 44, s: 30, tap: 'house' }, { prop: 'pine', x: 92, y: 42, s: 30, tap: 'tree', dim: true }, { prop: 'pine', x: 36, y: 38, s: 20, tap: 'tree', dim: true },
      { prop: 'mushroom', x: 30, y: 93, s: 12, tap: 'mushroom' }, { prop: 'mushroom', x: 78, y: 93, s: 12, tap: 'mushroom' }],
    drifters: [glow(), glow(), glow(), fly('bat', [10, 40], [10, 13], [14, 22])],
    pool: ['owl', 'fox', 'hedgehog', 'rabbit', 'wolf', 'mouse', 'bat', 'cricket', 'deer'],
    spawnSky: ['sparkle', 'bat', 'cloud', 'balloon'], spawnGround: ['mushroom', 'animal:cricket', 'flower', 'sparkle'] },
];
