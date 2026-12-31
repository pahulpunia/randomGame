/* Items, tools, recipes, lighthouse parts, story pages and feats: plain data to tune. */
'use strict';
// what "Put materials away" puts in a chest; the rest is for using
const GOODS = new Set(['wood', 'stone', 'fiber', 'scrap', 'steel', 'cloth', 'shell', 'gland', 'oil']);
// stack: how many fit in one slot. d: what it is for, from: where you get it (the pack shows both)
const ITEMS = {
  wood: { n: 'Wood', i: 'wood', c: '#d49a5e', stack: 25, d: 'Tools, fires, walls: nearly everything starts with it.', from: 'Driftwood on the sand, or a palm felled with a hatchet' },
  stone: { n: 'Stone', i: 'rocks', c: '#b4bdc3', stack: 25, d: 'Tools, campfires and the forge.', from: 'Loose stones, or a boulder broken up with a pickaxe' },
  fiber: { n: 'Fibre', i: 'fiber', c: '#a5cb60', stack: 30, d: 'Ties tools together. Six of them make a cloth.', from: 'Reeds in the grass, up on the island' },
  scrap: { n: 'Scrap', i: 'scrap-metal', c: '#ec9355', stack: 20, d: 'Workbench gear and doors. Mends steel, and the light.', from: 'Rusty heaps round every wreck, new each morning. Crates. A pickaxe on a metal wreck. Some Lanternjaws, and Waders' },
  steel: { n: 'Steel', i: 'ingot', c: '#b9dcea', stack: 15, d: 'The best tools, steel walls, ballistas.', from: 'Smelted from scrap and wood at a forge' },
  cloth: { n: 'Cloth', i: 'cloth', c: '#f0e2c4', stack: 15, d: 'Bandages, bags, coats and beds.', from: 'Torn sails by the wrecks and on the sand, crates, or woven from 6 fibre' },
  shell: { n: 'Shell plate', i: 'scallop', c: '#c6aee0', stack: 15, d: 'Armour, the frame pack and steel plating.', from: 'Skitters, Waders and Sandmaws' },
  gland: { n: 'Glow gland', i: 'glow-gland', c: '#7df0d2', stack: 10, d: 'Pressed into lamp oil. Flares, glow posts, a lantern.', from: 'Lanternjaws and Drifters' },
  oil: { n: 'Lamp oil', i: 'oil-can', c: '#ffcf6b', stack: 8, d: 'The lighthouse burns it. Fire bottles, the cutting torch.', from: 'Two glow glands at a workbench, drums on the drilling rig, Gulpers' },
  berries: { n: 'Berries', i: 'cherry', c: '#ff6f7d', food: 6, water: 4, stack: 15, d: 'A bite and a sip.', from: 'Bushes on the island, or a planter' },
  coconut: { n: 'Coconut', i: 'coconut', c: '#e0b98a', food: 8, water: 24, stack: 5, d: 'Mostly a drink.', from: 'Under the palms, and in some you fell' },
  raw: { n: 'Raw meat', i: 'meat', c: '#f58f94', food: 8, hurt: 10, stack: 10, d: 'Cook it on a campfire first. Raw, it hurts.', from: 'Crabs, giant clams, crab pots and most of what attacks you' },
  cooked: { n: 'Cooked meat', i: 'skewer', c: '#eda562', food: 28, stack: 10, d: 'A proper meal.', from: 'Raw meat on a lit campfire' },
  can: { n: 'Canned food', i: 'tin-can', c: '#f0cd6c', food: 36, water: 4, stack: 5, d: 'Fills you up and never goes off.', from: 'Crates' },
  bottle: { n: 'Bottled water', i: 'bottle', c: '#8fd9f5', water: 42, stack: 5, d: 'The quickest drink.', from: 'Crates' },
  stew: { n: 'Fisher\'s stew', i: 'bowl-spoon', c: '#f5a95f', food: 55, water: 25, warm: 45, stack: 3, d: 'Fills you, warms you, and you heal faster for a while.', from: 'Cooked meat, berries and water at a lit campfire' },
  bandage: { n: 'Bandage', i: 'bandage', c: '#f7f0e4', heal: 35, stack: 5, d: 'Heals 35 over a few seconds.', from: 'One cloth and two fibre, or crates' },
  arrow: { n: 'Arrows', i: 'archery-arrow', c: '#e4e8d2', stack: 30, d: 'For your bow, and for ballistas.', from: 'Wood and stone make five. Pick up the ones that missed' },
  plating: { n: 'Steel plating', i: 'steel-plate', c: '#a8cfe0', stack: 10, d: 'Hold it, look at anything you have built and click. Nothing can break that piece again. Plate floors too: they hold the walls up.', from: 'Two steel and a shell plate at a forge, once you have been to the drilling rig' },
  flare: { n: 'Flares', i: 'flare-stick', c: '#ff8a6b', stack: 5, d: 'Throw it. Everything keeps clear while it burns.', from: 'Crates, or a glow gland, scrap and cloth' }, firebottle: { n: 'Fire bottles', i: 'fire-bottle', c: '#ffb04d', stack: 5, d: 'Throw it. Sets a patch of ground alight.', from: 'Lamp oil and cloth' }
};
// held tools. dmg to creatures, chop / mine strength (0: useless for it), reach, seconds a swing, stamina, wear: how many hits it lasts
const TOOLS = {
  hands: { n: 'Hands', i: 'hand-stop', c: '#f3e3c0', dmg: 4, chop: 0, mine: 0, reach: 2.3, t: 0.48, st: 5 },
  hatchet: { n: 'Stone hatchet', i: 'axe', c: '#d8a468', dmg: 10, chop: 3, mine: 0, reach: 2.6, t: 0.58, st: 7, wear: 220 }, steelaxe: { n: 'Steel axe', i: 'axe', c: '#a9dcf0', dmg: 19, chop: 5, mine: 0, reach: 2.8, t: 0.56, st: 7, wear: 800, tier: 2 },
  pick: { n: 'Stone pickaxe', i: 'pick', c: '#d8a468', dmg: 9, chop: 0, mine: 3, reach: 2.6, t: 0.68, st: 8, wear: 200 }, steelpick: { n: 'Steel pickaxe', i: 'pick', c: '#a9dcf0', dmg: 15, chop: 0, mine: 6, reach: 2.8, t: 0.66, st: 8, wear: 750, tier: 2 },
  spear: { n: 'Spear', i: 'spear', c: '#d8a468', dmg: 15, chop: 0, mine: 0, reach: 3.6, t: 0.62, st: 8, wear: 200 }, harpoon: { n: 'Harpoon', i: 'harpoon', c: '#a9dcf0', dmg: 30, chop: 0, mine: 0, reach: 3.9, t: 0.64, st: 8, wear: 750, tier: 2 },
  bow: { n: 'Bow', i: 'bow', c: '#d8a468', dmg: 26, chop: 0, mine: 0, reach: 0, t: 0.35, st: 4, wear: 350 }, torch: { n: 'Torch', i: 'olympic-torch', c: '#ffb04d', off: true, burn: 300 },
  flare: { n: 'Flare', i: 'flare-stick', c: '#ff8a6b', thrown: true, t: 0.7 }, firebottle: { n: 'Fire bottle', i: 'fire-bottle', c: '#ffb04d', thrown: true, t: 0.7 }
};
// which tools do the same job, the best one first
const SLOTS = [['hands'], ['steelaxe', 'hatchet'], ['steelpick', 'pick'], ['harpoon', 'spear'], ['bow'], ['torch'], ['flare'], ['firebottle']];
// things you wear or keep about you; they work by themselves. at: the place each has
const GEAR = {
  coat: { n: 'Lined coat', i: 'coat', c: '#8fc3e8', at: 'Body', d: 'Halves the cold.' }, vest: { n: 'Shell vest', i: 'armor', c: '#c6aee0', at: 'Chest', d: 'Takes a third off every bite.' }, satchel: { n: 'Satchel', i: 'satchel', c: '#d8a468', at: 'Back', d: 'Eight more slots.' }, pack: { n: 'Frame pack', i: 'backpack', c: '#a9dcf0', at: 'Back', d: 'Sixteen more slots.' },
  lantern: { n: 'Glow lantern', i: 'lantern', c: '#7df0d2', at: 'Belt', d: 'Lights your way, hands free.' }, crowbar: { n: 'Crowbar', i: 'crowbar', c: '#ec9355', at: 'Kit', d: 'Opens the sealed hatches of the seaplane and the freighter.' }, cutter: { n: 'Cutting torch', i: 'blowtorch', c: '#ffcf6b', at: 'Kit', d: 'Burns through the submarine\'s hull door.' }
};
// near: has to be made beside a workbench, forge or lit fire. plan: the site where the plans are
const RECIPES = [
  { id: 'hatchet', cat: 'Tools', tool: 1, cost: { wood: 2, stone: 2, fiber: 2 }, d: 'The only way to fell a palm' }, { id: 'pick', cat: 'Tools', tool: 1, cost: { wood: 2, stone: 3, fiber: 2 }, d: 'Breaks boulders into stone' },
  { id: 'spear', cat: 'Tools', tool: 1, cost: { wood: 3, stone: 2, fiber: 2 }, d: 'Reach. Make this before dark' }, { id: 'torch', cat: 'Tools', tool: 1, cost: { wood: 1, fiber: 4 }, d: 'Goes in your other hand. Burns all night' },
  { id: 'arrow', cat: 'Tools', give: { arrow: 5 }, cost: { wood: 1, stone: 1 }, d: 'Makes 5' }, { id: 'bow', cat: 'Tools', tool: 1, near: 'bench', cost: { wood: 5, fiber: 8 }, d: 'Hold to draw, let go to shoot' },
  { id: 'steelaxe', cat: 'Tools', tool: 1, near: 'forge', plan: 'freighter', cost: { steel: 3, wood: 2 }, d: 'Fells a palm in two hits, and hurts' }, { id: 'steelpick', cat: 'Tools', tool: 1, near: 'forge', plan: 'freighter', cost: { steel: 3, wood: 2 }, d: 'Twice the stone for the effort' },
  { id: 'harpoon', cat: 'Tools', tool: 1, near: 'forge', plan: 'freighter', cost: { steel: 4, wood: 2, fiber: 4 }, d: 'Twice a spear' }, { id: 'steel', cat: 'Tools', give: { steel: 1 }, near: 'forge', plan: 'freighter', cost: { scrap: 2, wood: 1 }, d: 'Smelted from scrap' },
  { id: 'flare', cat: 'Tools', give: { flare: 1 }, plan: 'plane', cost: { gland: 1, scrap: 1, cloth: 1 }, d: 'Throw it. Everything keeps clear while it burns' }, { id: 'firebottle', cat: 'Tools', give: { firebottle: 1 }, plan: 'rig', cost: { oil: 1, cloth: 1 }, d: 'Throw it. Sets a patch of ground alight' },
  { id: 'crowbar', cat: 'Wear', gear: 1, near: 'bench', cost: { scrap: 8 }, d: 'Opens sealed hatches: seaplane, freighter' }, { id: 'cutter', cat: 'Wear', gear: 1, near: 'forge', plan: 'rig', cost: { steel: 5, oil: 3 }, d: 'Burns through the submarine\'s hull door' },
  { id: 'satchel', cat: 'Wear', gear: 1, cost: { cloth: 4, fiber: 8 }, d: 'Eight more slots' }, { id: 'pack', cat: 'Wear', gear: 1, near: 'forge', plan: 'freighter', cost: { steel: 3, cloth: 6, shell: 4 }, d: 'Sixteen more slots' },
  { id: 'cloth', cat: 'Wear', give: { cloth: 1 }, cost: { fiber: 6 }, d: 'Woven from reeds, when there is no torn sail to cut up' }, { id: 'coat', cat: 'Wear', gear: 1, near: 'bench', cost: { cloth: 8, shell: 2 }, d: 'Halves the cold' }, { id: 'vest', cat: 'Wear', gear: 1, near: 'bench', cost: { shell: 10, cloth: 3 }, d: 'Takes a third off every bite' },
  { id: 'lantern', cat: 'Wear', gear: 1, near: 'bench', cost: { gland: 3, scrap: 4 }, d: 'Lights your way, hands free' },
  { id: 'bandage', cat: 'Food', give: { bandage: 1 }, cost: { cloth: 1, fiber: 2 }, d: 'Heals 35, over a few seconds' }, { id: 'stew', cat: 'Food', give: { stew: 1 }, near: 'fire', cost: { cooked: 1, berries: 3, bottle: 1 }, d: 'Fills you, warms you, and you heal faster for a while' }, { id: 'oil', cat: 'Food', give: { oil: 1 }, near: 'bench', cost: { gland: 2 }, d: 'Pressed from glow glands. The lighthouse burns it' },
  { id: 'campfire', cat: 'Camp', build: 1, cost: { wood: 5, stone: 4 }, d: 'Cooks and warms. Holds Lanternjaws off for a while' }, { id: 'bench', cat: 'Camp', build: 1, cost: { wood: 10, stone: 4, scrap: 2 }, d: 'Needed for better gear' }, { id: 'chest', cat: 'Camp', build: 1, cost: { wood: 8, scrap: 2 }, d: 'What is in here stays yours if you die' },
  { id: 'forge', cat: 'Camp', build: 1, plan: 'freighter', cost: { stone: 16, scrap: 6 }, d: 'Turns scrap into steel' }, { id: 'catcher', cat: 'Camp', build: 1, cost: { wood: 4, cloth: 3 }, d: 'Collects water, quickly when it rains' }, { id: 'bed', cat: 'Camp', build: 1, cost: { wood: 6, cloth: 3, fiber: 6 }, d: 'Sleep through the dark, if they let you' },
  { id: 'pot', cat: 'Camp', build: 1, cost: { wood: 3, fiber: 6 }, d: 'Put it where tonight\'s tide will cover it' }, { id: 'planter', cat: 'Camp', build: 1, plan: 'chapel', cost: { wood: 5, fiber: 3, berries: 4 }, d: 'Berries every other day' }, { id: 'post', cat: 'Camp', build: 1, cost: { wood: 3, gland: 1 }, d: 'A glowing post. Light, no fuel' },
  { id: 'floor', cat: 'Build', build: 1, cost: { wood: 4 }, d: 'On stilts, for any slope. Also a roof' }, { id: 'wall', cat: 'Build', build: 1, cost: { wood: 4 }, d: 'Snaps to floor edges' }, { id: 'slit', cat: 'Build', build: 1, cost: { wood: 4 }, d: 'A wall with a gap to shoot through' }, { id: 'door', cat: 'Build', build: 1, cost: { wood: 5, scrap: 1 }, d: 'Creatures can\'t open it. They can break it' },
  { id: 'stairs', cat: 'Build', build: 1, cost: { wood: 5 }, d: 'Up to the next level' }, { id: 'rail', cat: 'Build', build: 1, cost: { wood: 2 }, d: 'Waist high. Fight over it' }, { id: 'metalwall', cat: 'Build', build: 1, plan: 'freighter', cost: { steel: 1, wood: 2 }, d: 'Three times as tough as wood' },
  { id: 'plating', cat: 'Defence', give: { plating: 1 }, near: 'forge', plan: 'rig', cost: { steel: 2, shell: 1 }, d: 'Bolt it on to a wall, a floor, anything you have built, and nothing can break it' }, { id: 'spikes', cat: 'Defence', build: 1, cost: { wood: 5 }, d: 'Hurts whatever walks into it, until it breaks' }, { id: 'razor', cat: 'Defence', build: 1, plan: 'freighter', cost: { steel: 2, wood: 3 }, d: 'Steel spikes. Sharper, and they last' }, { id: 'ballista', cat: 'Defence', build: 1, plan: 'rig', cost: { steel: 4, wood: 8, fiber: 6 }, d: 'Shoots by itself. Load it with arrows' }
];
const CATS = ['Tools', 'Wear', 'Food', 'Camp', 'Build', 'Defence'], STATIONS = { bench: 'a workbench', forge: 'a forge', fire: 'a lit campfire' };
const NAMES = { campfire: ['Campfire', 'campfire'], bench: ['Workbench', 'workbench'], forge: ['Forge', 'anvil'], chest: ['Chest', 'treasure-chest'], catcher: ['Rain catcher', 'bucket-droplet'], bed: ['Bed', 'bed-flat'], pot: ['Crab pot', 'crab-pot'], planter: ['Planter', 'plant'], post: ['Glow post', 'lamp-post'], spikes: ['Spikes', 'spikes'], razor: ['Steel spikes', 'spikes'], ballista: ['Ballista', 'ballista'], floor: ['Floor', 'planks'], wall: ['Wall', 'plank-wall'], slit: ['Slit wall', 'plank-slit'], rail: ['Rail', 'fence'], door: ['Door', 'door'], stairs: ['Stairs', 'stairs'], metalwall: ['Steel wall', 'steel-wall'] };
// the six things the lighthouse is missing
const PARTS = { lens: { n: 'Great lens', i: 'fresnel-lens' }, battery: { n: 'Battery bank', i: 'battery-automotive' }, gear: { n: 'Turning gear', i: 'settings' }, motor: { n: 'Drive motor', i: 'engine' }, pump: { n: 'Oil pump', i: 'hand-pump' }, arc: { n: 'Arc lamp', i: 'searchlight' } }, NPARTS = 6, LIGHT_NIGHTS = 3;
const nameOf = id => ITEMS[id] ? ITEMS[id].n : TOOLS[id] ? TOOLS[id].n : GEAR[id] ? GEAR[id].n : NAMES[id] ? NAMES[id][0] : PARTS[id].n;
const iconOf = id => ITEMS[id] ? ITEMS[id].i : TOOLS[id] ? TOOLS[id].i : GEAR[id] ? GEAR[id].i : NAMES[id] ? NAMES[id][1] : PARTS[id].i;

