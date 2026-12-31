// Christmas Dash: every name and every line of the story, in one place.
// Nora gets to name things: change any of these and they change everywhere.
export const NAMES = {
  game: 'Christmas Dash',
  // the three towns, named by Nora (Dec 5 2026)
  towns: ['Candy Cane Corner', 'Sugar Plum Village', 'Gingerbread City'],
  townKind: ['by the sea', 'in the mountains', 'in the country'],
  pole: 'The North Pole',
  // the elves who join Santa's crew when he's had enough milk and cookies
  elves: ['Squeaky', 'Hush', 'Fixit', 'Snooze'],
  // Nora's own elf, who rides along on the dashboard
  elfy: 'Elfy',
  mrsClaus: 'Mrs. Claus',
  // Mrs. Claus's secret sled run on New Year's Eve
  midnight: 'Midnight Run',
  // the children on Santa's list, town by town
  kids: [
    ['Mia', 'Leo', 'Ava & Sam', 'Nico', 'Ruby'],
    ['Theo', 'Ella', 'Max', 'Zoe', 'Finn'],
    ['Lily', 'Omar', 'June', 'Hugo', 'Rosie'],
  ],
  buns: 'The Georgia Buns',
  // the reindeer (from the 1823 poem). The first four start the night with
  // Santa; the storm scatters the other four, one in each town and one in the storm.
  reindeer: ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donder', 'Blitzen'],
  // the hardest trick of the night
  star: 'the Christmas Star',
  credits: ['A game dreamed up by Nora', 'Flying, sneaking and storms built with Dad'],
};

// the story, page by page. {r4}..{r7} are the lost reindeer, {elfy} is Elfy.
export const STORY = {
  prologue: [
    { shot: 'pole', text: 'It was Christmas Eve at the North Pole. The presents were wrapped, the sleigh was packed, and the Christmas Star shone on top of its tower, ready to light Santa\'s way home before sunrise.' },
    { shot: 'storm', text: 'Then the storm came. It howled down from the top of the world and rattled the workshop windows, and WHOOSH! It blew the Christmas Star dark, and scattered four of the reindeer far across the sky.' },
    { shot: 'stable', text: '"Christmas isn\'t cancelled," said Santa, buttoning his coat. "Every present we deliver will put a little light back into the Star. And we\'ll find {r4}, {r5}, {r6} and {r7} on the way."' },
    { shot: 'sleigh', text: '"Wait for me!" A small green elf in a striped scarf hopped onto the dashboard. It was {elfy}. "Somebody has to keep an eye on you," he said. "Let\'s practise first."' },
  ],
  pole: 'Practise over the village, then fly south through the star gate.',
  chapters: [
    { title: 'Chapter One', name: 'Candy Cane Corner', text: 'A town by the sea, where the lighthouse never sleeps. Five children are waiting, and somewhere down there, {r4} is lost.' },
    { title: 'Chapter Two', name: 'Sugar Plum Village', text: 'High in the mountains, where the snow is deepest. Somebody heard {r5}\'s bells up by the ski lift.' },
    { title: 'Chapter Three', name: 'Gingerbread City', text: 'Farms and fields and a river under the ice. The farmers say {r6} has been in the orchard all night.' },
    { title: 'Chapter Four', name: 'The Storm', text: 'Every present delivered. But between Santa and home the storm was still waiting, darker and wilder than ever. And somewhere inside it was {r7}.' },
  ],
  found: [
    '{r4} was hiding on the headland, shivering under the lighthouse. "I followed the light," he said. "I thought it was the Star." Five reindeer now!',
    '{r5} was up by the ski lift, giving the snowmen rides. "They looked lonely," she said, and jumped back into her harness. Six reindeer now!',
    '{r6} was in the orchard with his mouth full of frozen apples. "Sorry," he mumbled. "I was hungry." Seven reindeer now!',
    'There on top of an ice spire was {r7}, stamping his hooves to keep the lanterns burning. "I knew you\'d come!" Eight reindeer at last!',
  ],
  // what each lost reindeer quest says on Santa's list and as a hint
  lostHint: [
    'Look near the lighthouse. Follow the golden hoofprints!',
    'Look up the ski slope, by the lift. Follow the golden hoofprints!',
    'Look in the orchard. Follow the golden hoofprints!',
  ],
  starLit: 'Santa opened his mitten, and all the light from every house flew up to the tower. The Christmas Star blazed. The storm let go, the clouds rolled away, and the sky turned pink and gold.',
  ending: [
    { shot: 'land', text: 'The sleigh landed in the village square just as the sun came up. The elves cheered, Mrs. Claus had cocoa waiting, and every reindeer got a carrot. Even {r6}, who had eaten all those apples.' },
    { shot: 'morning', text: 'And all around the world, children woke up, ran downstairs in their pyjamas, and found presents under their trees.' },
    { shot: 'end', text: '"Same time next year?" asked {elfy}. "Ho ho ho," said Santa. "I wouldn\'t miss it for the world."' },
  ],
};

