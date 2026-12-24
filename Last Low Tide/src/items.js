/* Items, tools and recipes: plain data, plus the inventory. */
'use strict';
const ITEMS = {
  wood: { n: 'Wood', i: 'wood', c: '#c98f55' }, stone: { n: 'Stone', i: 'mountain', c: '#aab2b8' }, fiber: { n: 'Fibre', i: 'plant-2', c: '#9cc05a' }, scrap: { n: 'Scrap', i: 'nut', c: '#e08a4c' }, cloth: { n: 'Cloth', i: 'flag', c: '#e8d9b8' }, gland: { n: 'Glow gland', i: 'bulb', c: '#7df0d2' },
  berries: { n: 'Berries', i: 'cherry', c: '#ff6f7d', food: 8, water: 5 }, coconut: { n: 'Coconut', i: 'ball-bowling', c: '#d9b58a', food: 10, water: 26 }, raw: { n: 'Raw meat', i: 'meat', c: '#f0898b', food: 10, hurt: 6 }, cooked: { n: 'Cooked meat', i: 'grill', c: '#e8a262', food: 38 }, can: { n: 'Canned food', i: 'soup', c: '#e9c46a', food: 42, water: 6 }, bottle: { n: 'Bottled water', i: 'bottle', c: '#8fd3ee', water: 46 },
  bandage: { n: 'Bandage', i: 'bandage', c: '#f3ece0', heal: 40 }, arrow: { n: 'Arrows', i: 'archery-arrow', c: '#d8dcc8' }
};
// tools: dmg to creatures, chop / mine strength, reach, seconds a swing
const TOOLS = {
  hands: { n: 'Hands', i: 'hand-stop', dmg: 5, chop: 1, mine: 0.34, reach: 2.4, t: 0.5 },
  hatchet: { n: 'Hatchet', i: 'axe', dmg: 11, chop: 3, mine: 0.5, reach: 2.7, t: 0.55 }, pick: { n: 'Pickaxe', i: 'pick', dmg: 10, chop: 1, mine: 3, reach: 2.7, t: 0.62 },
  spear: { n: 'Spear', i: 'arrow-up-right', dmg: 18, chop: 0.5, mine: 0.3, reach: 3.7, t: 0.6 }, harpoon: { n: 'Harpoon', i: 'fish-hook', dmg: 32, chop: 0.5, mine: 0.3, reach: 4, t: 0.62 },
  bow: { n: 'Bow', i: 'archery-arrow', dmg: 24, chop: 0, mine: 0, reach: 0, t: 0.85 }, torch: { n: 'Torch', i: 'flame', dmg: 7, chop: 0.3, mine: 0.2, reach: 2.6, t: 0.5 }, crowbar: { n: 'Crowbar', i: 'tools', dmg: 14, chop: 0.6, mine: 0.8, reach: 2.6, t: 0.55 }, lantern: { n: 'Glow lantern', i: 'bulb', passive: true }
};
const TOOL_ORDER = ['hands', 'hatchet', 'pick', 'spear', 'harpoon', 'bow', 'torch', 'crowbar'];
const RECIPES = [
  { id: 'hatchet', cat: 'Tools', tool: 1, cost: { wood: 2, stone: 2, fiber: 2 }, d: 'Fells palms fast' }, { id: 'pick', cat: 'Tools', tool: 1, cost: { wood: 2, stone: 3, fiber: 2 }, d: 'Breaks boulders into stone' },
  { id: 'torch', cat: 'Tools', tool: 1, cost: { wood: 1, fiber: 3 }, d: 'Light and warmth. Lanternjaws keep back from it' }, { id: 'spear', cat: 'Tools', tool: 1, cost: { wood: 3, stone: 1, fiber: 2 }, d: 'Long reach' },
  { id: 'bow', cat: 'Tools', tool: 1, cost: { wood: 4, fiber: 6 }, d: 'Needs arrows' }, { id: 'arrow', cat: 'Tools', give: { arrow: 5 }, cost: { wood: 1, stone: 1 }, d: 'Makes 5' },
  { id: 'crowbar', cat: 'Tools', tool: 1, cost: { scrap: 6 }, d: 'Opens sealed hatches' }, { id: 'harpoon', cat: 'Tools', tool: 1, cost: { scrap: 8, wood: 2, fiber: 3 }, d: 'The best spear there is' },
  { id: 'lantern', cat: 'Tools', tool: 1, cost: { gland: 2, scrap: 3 }, d: 'Hangs on your belt and lights the way, hands free' }, { id: 'bandage', cat: 'Tools', give: { bandage: 1 }, cost: { cloth: 1, fiber: 2 }, d: 'Heals 40' },
  { id: 'campfire', cat: 'Camp', build: 1, cost: { wood: 4, stone: 3 }, d: 'Cooks, warms, scares Lanternjaws. The sea puts it out' }, { id: 'catcher', cat: 'Camp', build: 1, cost: { wood: 3, cloth: 2 }, d: 'Collects drinking water' },
  { id: 'bed', cat: 'Camp', build: 1, cost: { wood: 4, cloth: 2, fiber: 4 }, d: 'Sleep to pass the night, if nothing wakes you' }, { id: 'spikes', cat: 'Camp', build: 1, cost: { wood: 4 }, d: 'Hurts whatever walks into it' },
  { id: 'floor', cat: 'Build', build: 1, cost: { wood: 3 }, d: 'On stilts, so it works on any slope. Also a roof' }, { id: 'wall', cat: 'Build', build: 1, cost: { wood: 3 }, d: 'Snaps to floor edges' },
  { id: 'door', cat: 'Build', build: 1, cost: { wood: 4 }, d: 'Creatures can\'t open it' }, { id: 'stairs', cat: 'Build', build: 1, cost: { wood: 4 }, d: 'Up to the next level' }, { id: 'metalwall', cat: 'Build', build: 1, cost: { wood: 2, scrap: 3 }, d: 'Three times as tough' }
];
const NAMES = { campfire: ['Campfire', 'campfire'], catcher: ['Rain catcher', 'bucket-droplet'], bed: ['Bed', 'bed-flat'], spikes: ['Spikes', 'triangles'], floor: ['Floor', 'square'], wall: ['Wall', 'wall'], door: ['Door', 'door'], stairs: ['Stairs', 'ladder'], metalwall: ['Metal wall', 'layout-grid'] };
const PARTS = { lens: { n: 'Great lens', i: 'focus-2', where: 'the trawler' }, battery: { n: 'Battery bank', i: 'battery-automotive', where: 'the seaplane' }, motor: { n: 'Drive motor', i: 'engine', where: 'the freighter' }, core: { n: 'Arc lamp', i: 'bulb', where: 'the submarine' } };
const nameOf = id => ITEMS[id] ? ITEMS[id].n : TOOLS[id] ? TOOLS[id].n : NAMES[id] ? NAMES[id][0] : PARTS[id].n;
const iconOf = id => ITEMS[id] ? ITEMS[id].i : TOOLS[id] ? TOOLS[id].i : NAMES[id] ? NAMES[id][1] : PARTS[id].i;
const Inv = {
  items: {}, tools: {},
  n(id) { return this.items[id] || 0; }, add(id, k = 1, quiet) { this.items[id] = this.n(id) + k; if (!this.items[id]) delete this.items[id]; if (k > 0) G.stats.gathered += k; if (k > 0 && !quiet) UI.gain(id, k); UI.dirty = true; },
  can(cost) { return Object.keys(cost).every(k => this.n(k) >= cost[k]); }, pay(cost) { for (const k in cost) this.add(k, -cost[k], true); }
};
