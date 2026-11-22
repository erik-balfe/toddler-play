// Animal roster for learning tasks and photo cutouts (v0.4).
// size: 'L' | 'M' | 'S'. color is the dominant toddler-visible colour, or null if mixed/unclear.
// fly/swim are the honest v0.4 teaching flags (ducks swim but are not fly-targets).

const C = (id, kind, color, size, swim, fly, voice) => ({ id, kind, color, size, swim: !!swim, fly: !!fly, voice: voice || kind });

export const ANIMALS = [
  C('cat_ginger', 'cat', 'ginger', 'M', 0, 0, 'cat'),
  C('cat_white', 'cat', 'white', 'M', 0, 0, 'cat'),
  C('cat_black', 'cat', 'black', 'M', 0, 0, 'cat'),
  C('cat_gray', 'cat', 'gray', 'M', 0, 0, 'cat'),
  C('cat_tabby', 'cat', 'brown', 'M', 0, 0, 'cat'),
  C('cat_calico', 'cat', null, 'M', 0, 0, 'cat'),
  C('cat_siamese', 'cat', null, 'M', 0, 0, 'cat'),
  C('cat_tuxedo', 'cat', null, 'M', 0, 0, 'cat'),
  C('kitten', 'cat', 'ginger', 'S', 0, 0, 'cat'),
  C('dog_light', 'dog', 'white', 'M', 0, 0, 'dog'),
  C('dog_dark', 'dog', 'brown', 'M', 0, 0, 'dog'),
  C('dog_black', 'dog', 'black', 'M', 0, 0, 'dog'),
  C('dog_spotted', 'dog', null, 'M', 0, 0, 'dog'),
  C('dog_red', 'dog', 'ginger', 'M', 0, 0, 'dog'),
  C('puppy', 'dog', 'white', 'S', 0, 0, 'dog'),
  C('cow', 'cow', 'white', 'L', 0, 0, 'cow'),
  C('horse', 'horse', 'brown', 'L', 0, 0, 'horse'),
  C('sheep', 'sheep', 'white', 'M', 0, 0, 'sheep'),
  C('goat', 'goat', 'white', 'M', 0, 0, 'goat'),
  C('pig', 'pig', null, 'M', 0, 0, 'pig'),
  C('chick', 'chick', 'yellow', 'S', 0, 0, 'chick'),
  C('duck', 'duck', 'white', 'M', 1, 0, 'duck'),
  C('goose', 'goose', 'white', 'M', 1, 0, 'goose'),
  C('swan', 'swan', 'white', 'M', 1, 0, 'swan'),
  C('rooster', 'rooster', 'red', 'M', 0, 0, 'rooster'),
  C('sparrow', 'bird', 'brown', 'S', 0, 1, 'bird'),
  C('pigeon', 'bird', 'gray', 'M', 0, 1, 'bird'),
  C('owl', 'owl', 'brown', 'M', 0, 1, 'owl'),
  C('parrot_red', 'parrot', 'red', 'M', 0, 1, 'parrot'),
  C('parrot_blue', 'parrot', 'blue', 'M', 0, 1, 'parrot'),
  C('parrot_green', 'parrot', 'green', 'M', 0, 1, 'parrot'),
  C('bee', 'bee', 'yellow', 'S', 0, 1, 'bee'),
  C('butterfly', 'butterfly', null, 'S', 0, 1, 'butterfly'),
  C('ladybug', 'ladybug', 'red', 'S', 0, 1, 'ladybug'),
  C('mouse', 'mouse', 'gray', 'S', 0, 0, 'mouse'),
  C('rabbit', 'rabbit', 'white', 'S', 0, 0, 'rabbit'),
  C('frog', 'frog', 'green', 'S', 1, 0, 'frog'),
  C('turtle', 'turtle', 'green', 'M', 1, 0, 'turtle'),
  C('fish', 'fish', 'ginger', 'S', 1, 0, 'fish'),
  C('fish_blue', 'fish', 'blue', 'S', 1, 0, 'fish'),
  C('fish_yellow', 'fish', 'yellow', 'S', 1, 0, 'fish'),
  C('dolphin', 'dolphin', 'gray', 'L', 1, 0, 'dolphin'),
  C('penguin', 'penguin', null, 'M', 1, 0, 'penguin'),
  C('fox', 'fox', 'ginger', 'M', 0, 0, 'fox'),
  C('lion', 'lion', 'ginger', 'L', 0, 0, 'lion'),
  C('lynx', 'lynx', 'gray', 'M', 0, 0, 'lynx'),
  C('tiger', 'tiger', 'ginger', 'L', 0, 0, 'tiger'),
  C('monkey', 'monkey', 'brown', 'M', 0, 0, 'monkey'),
  C('giraffe', 'giraffe', 'yellow', 'L', 0, 0, 'giraffe'),
  C('zebra', 'zebra', null, 'L', 0, 0, 'zebra'),
  C('hippo', 'hippo', 'gray', 'L', 1, 0, 'hippo'),
  C('elephant', 'elephant', 'gray', 'L', 0, 0, 'elephant'),
];