// fill {r4}, {elfy} and friends into a line of the story
export function tell(s) {
  return s.replace(/\{r(\d)\}/g, (_, i) => NAMES.reindeer[+i]).replace(/\{elfy\}/g, NAMES.elfy);
}

// sleigh paints: the classic one, and ones unlocked by finding snow globes and the ending
export const PAINTS = {
  classic: { name: 'Classic Red', body: '#c41e2e', dark: '#7a0f1a', trim: '#f2c040', seat: '#1f6a3a', runner: '#f2c040', how: 'Santa\'s own' },
  candy: { name: 'Candy Cane', body: '#f4f1ea', dark: '#c41e2e', trim: '#e8283a', seat: '#c41e2e', runner: '#e8e8f0', stripe: '#e8283a', how: 'All 5 snow globes in Candy Cane Corner' },
  plum: { name: 'Sugar Plum', body: '#6a2a9a', dark: '#3a1060', trim: '#d8e0f0', seat: '#e8a0d0', runner: '#d8e0f0', how: 'All 5 snow globes in Sugar Plum Village' },
  ginger: { name: 'Gingerbread', body: '#b8783a', dark: '#6a3a1a', trim: '#fff6e6', seat: '#2f9a4e', runner: '#fff6e6', icing: true, how: 'All 5 snow globes in Gingerbread City' },
  aurora: { name: 'Aurora', body: '#1a6a8a', dark: '#0a2a4a', trim: '#7affd0', seat: '#2a1a6a', runner: '#c0fff0', glow: '#5affc8', how: 'Find all 15 snow globes' },
  gold: { name: 'Star Gold', body: '#f2c040', dark: '#a87010', trim: '#fff6d0', seat: '#c41e2e', runner: '#fff6d0', how: 'Light the Christmas Star' },
  coal: { name: 'Krampus Coal', body: '#1e1a20', dark: '#0a080c', trim: '#ff7a2a', seat: '#5a1a1a', runner: '#ff9a4a', how: 'Beat Krampus in a race' },
};

// things the elves can fix up on the sleigh, paid for in candy canes
export const UPGRADES = [
  { k: 'speed', name: 'Reindeer oats', icon: 'deer', what: 'The team flies faster.', cost: [40, 90, 160] },
  { k: 'boost', name: 'Jingle bells', icon: 'boost', what: 'BOOST lasts longer and fills faster.', cost: [40, 90, 160] },
  { k: 'magnet', name: 'Candy magnet', icon: 'candy', what: 'Candy canes fly to the sleigh from farther away.', cost: [50, 100, 170] },
  { k: 'whistle', name: 'Elf whistle', icon: 'dash', what: 'Candy magic fills faster, for more DASHes.', cost: [50, 100, 170] },
  { k: 'boots', name: 'Velvet boots', icon: 'tiptoe', what: 'Santa\'s footsteps are quieter in houses.', cost: [60, 120, 200] },
  { k: 'glass', name: 'Golden hourglass', icon: 'glass', what: 'More time in every house.', cost: [60, 120, 200] },
];

// how hard the night is, chosen for each sleigh (save slot)
export const LEVELS = {
  cozy: { name: 'Cozy', what: 'Lots of time, sleepy kids, gentle storm.', time: 1.3, noise: 0.7, wake: 1.15, wind: 0.5, quest: 1.25 },
  merry: { name: 'Merry', what: 'The way the game was made.', time: 1, noise: 1, wake: 1, wind: 1, quest: 1 },
  tricky: { name: 'Tricky', what: 'Less time, light sleepers, a wild storm.', time: 0.8, noise: 1.25, wake: 0.9, wind: 1.5, quest: 0.85 },
};