// ---- the story, on pages in bottles: two at most sites. They stay found from one island to the next ----
const PAGES = [
  { id: 'lens', at: 'petrel', t: 'Delivery note, the Petrel', x: 'One lens, first order, for Tallow Rock. Carry it like an egg. The keeper writes that the old one cracked from the inside.' },
  { id: 'tables', at: 'lighthouse', t: 'Keeper\'s log', x: 'The lamp was out for one hour tonight and the sea came in two metres over the tables. Lit it again and watched the water go down. I do not believe those are separate things.' },
  { id: 'pilot', at: 'plane', t: 'On the back of a chart', x: 'Set down on water. Sat down on sand. The whole sea just left. I can see an island with a light on it, so I will walk over while it is dry.' },
  { id: 'altar', at: 'chapel', t: 'Parish book', x: 'We have carried the altar uphill twice. My grandfather carried it once before that. The sea wanted this village for longer than it has had a name.' },
  { id: 'bell', at: 'chapel', t: 'Pinned by the bell rope', x: 'Ring it when they come. They cannot bear it. Then let it rest, because it is only bronze and they are very patient.' },
  { id: 'dark', at: 'freighter', t: 'Radio room', x: 'Captain had every light put out so they would not see us. That was the mistake. In the dark they come and look.' },
  { id: 'forge', at: 'freighter', t: 'Engineer\'s slate', x: 'The deck forge still draws. Scrap and wood in, steel out. Fire does not stop them, mind. They stand at the edge and count, and then one of them comes through.' },
  { id: 'drill', at: 'rig', t: 'Shift report', x: 'At nine hundred metres the bit went into something soft. At nine hundred and one it closed.' },
  { id: 'fourth', at: 'rig', t: 'Scratched into the rail', x: 'Every fourth night she comes up to breathe, and the water comes up with her.' },
  { id: 'moon', at: 'sub', t: 'Captain\'s notebook', x: 'It is not a tide. Tides have a moon. This one follows something that walks.' },
  { id: 'turned', at: 'sub', t: 'Last page, same hand', x: 'She turned away from our arc lamp. We gave her everything else we had and nothing else made her turn.' },
  { id: 'ships', at: 'islet', t: 'The keeper, to whoever is next', x: 'The light was never for the ships. If it is dark when you read this, light it, and keep it lit three nights. If she cannot find the shore for three nights, she forgets that it was ever hers.' }
];
// ---- feats: kept between islands. Some of them unlock a keepsake: one thing to bring along to the next one ----
const FEATS = {
  night: { n: 'First night', d: 'See the sun come up on day 2' }, clam: { n: 'Not a clam', d: 'Kill a Sandmaw' }, wader: { n: 'Timber', d: 'Bring down a Wader' }, king: { n: 'King tide', d: 'Live through a king tide' }, bell: { n: 'Evensong', d: 'Ring the chapel bell after dark' }, cold: { n: 'Cold comfort', d: 'Get through a night with no fire burning' },
  early: { n: 'Couldn\'t wait', d: 'Take the arc lamp while the submarine is still under water' }, under: { n: 'The Undertow', d: 'Drive her off' }, rescue: { n: 'They saw the light', d: 'Be rescued' }, grim: { n: 'One life', d: 'Be rescued on Merciless' }, twenty: { n: 'Stubborn', d: 'Still there on day 20' }, story: { n: 'The whole story', d: 'Find all 12 pages' }
};
const KEEPSAKES = { flask: { n: 'Flask', i: 'bottle', d: '3 bottles of water', need: 'night', give: { bottle: 3 } }, knife: { n: 'Boat spear', i: 'spear', d: 'A spear, already made', need: 'clam', tool: 'spear' }, tin: { n: 'First-aid tin', i: 'bandage', d: '3 bandages', need: 'wader', give: { bandage: 3 } }, flares: { n: 'Flare box', i: 'flare-stick', d: '3 flares', need: 'king', give: { flare: 3 } }, coat: { n: 'Old coat', i: 'coat', d: 'The lined coat, from the start', need: 'rescue', gear: 'coat' }, chart: { n: 'Chart', i: 'map', d: 'Every wreck on your compass from day 1', need: 'early', chart: true } };
const Feats = { got: store.get('feats', {}), done(id) { if (this.got[id]) return; this.got[id] = 1; store.set('feats', this.got); UI.feat(id); } };
const Pages = { got: store.get('pages', {}), find(id) { this.got[id] = 1; store.set('pages', this.got); if (PAGES.every(p => this.got[p.id])) Feats.done('story'); } };