export const BY_ID = {};
export const BY_KIND = {};
for (const a of ANIMALS) {
  BY_ID[a.id] = a;
  (BY_KIND[a.kind] || (BY_KIND[a.kind] = [])).push(a);
}

export const KINDS = Object.keys(BY_KIND);

// v0.3 sandbox names → photo ids (when a name has several skins we pick among them).
export const SANDBOX_SKINS = {
  cat: BY_KIND.cat.map((a) => a.id),
  dog: BY_KIND.dog.map((a) => a.id),
  bird: ['sparrow', 'pigeon'],
  parrot: BY_KIND.parrot.map((a) => a.id),
  fish: BY_KIND.fish.map((a) => a.id),
  owl: ['owl'], cow: ['cow'], duck: ['duck'], sheep: ['sheep'], pig: ['pig'],
  horse: ['horse'], rooster: ['rooster'], frog: ['frog'], fox: ['fox'],
  rabbit: ['rabbit'], bee: ['bee'], butterfly: ['butterfly'], elephant: ['elephant'],
  giraffe: ['giraffe'], lion: ['lion'], monkey: ['monkey'], goat: ['goat'],
  chick: ['chick'], goose: ['goose'], penguin: ['penguin'], zebra: ['zebra'],
  hippo: ['hippo'], swan: ['swan'], mouse: ['mouse'], tiger: ['tiger'],
  turtle: ['turtle'], dolphin: ['dolphin'], ladybug: ['ladybug'],
};

export const NAMES = {
  cat: { nom: 'котик', acc: 'котика', pl: 'котиков' },
  dog: { nom: 'собака', acc: 'собаку', pl: 'собак' },
  bird: { nom: 'птичка', acc: 'птичку', pl: 'птичек' },
  elephant: { nom: 'слон', acc: 'слона', pl: 'слонов' },
  mouse: { nom: 'мышка', acc: 'мышку', pl: 'мышек' },
  fish: { nom: 'рыбка', acc: 'рыбку', pl: 'рыбок' },
  frog: { nom: 'лягушка', acc: 'лягушку', pl: 'лягушек' },
  cow: { nom: 'корова', acc: 'корову', pl: 'коров' },
  horse: { nom: 'лошадка', acc: 'лошадку', pl: 'лошадок' },
  sheep: { nom: 'овечка', acc: 'овечку', pl: 'овечек' },
  pig: { nom: 'свинка', acc: 'свинку', pl: 'свинок' },
  chick: { nom: 'цыплёнок', acc: 'цыплёнка', pl: 'цыплят' },
  duck: { nom: 'утка', acc: 'утку', pl: 'уток' },
  goose: { nom: 'гусь', acc: 'гуся', pl: 'гусей' },
  swan: { nom: 'лебедь', acc: 'лебедя', pl: 'лебедей' },
  bee: { nom: 'пчёлка', acc: 'пчёлку', pl: 'пчёлок' },
  butterfly: { nom: 'бабочка', acc: 'бабочку', pl: 'бабочек' },
  fox: { nom: 'лисичка', acc: 'лисичку', pl: 'лисичек' },
  lion: { nom: 'лев', acc: 'льва', pl: 'львов' },
  lynx: { nom: 'рысь', acc: 'рысь', pl: 'рысей' },
  monkey: { nom: 'обезьянка', acc: 'обезьянку', pl: 'обезьянок' },
  giraffe: { nom: 'жираф', acc: 'жирафа', pl: 'жирафов' },
  zebra: { nom: 'зебра', acc: 'зебру', pl: 'зебр' },
  hippo: { nom: 'бегемот', acc: 'бегемота', pl: 'бегемотов' },
  turtle: { nom: 'черепаха', acc: 'черепаху', pl: 'черепах' },
  rooster: { nom: 'петушок', acc: 'петушка', pl: 'петушков' },
  parrot: { nom: 'попугай', acc: 'попугая', pl: 'попугаев' },
  ladybug: { nom: 'божья коровка', acc: 'божью коровку', pl: 'божьих коровок' },
  rabbit: { nom: 'зайчик', acc: 'зайчика', pl: 'зайчиков' },
  dolphin: { nom: 'дельфин', acc: 'дельфина', pl: 'дельфинов' },
  owl: { nom: 'сова', acc: 'сову', pl: 'сов' },
  penguin: { nom: 'пингвин', acc: 'пингвина', pl: 'пингвинов' },
  tiger: { nom: 'тигр', acc: 'тигра', pl: 'тигров' },
  goat: { nom: 'коза', acc: 'козу', pl: 'коз' },
};