// ------------------------------------------------------------------ Christmas Around the World: the book
// Pages open as Santa meets each visitor, finds each thing, or races each rival.
// They belong to the device, so every sleigh and every quick game adds to the same book.
export const BOOK = [
  { k: 'mrsclaus', icon: '🎅', title: 'Mrs. Claus', where: 'the North Pole', how: 'Race Mrs. Claus', text: 'Mrs. Claus runs the workshop kitchen, mends the reindeer harnesses and knows every elf by name. She has her own sleigh, painted plum, and she loves a race.' },
  { k: 'tomte', icon: '🧙', title: 'The Tomte', where: 'Sweden', how: 'Look on the stable roof at the North Pole', text: 'A tomte is a little old farm gnome with a red cap and a long white beard. He looks after the animals all winter. On Christmas Eve, families leave him a bowl of rice porridge with a lump of butter on top, or he gets grumpy!' },
  { k: 'yulegoat', icon: '🐐', title: 'The Yule Goat', where: 'Sweden and Norway', how: 'Race the Yule Goat', text: 'Long before Santa came to Scandinavia, people said a goat brought the Christmas presents. Families still make little goats out of straw tied with red ribbon, and the town of Gävle in Sweden builds one taller than a house!' },
  { k: 'yulelads', icon: '👣', title: 'The Yule Lads', where: 'Iceland', how: 'Find all thirteen in Candy Cane Corner', text: 'In Iceland, thirteen mischievous brothers come down from the mountains, one each night before Christmas. Spoon-Licker licks the spoons, Door-Slammer slams the doors, Sausage-Swiper swipes the sausages! Children leave a shoe on the windowsill, and good ones find a little present in it.' },
  { k: 'nicholas', icon: '👢', title: 'St. Nicholas Day', where: 'Croatia, the Netherlands, Germany and more', how: 'Look for boots on the doorsteps of Candy Cane Corner', text: 'On the evening of December 5th, children clean their boots and put them on the windowsill. In the morning St. Nicholas has filled them with sweets, oranges and little presents.' },
  { k: 'licitar', icon: '❤️', title: 'Licitar hearts', where: 'Croatia', how: 'Fly by the town square in Candy Cane Corner', text: 'In Croatia, bakers make bright red gingerbread hearts decorated with icing flowers and tiny mirrors. People give them as presents and hang them on the Christmas tree. The craft is so special it is on UNESCO\'s list of the world\'s treasures.' },
  { k: 'lucia', icon: '🕯️', title: 'St. Lucia\'s Day', where: 'Sweden', how: 'Find the candle parade in Sugar Plum Village', text: 'On December 13th, in the darkest days of the year, a girl dressed in white leads a parade of singers carrying candles. She wears a crown of candles on her head, and everyone shares saffron buns and ginger biscuits.' },
  { k: 'frost', icon: '❄️', title: 'Grandfather Frost', where: 'Russia, Ukraine and their neighbours', how: 'Race the Frost Troika', text: 'Ded Moroz, Grandfather Frost, wears a long blue coat and carries a magic staff. He rides a troika, a sleigh pulled by three horses side by side, with his granddaughter Snegurochka, the Snow Maiden. He brings the presents on New Year\'s Eve.' },
  { k: 'befana', icon: '🧹', title: 'La Befana', where: 'Italy', how: 'Race La Befana', text: 'On the night of January 5th, a kind old woman flies on her broom from house to house. Good children find sweets in their stockings, and naughty ones a lump of coal... made of sugar. She even sweeps the floor before she goes.' },
  { k: 'posadas', icon: '⭐', title: 'Las Posadas', where: 'Mexico', how: 'Fly through the piñata in Gingerbread City', text: 'For nine nights before Christmas, families walk through the streets with candles, singing and knocking on doors. Each night ends in a party with a star-shaped piñata with seven points, full of fruit and sweets.' },
  { k: 'spider', icon: '🕸️', title: 'The Christmas Spider', where: 'Ukraine', how: 'Look at the barn in Gingerbread City', text: 'A poor family had nothing to hang on their Christmas tree. In the night, spiders spun webs all over it, and when the morning sun touched them they turned to silver and gold. Some families still hang a little spider web on their tree for luck.' },
  { k: 'parol', icon: '🏮', title: 'The Parol', where: 'the Philippines', how: 'Find the star lanterns in Gingerbread City', text: 'In the Philippines, Christmas starts in September! Families hang a parol, a glowing star lantern made of bamboo and paper, in the window to remember the star that showed the way.' },
  { k: 'firststar', icon: '🌟', title: 'The First Star', where: 'Poland', how: 'Light the Christmas Star', text: 'On Christmas Eve, children in Poland watch the sky for the first star. When it shines, the family shares a thin wafer and sits down to supper, and they always set one extra place for any traveller who might knock.' },
  { k: 'krampus', icon: '👹', title: 'Krampus', where: 'Austria, Germany, Croatia and Slovenia', how: 'Somebody shaggy is watching from the rooftops...', text: 'St. Nicholas has a shaggy, horned helper called Krampus. He clanks his bells and grumbles at children who forgot their manners. It\'s mostly bluster: beat him in a race and he harrumphs, wipes his nose and leaves you a very shiny lump of coal.' },
];
export const YULE_LADS = ['Sheep-Cote Clod', 'Gully Gawk', 'Stubby', 'Spoon-Licker', 'Pot-Scraper', 'Bowl-Licker', 'Door-Slammer', 'Skyr-Gobbler', 'Sausage-Swiper', 'Window-Peeper', 'Doorway-Sniffer', 'Meat-Hook', 'Candle-Beggar'];