export const COLORS = {
  red: { nom: 'красный', hex: '#e23b3b' },
  yellow: { nom: 'жёлтый', hex: '#f5c400' },
  blue: { nom: 'синий', hex: '#2a7de1' },
  green: { nom: 'зелёный', hex: '#3bb85a' },
  white: { nom: 'белый', hex: '#f4f4f4' },
  black: { nom: 'чёрный', hex: '#222' },
  ginger: { nom: 'рыжий', hex: '#e07a20' },
  gray: { nom: 'серый', hex: '#8a8f98' },
  brown: { nom: 'коричневый', hex: '#8a4f24' },
};

export const kindName = (k) => NAMES[k] || { nom: k, acc: k, pl: k };
export const byId = (id) => BY_ID[id];
export const ofKind = (k) => (BY_KIND[k] || []).slice();
export const idsOfKind = (k) => ofKind(k).map((a) => a.id);

export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function byColor(color) { return ANIMALS.filter((a) => a.color === color); }
export function bySize(size) { return ANIMALS.filter((a) => a.size === size); }
export function flyers() { return ANIMALS.filter((a) => a.fly); }
export function swimmers() { return ANIMALS.filter((a) => a.swim); }
export function notFly() { return ANIMALS.filter((a) => !a.fly); }
export function notSwim() { return ANIMALS.filter((a) => !a.swim); }

// "Far" distractors for show: different kind and very different look/size.
const FAR = {
  cat: ['elephant', 'fish', 'horse', 'frog', 'duck', 'penguin'],
  dog: ['mouse', 'chick', 'elephant', 'fish', 'frog', 'swan'],
  bird: ['cow', 'dog', 'elephant', 'pig', 'horse'],
  elephant: ['chick', 'mouse', 'ladybug', 'sparrow', 'kitten'],
  mouse: ['elephant', 'horse', 'cow', 'giraffe', 'hippo'],
  fish: ['cat', 'dog', 'horse', 'elephant', 'rooster'],
  frog: ['dog', 'cat', 'horse', 'elephant', 'sheep'],
  pig: ['giraffe', 'sparrow', 'fish', 'elephant'],
  horse: ['mouse', 'chick', 'fish', 'ladybug'],
  chick: ['horse', 'elephant', 'cow', 'dog'],
  sheep: ['fish', 'elephant', 'frog', 'sparrow'],
  fox: ['elephant', 'fish', 'swan', 'frog'],
  monkey: ['fish', 'elephant', 'swan', 'chick'],
  tiger: ['chick', 'fish', 'duck', 'sheep'],
  cow: ['mouse', 'sparrow', 'fish', 'ladybug'],
  lion: ['chick', 'mouse', 'duck', 'fish'],
};
const NEAR = {
  cat: ['lynx', 'fox', 'tiger', 'dog'],
  dog: ['fox', 'cat', 'wolf', 'pig'],
  bird: ['owl', 'parrot', 'chick'],
  fox: ['cat', 'dog', 'lynx'],
  tiger: ['lynx', 'lion', 'cat'],
  lynx: ['cat', 'tiger', 'fox'],
  lion: ['tiger', 'cat'],
  horse: ['cow', 'goat', 'zebra'],
  cow: ['horse', 'goat'],
  sheep: ['goat', 'dog'],
  chick: ['duck', 'sparrow'],
  duck: ['goose', 'swan', 'chick'],
  pig: ['dog', 'goat'],
  monkey: ['cat', 'dog'],
};

export function farKinds(kind) { return (FAR[kind] || ['elephant', 'mouse', 'fish']).filter((k) => k !== kind && BY_KIND[k]); }
export function nearKinds(kind) { return (NEAR[kind] || farKinds(kind)).filter((k) => k !== kind && BY_KIND[k]); }

export function pickId(kind, avoid = []) {
  const pool = ofKind(kind).filter((a) => avoid.indexOf(a.id) < 0);
  return (pool.length ? pick(pool) : pick(ofKind(kind) || ANIMALS)).id;
}
