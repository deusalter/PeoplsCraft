import { parentPort, workerData } from "node:worker_threads";
var CVOL = 65536;
// src/data/blocks.ts
var warm = [
	15,
	12,
	8
];
var leaf = (key, name, tint, extra = []) => ({
	key,
	name,
	tex: key,
	mat: "cutout",
	opaque: false,
	atten: 1,
	selfCull: 2,
	sway: 1,
	tint,
	hard: .2,
	sound: "leaf",
	drops: [[
		"stick",
		.1,
		1,
		2
	], ...extra]
});
var plant = (key, name, o = {}) => ({
	key,
	name,
	tex: key,
	shape: "cross",
	sway: 2,
	hard: 0,
	sound: "grass",
	support: true,
	...o
});
var ore = (key, name, hard, power, o = {}) => ({
	key,
	name,
	tex: key,
	hard,
	tool: "pick",
	power,
	sound: "stone",
	...o
});
var rock = (key, name, hard, power = 1, o = {}) => ({
	key,
	name,
	tex: key,
	hard,
	tool: "pick",
	power,
	sound: "stone",
	...o
});
var wood = (key, name, tex, o = {}) => ({
	key,
	name,
	tex,
	hard: 2,
	tool: "axe",
	sound: "wood",
	...o
});
var flow = (n) => ({
	key: "water" + n,
	name: "Water",
	tex: "water",
	shape: "liquid",
	mat: "translucent",
	atten: 2,
	tint: 3,
	liquid: 1,
	liqH: Math.max(2, Math.round(n * 1.75)),
	hard: -1,
	drops: [],
	sound: "liquid"
});
var altar = (n, name, light) => ({
	key: "altar" + n,
	name,
	tex: {
		top: "altar" + n + "_top",
		bottom: n === 8 ? "cairn_base" : "wardstone",
		side: "altar" + n,
		front: "altar" + n
	},
	hard: -1,
	light,
	emissive: 150,
	use: "altar" + n,
	sound: "stone",
	drops: []
});
var INIT = [
	{
		key: "air",
		name: "Air",
		shape: "none",
		hard: -1,
		drops: []
	},
	rock("bedrock", "Bedrock", -1, 99, { drops: [] }),
	rock("stone", "Stone", 1.5, 1, { drops: [[
		"cobble",
		1,
		1,
		1
	]] }),
	rock("cobble", "Rubble", 2),
	rock("deepstone", "Deep Rock", 3),
	{
		key: "dirt",
		name: "Dirt",
		tex: "dirt",
		hard: .5,
		tool: "shovel",
		sound: "dirt"
	},
	{
		key: "grass",
		name: "Turf",
		tex: [
			"grass_top",
			"dirt",
			"grass_side"
		],
		tint: 1,
		hard: .6,
		tool: "shovel",
		sound: "grass",
		drops: [[
			"dirt",
			1,
			1,
			1
		]]
	},
	{
		key: "sand",
		name: "Sand",
		tex: "sand",
		hard: .5,
		tool: "shovel",
		sound: "sand"
	},
	rock("sandstone", "Sandstone", .8, 1, { tex: [
		"sandstone_top",
		"sandstone_top",
		"sandstone"
	] }),
	{
		key: "gravel",
		name: "Gravel",
		tex: "gravel",
		hard: .6,
		tool: "shovel",
		sound: "sand",
		drops: [[
			"gravel",
			.88,
			1,
			1
		], [
			"flint",
			.12,
			1,
			1
		]]
	},
	{
		key: "clay",
		name: "Clay",
		tex: "clay",
		hard: .6,
		tool: "shovel",
		sound: "dirt"
	},
	{
		key: "snow",
		name: "Snow",
		tex: "snow",
		hard: .2,
		tool: "shovel",
		sound: "snow"
	},
	{
		key: "ice",
		name: "Ice",
		tex: "ice",
		mat: "translucent",
		opaque: false,
		atten: 1,
		selfCull: 1,
		hard: .5,
		tool: "pick",
		sound: "glass",
		drops: []
	},
	{
		key: "mud",
		name: "Mud",
		tex: "mud",
		hard: .5,
		tool: "shovel",
		sound: "dirt"
	},
	{
		key: "snowy_grass",
		name: "Snowy Turf",
		tex: [
			"snow",
			"dirt",
			"snowy_side"
		],
		hard: .6,
		tool: "shovel",
		sound: "snow",
		drops: [[
			"dirt",
			1,
			1,
			1
		]]
	},
	rock("scoria", "Scoria", 2),
	rock("nightglass", "Black Glass", 14, 4, { sound: "glass" }),
	{
		key: "water",
		name: "Water",
		tex: "water",
		shape: "liquid",
		mat: "translucent",
		atten: 2,
		tint: 3,
		liquid: 1,
		liqH: 14,
		hard: -1,
		drops: [],
		sound: "liquid"
	},
	flow(7),
	flow(6),
	flow(5),
	flow(4),
	flow(3),
	flow(2),
	flow(1),
	{
		key: "lava",
		name: "Lava",
		tex: "lava",
		shape: "liquid",
		mat: "opaque",
		atten: 0,
		liquid: 2,
		liqH: 14,
		light: [
			15,
			9,
			3
		],
		emissive: 150,
		hard: -1,
		drops: [],
		sound: "liquid",
		damage: 4
	},
	wood("oak_log", "Oak Log", [
		"oak_log_top",
		"oak_log_top",
		"oak_log"
	]),
	leaf("oak_leaves", "Oak Leaves", 2, [[
		"apple",
		.04,
		1,
		1
	]]),
	wood("oak_planks", "Oak Planks", "oak_planks"),
	wood("pine_log", "Pine Log", [
		"pine_log_top",
		"pine_log_top",
		"pine_log"
	]),
	leaf("pine_leaves", "Pine Needles", 0),
	wood("pine_planks", "Pine Planks", "pine_planks"),
	wood("pale_log", "Birch Log", [
		"pale_log_top",
		"pale_log_top",
		"pale_log"
	]),
	leaf("pale_leaves", "Birch Leaves", 0),
	wood("pale_planks", "Birch Planks", "pale_planks"),
	wood("kapok_log", "Kapok Log", [
		"kapok_log_top",
		"kapok_log_top",
		"kapok_log"
	]),
	leaf("kapok_leaves", "Kapok Leaves", 2),
	wood("kapok_planks", "Kapok Planks", "kapok_planks"),
	wood("rose_log", "Kusum Log", [
		"rose_log_top",
		"rose_log_top",
		"rose_log"
	]),
	leaf("rose_leaves", "Kusum Leaves", 0),
	wood("rose_planks", "Kusum Planks", "rose_planks"),
	plant("tall_grass", "Tall Grass", {
		tint: 1,
		replaceable: true,
		drops: [[
			"fiber",
			.3,
			1,
			1
		]]
	}),
	plant("fern", "Fern", {
		tint: 1,
		replaceable: true,
		drops: [[
			"fiber",
			.3,
			1,
			1
		]]
	}),
	plant("flower_red", "Red Flower"),
	plant("flower_yellow", "Yellow Flower"),
	plant("flower_blue", "Blue Flower"),
	plant("flower_white", "White Flower"),
	plant("dead_bush", "Dry Bramble", {
		sway: 0,
		replaceable: true,
		drops: [[
			"stick",
			1,
			1,
			2
		]]
	}),
	plant("reeds", "Reeds", { drops: [[
		"fiber",
		1,
		1,
		2
	]] }),
	plant("mushroom_brown", "Brown Mushroom", { sway: 0 }),
	plant("mushroom_red", "Red Mushroom", { sway: 0 }),
	{
		key: "cactus",
		name: "Cactus",
		tex: [
			"cactus_top",
			"cactus_top",
			"cactus"
		],
		hard: .4,
		sound: "cloth",
		damage: 1
	},
	plant("berry_bush", "Berry Bush", {
		sway: 0,
		use: "berries",
		hard: .2,
		drops: [[
			"berries",
			1,
			1,
			3
		]]
	}),
	plant("berry_bush_empty", "Berry Bush", {
		sway: 0,
		hard: .2,
		drops: []
	}),
	plant("glowshroom", "Glowing Mushroom", {
		sway: 0,
		light: [
			2,
			12,
			10
		],
		emissive: 220
	}),
	ore("coal_ore", "Coal Ore", 3, 1, { drops: [[
		"coal",
		1,
		1,
		2
	]] }),
	ore("iron_ore", "Iron Ore", 3, 2),
	ore("gold_ore", "Gold Ore", 3, 3),
	ore("mana_ore", "Geode", 3, 3, {
		drops: [[
			"mana_crystal",
			1,
			1,
			2
		]],
		light: [
			2,
			5,
			10
		],
		emissive: 140,
		sound: "crystal"
	}),
	ore("lumenite_ore", "Hīrak Ore", 4, 3, {
		drops: [[
			"lumenite",
			1,
			1,
			1
		]],
		light: [
			3,
			8,
			9
		],
		emissive: 160,
		sound: "crystal"
	}),
	ore("cindrite_ore", "Jalit Ore", 5, 4, {
		light: [
			9,
			4,
			1
		],
		emissive: 170
	}),
	ore("eclipsium_ore", "Gahan Ore", 8, 9, {
		light: [
			7,
			3,
			10
		],
		emissive: 200
	}),
	rock("stone_bricks", "Stone Bricks", 2),
	rock("mossy_bricks", "Mossy Bricks", 2),
	rock("sandstone_bricks", "Sandstone Bricks", 1.2),
	rock("bricks", "Clay Bricks", 2),
	{
		key: "glass",
		name: "Glass",
		tex: "glass",
		mat: "cutout",
		opaque: false,
		atten: 0,
		selfCull: 1,
		hard: .3,
		sound: "glass",
		drops: []
	},
	rock("wardstone", "Dressed Stone", 6, 2),
	{
		key: "torch",
		name: "Torch",
		tex: "torch",
		shape: "box",
		box: [
			7,
			0,
			7,
			9,
			10,
			9
		],
		solid: false,
		light: warm,
		emissive: 255,
		hard: 0,
		sound: "wood",
		support: true
	},
	{
		key: "lantern",
		name: "Lantern",
		tex: [
			"lantern_top",
			"lantern_top",
			"lantern"
		],
		shape: "box",
		box: [
			5,
			0,
			5,
			11,
			9,
			11
		],
		solid: false,
		light: [
			15,
			13,
			10
		],
		emissive: 230,
		hard: .3,
		sound: "metal",
		support: true
	},
	wood("workbench", "Workbench", {
		top: "workbench_top",
		bottom: "oak_planks",
		side: "workbench_side",
		front: "workbench_side"
	}, {
		hard: 2.5,
		use: "workbench"
	}),
	rock("furnace", "Stone Furnace", 3.5, 1, {
		tex: {
			top: "furnace_top",
			bottom: "furnace_top",
			side: "furnace_side",
			front: "furnace_front"
		},
		use: "forge1"
	}),
	rock("furnace_lit", "Stone Furnace", 3.5, 1, {
		tex: {
			top: "furnace_top",
			bottom: "furnace_top",
			side: "furnace_side",
			front: "furnace_front_lit"
		},
		use: "forge1",
		light: [
			13,
			9,
			4
		],
		emissive: 180,
		drops: [[
			"furnace",
			1,
			1,
			1
		]]
	}),
	wood("chest", "Chest", {
		top: "chest_top",
		bottom: "chest_top",
		side: "chest_side",
		front: "chest_front"
	}, {
		hard: 2.5,
		use: "chest"
	}),
	rock("anvil", "Anvil", 5, 1, {
		tex: [
			"anvil_top",
			"anvil_top",
			"anvil_side"
		],
		use: "anvil",
		sound: "metal"
	}),
	rock("emberforge", "Maruhar Furnace", 5, 1, {
		tex: {
			top: "emberforge_top",
			bottom: "scoria",
			side: "emberforge_side",
			front: "emberforge_front"
		},
		use: "forge2",
		light: [
			12,
			6,
			2
		],
		emissive: 180
	}),
	rock("voidkiln", "Guhamāt Furnace", 5, 1, {
		tex: {
			top: "voidkiln_top",
			bottom: "gloomstone",
			side: "voidkiln_side",
			front: "voidkiln_front"
		},
		use: "forge3",
		light: [
			7,
			4,
			12
		],
		emissive: 180
	}),
	rock("prism_crucible", "Ratan Furnace", 5, 1, {
		tex: {
			top: "crucible_top",
			bottom: "riftstone",
			side: "crucible_side",
			front: "crucible_front"
		},
		use: "forge4",
		light: [
			12,
			12,
			14
		],
		emissive: 180
	}),
	rock("eclipse_forge", "Kuranga Furnace", 5, 1, {
		tex: {
			top: "eclforge_top",
			bottom: "nightglass",
			side: "eclforge_side",
			front: "eclforge_front"
		},
		use: "forge5",
		light: [
			12,
			5,
			13
		],
		emissive: 200
	}),
	wood("tinker_bench", "Joining Bench", {
		top: "tinker_top",
		bottom: "oak_planks",
		side: "tinker_side",
		front: "tinker_side"
	}, {
		hard: 2.5,
		use: "tinker"
	}),
	wood("runeloom", "Line Frame", {
		top: "runeloom_top",
		bottom: "oak_planks",
		side: "runeloom_side",
		front: "runeloom_side"
	}, {
		hard: 2.5,
		use: "runeloom",
		light: [
			4,
			3,
			8
		],
		emissive: 120
	}),
	{
		key: "bedroll",
		name: "Bedroll",
		tex: [
			"bedroll_top",
			"oak_planks",
			"bedroll_side"
		],
		shape: "box",
		box: [
			0,
			0,
			0,
			16,
			5,
			16
		],
		hard: .3,
		sound: "cloth",
		use: "bed"
	},
	{
		key: "guest_bed",
		name: "Holder's Bed",
		tex: [
			"guestbed_top",
			"oak_planks",
			"guestbed_side"
		],
		shape: "box",
		box: [
			0,
			0,
			0,
			16,
			9,
			16
		],
		hard: .3,
		sound: "cloth",
		use: "guestbed"
	},
	{
		key: "door_x",
		name: "Door",
		tex: "door",
		shape: "box",
		box: [
			0,
			0,
			6,
			16,
			16,
			10
		],
		door: true,
		hard: 1.5,
		tool: "axe",
		sound: "wood",
		use: "door",
		drops: [[
			"door",
			1,
			1,
			1
		]]
	},
	{
		key: "door_z",
		name: "Door",
		tex: "door",
		shape: "box",
		box: [
			6,
			0,
			0,
			10,
			16,
			16
		],
		door: true,
		hard: 1.5,
		tool: "axe",
		sound: "wood",
		use: "door",
		drops: [[
			"door",
			1,
			1,
			1
		]]
	},
	{
		key: "door_x_open",
		name: "Door",
		tex: "door",
		shape: "box",
		box: [
			0,
			0,
			0,
			4,
			16,
			16
		],
		door: true,
		hard: 1.5,
		tool: "axe",
		sound: "wood",
		use: "door",
		drops: [[
			"door",
			1,
			1,
			1
		]]
	},
	{
		key: "door_z_open",
		name: "Door",
		tex: "door",
		shape: "box",
		box: [
			0,
			0,
			0,
			16,
			16,
			4
		],
		door: true,
		hard: 1.5,
		tool: "axe",
		sound: "wood",
		use: "door",
		drops: [[
			"door",
			1,
			1,
			1
		]]
	},
	{
		key: "crystal_cyan",
		name: "Azure Crystal",
		tex: "crystal_cyan",
		light: [
			3,
			13,
			15
		],
		emissive: 80,
		hard: 1.5,
		tool: "pick",
		power: 1,
		sound: "crystal"
	},
	{
		key: "crystal_violet",
		name: "Violet Crystal",
		tex: "crystal_violet",
		light: [
			12,
			5,
			15
		],
		emissive: 80,
		hard: 1.5,
		tool: "pick",
		power: 1,
		sound: "crystal"
	},
	{
		key: "crystal_amber",
		name: "Amber Crystal",
		tex: "crystal_amber",
		light: [
			15,
			11,
			3
		],
		emissive: 80,
		hard: 1.5,
		tool: "pick",
		power: 1,
		sound: "crystal"
	},
	rock("iron_block", "Iron Block", 5, 2, { sound: "metal" }),
	rock("gold_block", "Gold Block", 4, 3, { sound: "metal" }),
	rock("lumenite_block", "Hīrak Block", 5, 3, {
		sound: "crystal",
		light: [
			5,
			12,
			13
		],
		emissive: 80
	}),
	rock("gloomstone", "Hollow Rock", 3.5, 4),
	{
		key: "mycel",
		name: "Fungal Turf",
		tex: [
			"mycel_top",
			"gloomstone",
			"mycel_side"
		],
		hard: 1,
		tool: "shovel",
		sound: "dirt",
		drops: [[
			"gloomstone",
			1,
			1,
			1
		]]
	},
	wood("gloom_stem", "Fungus Stem", [
		"gloom_stem_top",
		"gloom_stem_top",
		"gloom_stem"
	]),
	{
		key: "gloomcap_teal",
		name: "Teal Fungus Cap",
		tex: "gloomcap_teal",
		hard: .4,
		tool: "axe",
		sound: "cloth",
		light: [
			2,
			9,
			8
		],
		emissive: 70
	},
	{
		key: "gloomcap_violet",
		name: "Violet Fungus Cap",
		tex: "gloomcap_violet",
		hard: .4,
		tool: "axe",
		sound: "cloth",
		light: [
			8,
			3,
			11
		],
		emissive: 70
	},
	wood("gloom_planks", "Fungus Planks", "gloom_planks"),
	ore("umbrite_ore", "Antar Ore", 6, 5, {
		light: [
			5,
			2,
			8
		],
		emissive: 150
	}),
	ore("noctrium_ore", "Tala Ore", 7, 6, {
		light: [
			1,
			7,
			6
		],
		emissive: 150
	}),
	plant("lumen_frond", "Glowing Frond", {
		light: [
			3,
			11,
			6
		],
		emissive: 220
	}),
	{
		key: "sporelamp",
		name: "Lamp Fungus",
		tex: "sporelamp",
		hard: .6,
		sound: "cloth",
		light: [
			14,
			11,
			5
		],
		emissive: 110
	},
	rock("riftstone", "Island Rock", 4, 6),
	{
		key: "skyturf",
		name: "Island Turf",
		tex: [
			"skyturf_top",
			"skysoil",
			"skyturf_side"
		],
		hard: .7,
		tool: "shovel",
		sound: "grass",
		drops: [[
			"skysoil",
			1,
			1,
			1
		]]
	},
	{
		key: "skysoil",
		name: "Island Soil",
		tex: "skysoil",
		hard: .6,
		tool: "shovel",
		sound: "dirt"
	},
	wood("star_log", "Island Log", [
		"star_log_top",
		"star_log_top",
		"star_log"
	]),
	{
		...leaf("star_leaves", "Island Leaves", 0, [[
			"skyfruit",
			.02,
			1,
			1
		]]),
		light: [
			6,
			7,
			11
		],
		emissive: 90
	},
	wood("star_planks", "Island Planks", "star_planks"),
	ore("aetherium_ore", "Ākās Ore", 8, 7, {
		light: [
			4,
			9,
			13
		],
		emissive: 160
	}),
	ore("prismite_ore", "Patik Ore", 9, 8, {
		light: [
			11,
			9,
			13
		],
		emissive: 180,
		sound: "crystal"
	}),
	{
		key: "cloud",
		name: "Cloud",
		tex: "cloud",
		hard: .3,
		sound: "snow"
	},
	{
		key: "prism_crystal",
		name: "Pale Crystal",
		tex: "prism_crystal",
		light: [
			13,
			13,
			15
		],
		emissive: 80,
		hard: 2,
		tool: "pick",
		power: 1,
		sound: "crystal"
	},
	rock("hollow_frame", "Hollow Gate Frame", 10, 4, {
		light: [
			4,
			2,
			7
		],
		emissive: 110,
		drops: []
	}),
	{
		key: "hollow_portal",
		name: "Hollow Gate",
		tex: "hollow_portal",
		mat: "translucent",
		solid: false,
		opaque: false,
		atten: 0,
		selfCull: 1,
		light: [
			8,
			4,
			14
		],
		emissive: 80,
		hard: -1,
		drops: [],
		sound: "glass"
	},
	rock("rift_frame", "Island Gate Frame", 10, 4, {
		light: [
			8,
			7,
			3
		],
		emissive: 110,
		drops: []
	}),
	{
		key: "rift_portal",
		name: "Island Gate",
		tex: "rift_portal",
		mat: "translucent",
		solid: false,
		opaque: false,
		atten: 0,
		selfCull: 1,
		light: [
			14,
			12,
			6
		],
		emissive: 80,
		hard: -1,
		drops: [],
		sound: "glass"
	},
	altar(1, "Vanahar Altar", [
		4,
		11,
		3
	]),
	altar(2, "Maruhar Altar", [
		14,
		10,
		3
	]),
	altar(3, "Kankāl Altar", [
		5,
		9,
		13
	]),
	altar(4, "Guhamāt Altar", [
		3,
		12,
		9
	]),
	altar(5, "Jīmūt Altar", [
		8,
		10,
		15
	]),
	altar(6, "Ratan Altar", [
		14,
		13,
		15
	]),
	altar(7, "Kuranga Altar", [
		12,
		4,
		13
	]),
	altar(8, "Cairn", [
		15,
		12,
		7
	]),
	rock("moss_stone", "Mossy Stone", 2),
	rock("bone_block", "Bone Block", 2),
	rock("gilded_bricks", "Gilded Bricks", 2.5),
	{
		key: "thatch",
		name: "Thatch",
		tex: "thatch",
		hard: .5,
		sound: "grass"
	},
	{
		key: "path",
		name: "Packed Path",
		tex: [
			"path_top",
			"dirt",
			"dirt"
		],
		hard: .6,
		tool: "shovel",
		sound: "dirt",
		drops: [[
			"dirt",
			1,
			1,
			1
		]]
	},
	rock("brood_nest", "Brood Nest", 5, 2, {
		use: "nest",
		light: [
			7,
			2,
			2
		],
		emissive: 120,
		drops: [],
		mat: "cutout",
		opaque: false,
		atten: 1
	}),
	wood("crate", "Supply Crate", "crate", {
		hard: 1,
		use: "crate",
		drops: []
	}),
	rock("storm_block", "Glassed Stone", 3, 2, {
		light: [
			6,
			8,
			13
		],
		emissive: 140,
		sound: "glass"
	}),
	{
		key: "salt_crust",
		name: "Salt Crust",
		tex: "salt_crust",
		hard: .3,
		sound: "sand",
		drops: []
	},
	{
		key: "snow_prints",
		name: "Prints",
		tex: [
			"snow_prints",
			"snow",
			"snow"
		],
		shape: "box",
		box: [
			0,
			0,
			0,
			16,
			1,
			16
		],
		solid: false,
		replaceable: true,
		hard: 0,
		sound: "snow",
		drops: []
	},
	rock("ash_glass", "Ash Glass", 6, 3, {
		sound: "glass",
		drops: [[
			"ash_token",
			1 / 6,
			1,
			1
		]]
	}),
	{
		key: "great_fire",
		name: "Fire",
		tex: "great_fire",
		mat: "cutout",
		use: "burn",
		solid: false,
		opaque: false,
		atten: 1,
		light: [
			15,
			11,
			5
		],
		emissive: 255,
		hard: 1,
		sound: "wood",
		damage: 2,
		drops: [[
			"coal",
			1,
			1,
			2
		]]
	},
	wood("charred_planks", "Charred Planks", "charred_planks"),
	rock("rough_block", "Half-dressed Stone", 3, 2, { tex: [
		"wardstone",
		"stone",
		"stone"
	] }),
	{
		key: "ward_core",
		name: "Ward Core",
		tex: "bedrock",
		hard: 3,
		sound: "stone"
	},
	rock("cairn_base", "Dressed Stone", 6, 2, { tex: "cairn_base" }),
	{
		key: "guest_bed_held",
		name: "Holder's Bed",
		tex: [
			"guestbed_held_top",
			"oak_planks",
			"guestbed_held_side"
		],
		shape: "box",
		box: [
			0,
			0,
			0,
			16,
			9,
			16
		],
		hard: .3,
		sound: "cloth",
		use: "guestbed",
		drops: [[
			"guest_bed",
			1,
			1,
			1
		]]
	},
	wood("bench2", "Maruhar Bench", {
		top: "bench2_top",
		bottom: "oak_planks",
		side: "bench_side",
		front: "bench_side"
	}, {
		hard: 2.5,
		use: "bench2",
		drops: [[
			"iron_bar",
			1,
			4,
			4
		], [
			"oak_planks",
			1,
			3,
			3
		]]
	}),
	wood("bench3", "Guhamāt Bench", {
		top: "bench3_top",
		bottom: "oak_planks",
		side: "bench_side",
		front: "bench_side"
	}, {
		hard: 2.5,
		use: "bench3",
		drops: [[
			"iron_bar",
			1,
			4,
			4
		], [
			"oak_planks",
			1,
			3,
			3
		]]
	}),
	wood("bench4", "Ratan Bench", {
		top: "bench4_top",
		bottom: "oak_planks",
		side: "bench_side",
		front: "bench_side"
	}, {
		hard: 2.5,
		use: "bench4",
		drops: [[
			"iron_bar",
			1,
			4,
			4
		], [
			"oak_planks",
			1,
			3,
			3
		]]
	}),
	wood("bench5", "Kuranga Bench", {
		top: "bench5_top",
		bottom: "oak_planks",
		side: "bench_side",
		front: "bench_side"
	}, {
		hard: 2.5,
		use: "bench5",
		drops: [[
			"iron_bar",
			1,
			4,
			4
		], [
			"oak_planks",
			1,
			3,
			3
		]]
	}),
	wood("sealed_bench", "Sealed Bench", {
		top: "sealed_bench_top",
		bottom: "oak_planks",
		side: "bench_side",
		front: "bench_side"
	}, {
		hard: 2.5,
		use: "bench3",
		drops: []
	}),
	rock("fitted_stone", "Fitted Stone", 120, 2, {
		use: "fitted",
		drops: []
	}),
	{
		key: "loose_stone",
		name: "Fitted Stone",
		tex: "loose_stone",
		hard: .2,
		sound: "stone",
		drops: []
	},
	{
		key: "hearth_brazier",
		name: "Hearth Brazier",
		tex: [
			"hearth_brazier_top",
			"stone",
			"hearth_brazier_side"
		],
		shape: "box",
		box: [
			2,
			0,
			2,
			14,
			13,
			14
		],
		light: [
			15,
			10,
			4
		],
		emissive: 185,
		hard: 2,
		tool: "pick",
		sound: "stone"
	},
	{
		key: "resonance_pylon",
		name: "Resonance Pylon",
		tex: [
			"resonance_pylon_top",
			"stone_bricks",
			"resonance_pylon_side"
		],
		shape: "box",
		box: [
			3,
			0,
			3,
			13,
			16,
			13
		],
		light: [
			5,
			13,
			15
		],
		emissive: 195,
		hard: 2.5,
		tool: "pick",
		sound: "crystal"
	},
	{
		key: "whetstone_post",
		name: "Whetstone Post",
		tex: [
			"whetstone_post_top",
			"oak_planks",
			"whetstone_post_side"
		],
		shape: "box",
		box: [
			2,
			0,
			2,
			14,
			14,
			14
		],
		use: "whetstone",
		hard: 2,
		tool: "axe",
		sound: "wood"
	},
	{
		key: "updraft_pad",
		name: "Spore-Wind Pad",
		tex: [
			"updraft_pad_top",
			"iron_block",
			"updraft_pad_side"
		],
		shape: "box",
		box: [
			1,
			0,
			1,
			15,
			4,
			15
		],
		light: [
			6,
			15,
			12
		],
		emissive: 175,
		hard: 1.5,
		tool: "pick",
		sound: "metal"
	},
	{
		key: "ward_turret",
		name: "Ward Sentinel",
		tex: [
			"ward_turret_top",
			"stone_bricks",
			"ward_turret_side"
		],
		shape: "box",
		box: [
			3,
			0,
			3,
			13,
			16,
			13
		],
		light: [
			6,
			12,
			15
		],
		emissive: 210,
		hard: 3,
		tool: "pick",
		sound: "crystal"
	},
	{
		key: "ash_mine",
		name: "Ash Fire-Trap",
		tex: [
			"ash_mine_top",
			"deepstone",
			"ash_mine_side"
		],
		shape: "box",
		box: [
			2,
			0,
			2,
			14,
			3,
			14
		],
		light: [
			14,
			6,
			2
		],
		emissive: 165,
		hard: .8,
		tool: "pick",
		sound: "metal"
	},
	{
		key: "town_pylon",
		name: "Waystone Pylon",
		tex: [
			"town_pylon_top",
			"stone_bricks",
			"town_pylon_side"
		],
		shape: "box",
		box: [
			3,
			0,
			3,
			13,
			16,
			13
		],
		use: "pylon",
		light: [
			12,
			14,
			15
		],
		emissive: 220,
		hard: 3,
		tool: "pick",
		sound: "crystal"
	},
	{
		key: "relic_pedestal",
		name: "Relic Pedestal",
		tex: [
			"relic_pedestal_top",
			"gilded_bricks",
			"relic_pedestal_side"
		],
		shape: "box",
		box: [
			2,
			0,
			2,
			14,
			12,
			14
		],
		use: "pedestal",
		light: [
			12,
			11,
			7
		],
		emissive: 140,
		hard: 2.5,
		tool: "pick",
		sound: "stone"
	},
	{
		key: "seam_beacon",
		name: "Cleft-Moon Obelisk",
		tex: [
			"seam_beacon_top",
			"deepstone",
			"seam_beacon_side"
		],
		shape: "box",
		box: [
			3,
			0,
			3,
			13,
			16,
			13
		],
		use: "seam_beacon",
		light: [
			14,
			5,
			15
		],
		emissive: 225,
		hard: 4,
		tool: "pick",
		sound: "crystal"
	},
	{
		key: "zipline_post",
		name: "Sky-Cable Post",
		tex: [
			"zipline_post_top",
			"iron_block",
			"zipline_post_side"
		],
		shape: "box",
		box: [
			4,
			0,
			4,
			12,
			16,
			12
		],
		use: "zipline",
		light: [
			6,
			14,
			15
		],
		emissive: 195,
		hard: 2,
		tool: "pick",
		sound: "metal"
	}
];
function faces(t, key) {
	if (t === void 0) return [
		key,
		key,
		key,
		key,
		key,
		key
	];
	if (typeof t === "string") return [
		t,
		t,
		t,
		t,
		t,
		t
	];
	if (Array.isArray(t)) return [
		t[2],
		t[2],
		t[0],
		t[1],
		t[2],
		t[2]
	];
	return [
		t.side,
		t.side,
		t.top,
		t.bottom,
		t.front,
		t.front
	];
}
var BLOCKS = INIT.map((b, id) => {
	const shape = b.shape ?? "cube";
	const cube = shape === "cube";
	const mat = b.mat ?? (cube ? "opaque" : "cutout");
	const opaque = b.opaque ?? (cube && mat === "opaque");
	return {
		id,
		key: b.key,
		name: b.name,
		shape,
		mat,
		faces: shape === "none" ? [] : faces(b.tex, b.key),
		solid: b.solid ?? (cube || shape === "box"),
		opaque,
		atten: b.atten ?? (opaque ? 15 : 0),
		light: b.light ?? null,
		emissive: b.emissive ?? 0,
		tint: b.tint ?? 0,
		sway: b.sway ?? 0,
		hard: b.hard ?? 1,
		tool: b.tool ?? "none",
		power: b.power ?? 0,
		drops: b.drops ?? [[
			b.key,
			1,
			1,
			1
		]],
		sound: b.sound ?? "stone",
		box: b.box ?? (shape === "cross" ? [
			3,
			0,
			3,
			13,
			13,
			13
		] : [
			0,
			0,
			0,
			16,
			16,
			16
		]),
		replaceable: b.replaceable ?? (shape === "none" || shape === "liquid"),
		liquid: b.liquid ?? 0,
		liqH: b.liqH ?? 16,
		use: b.use ?? null,
		support: b.support ?? false,
		selfCull: b.selfCull ?? 0,
		door: b.door ?? false,
		damage: b.damage ?? 0
	};
});
if (BLOCKS.length > 255) throw new Error("block table exceeds Uint8 range");
var BLOCK_BY_KEY = new Map(BLOCKS.map((b) => [b.key, b]));
/** Block ids by key. Unknown keys throw so a typo fails loudly instead of placing air. */
var B = new Proxy({}, { get(_t, k) {
	const d = BLOCK_BY_KEY.get(k);
	if (!d) throw new Error("unknown block: " + k);
	return d.id;
} });
var EXTRA_TEXTURES = [
	"crack0",
	"crack1",
	"crack2",
	"crack3",
	"crack4",
	"crack5",
	"crack6",
	"crack7",
	"door_lower"
];
var TEXTURE_NAMES = [];
var texIndex = /* @__PURE__ */ new Map();
function layer(name) {
	let i = texIndex.get(name);
	if (i === void 0) {
		i = TEXTURE_NAMES.length;
		TEXTURE_NAMES.push(name);
		texIndex.set(name, i);
	}
	return i;
}
for (const b of BLOCKS) for (const f of b.faces) layer(f);
for (const n of EXTRA_TEXTURES) layer(n);
var texLayer = (name) => texIndex.get(name) ?? 0;
var N = 256;
var T_SHAPE = new Uint8Array(N);
var T_MAT = new Uint8Array(N);
var T_OPAQUE = new Uint8Array(N);
var T_SOLID = new Uint8Array(N);
var T_ATTEN = new Uint8Array(N);
var T_EMIT_R = new Uint8Array(N);
var T_EMIT_G = new Uint8Array(N);
var T_EMIT_B = new Uint8Array(N);
var T_EMITS = new Uint8Array(N);
var T_EMISSIVE = new Uint8Array(N);
var T_TINT = new Uint8Array(N);
var T_SWAY = new Uint8Array(N);
var T_LIQUID = new Uint8Array(N);
var T_LIQH = new Uint8Array(N);
var T_SELFCULL = new Uint8Array(N);
var T_REPLACE = new Uint8Array(N);
var T_DOOR = new Uint8Array(N);
var T_SUPPORT = new Uint8Array(N);
var T_DAMAGE = new Uint8Array(N);
var T_LAYER = new Uint16Array(N * 6);
var T_BOX = new Uint8Array(N * 6);
var SH = {
	none: 0,
	cube: 1,
	cross: 2,
	liquid: 3,
	box: 4
};
var MT = {
	opaque: 0,
	cutout: 1,
	translucent: 2
};
for (const b of BLOCKS) {
	const i = b.id;
	T_SHAPE[i] = SH[b.shape];
	T_MAT[i] = MT[b.mat];
	T_OPAQUE[i] = b.opaque ? 1 : 0;
	T_SOLID[i] = b.solid ? 1 : 0;
	T_ATTEN[i] = b.atten;
	if (b.light) {
		T_EMIT_R[i] = b.light[0];
		T_EMIT_G[i] = b.light[1];
		T_EMIT_B[i] = b.light[2];
		T_EMITS[i] = 1;
	}
	T_EMISSIVE[i] = b.emissive;
	T_TINT[i] = b.tint;
	T_SWAY[i] = b.sway;
	T_LIQUID[i] = b.liquid;
	T_LIQH[i] = b.liqH;
	T_SELFCULL[i] = b.selfCull;
	T_REPLACE[i] = b.replaceable ? 1 : 0;
	T_DOOR[i] = b.door ? 1 : 0;
	T_SUPPORT[i] = b.support ? 1 : 0;
	T_DAMAGE[i] = b.damage;
	for (let f = 0; f < 6; f++) {
		T_LAYER[i * 6 + f] = b.faces.length ? texLayer(b.faces[f]) : 0;
		T_BOX[i * 6 + f] = b.box[f];
	}
}
var T_VARY = new Uint8Array(N);
for (const k of [
	"stone",
	"deepstone",
	"bedrock",
	"dirt",
	"grass",
	"sand",
	"gravel",
	"clay",
	"snow",
	"mud",
	"snowy_grass",
	"scoria",
	"gloomstone",
	"mycel",
	"riftstone",
	"skysoil"
]) {
	const d = BLOCK_BY_KEY.get(k);
	if (d) T_VARY[d.id] = 1;
}
// src/core/noise.ts
function mulberry32(seed) {
	let a = seed | 0;
	return () => {
		a = a + 1831565813 | 0;
		let t = Math.imul(a ^ a >>> 15, 1 | a);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
function hashInt(x, y, z, seed) {
	let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2246822519) ^ Math.imul(seed | 0, 3266489917);
	h = Math.imul(h ^ h >>> 15, 2246822519);
	h = Math.imul(h ^ h >>> 13, 3266489917);
	return (h ^ h >>> 16) >>> 0;
}
var hash01 = (x, y, z, seed) => hashInt(x, y, z, seed) / 4294967296;
var F2 = .5 * (Math.sqrt(3) - 1);
var G2 = (3 - Math.sqrt(3)) / 6;
var F3 = 1 / 3;
var G3 = 1 / 6;
var GR = new Float32Array([
	1,
	1,
	0,
	-1,
	1,
	0,
	1,
	-1,
	0,
	-1,
	-1,
	0,
	1,
	0,
	1,
	-1,
	0,
	1,
	1,
	0,
	-1,
	-1,
	0,
	-1,
	0,
	1,
	1,
	0,
	-1,
	1,
	0,
	1,
	-1,
	0,
	-1,
	-1
]);
var Simplex = class {
	perm = /* @__PURE__ */ new Uint8Array(512);
	pm12 = /* @__PURE__ */ new Uint8Array(512);
	constructor(seed) {
		const p = /* @__PURE__ */ new Uint8Array(256);
		for (let i = 0; i < 256; i++) p[i] = i;
		const r = mulberry32(seed);
		for (let i = 255; i > 0; i--) {
			const j = r() * (i + 1) | 0;
			const t = p[i];
			p[i] = p[j];
			p[j] = t;
		}
		for (let i = 0; i < 512; i++) {
			this.perm[i] = p[i & 255];
			this.pm12[i] = this.perm[i] % 12;
		}
	}
	n2(xin, yin) {
		const perm = this.perm, pm = this.pm12;
		const s = (xin + yin) * F2;
		const i = Math.floor(xin + s), j = Math.floor(yin + s);
		const t = (i + j) * G2;
		const x0 = xin - (i - t), y0 = yin - (j - t);
		const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
		const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
		const ii = i & 255, jj = j & 255;
		let n = 0;
		let t0 = .5 - x0 * x0 - y0 * y0;
		if (t0 > 0) {
			const g = pm[ii + perm[jj]] * 3;
			t0 *= t0;
			n += t0 * t0 * (GR[g] * x0 + GR[g + 1] * y0);
		}
		let t1 = .5 - x1 * x1 - y1 * y1;
		if (t1 > 0) {
			const g = pm[ii + i1 + perm[jj + j1]] * 3;
			t1 *= t1;
			n += t1 * t1 * (GR[g] * x1 + GR[g + 1] * y1);
		}
		let t2 = .5 - x2 * x2 - y2 * y2;
		if (t2 > 0) {
			const g = pm[ii + 1 + perm[jj + 1]] * 3;
			t2 *= t2;
			n += t2 * t2 * (GR[g] * x2 + GR[g + 1] * y2);
		}
		return 70 * n;
	}
	n3(xin, yin, zin) {
		const perm = this.perm, pm = this.pm12;
		const s = (xin + yin + zin) * F3;
		const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
		const t = (i + j + k) * G3;
		const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
		let i1, j1, k1, i2, j2, k2;
		if (x0 >= y0) {
			if (y0 >= z0) {
				i1 = 1;
				j1 = 0;
				k1 = 0;
				i2 = 1;
				j2 = 1;
				k2 = 0;
			} else if (x0 >= z0) {
				i1 = 1;
				j1 = 0;
				k1 = 0;
				i2 = 1;
				j2 = 0;
				k2 = 1;
			} else {
				i1 = 0;
				j1 = 0;
				k1 = 1;
				i2 = 1;
				j2 = 0;
				k2 = 1;
			}
		} else if (y0 < z0) {
			i1 = 0;
			j1 = 0;
			k1 = 1;
			i2 = 0;
			j2 = 1;
			k2 = 1;
		} else if (x0 < z0) {
			i1 = 0;
			j1 = 1;
			k1 = 0;
			i2 = 0;
			j2 = 1;
			k2 = 1;
		} else {
			i1 = 0;
			j1 = 1;
			k1 = 0;
			i2 = 1;
			j2 = 1;
			k2 = 0;
		}
		const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
		const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
		const x3 = x0 - 1 + .5, y3 = y0 - 1 + .5, z3 = z0 - 1 + .5;
		const ii = i & 255, jj = j & 255, kk = k & 255;
		let n = 0;
		let t0 = .6 - x0 * x0 - y0 * y0 - z0 * z0;
		if (t0 > 0) {
			const g = pm[ii + perm[jj + perm[kk]]] * 3;
			t0 *= t0;
			n += t0 * t0 * (GR[g] * x0 + GR[g + 1] * y0 + GR[g + 2] * z0);
		}
		let t1 = .6 - x1 * x1 - y1 * y1 - z1 * z1;
		if (t1 > 0) {
			const g = pm[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3;
			t1 *= t1;
			n += t1 * t1 * (GR[g] * x1 + GR[g + 1] * y1 + GR[g + 2] * z1);
		}
		let t2 = .6 - x2 * x2 - y2 * y2 - z2 * z2;
		if (t2 > 0) {
			const g = pm[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3;
			t2 *= t2;
			n += t2 * t2 * (GR[g] * x2 + GR[g + 1] * y2 + GR[g + 2] * z2);
		}
		let t3 = .6 - x3 * x3 - y3 * y3 - z3 * z3;
		if (t3 > 0) {
			const g = pm[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3;
			t3 *= t3;
			n += t3 * t3 * (GR[g] * x3 + GR[g + 1] * y3 + GR[g + 2] * z3);
		}
		return 32 * n;
	}
};
/** Fractal noise, normalised to roughly [-1, 1]. */
function fbm2(n, x, y, oct, lac = 2, gain = .5) {
	let a = 1, f = 1, sum = 0, norm = 0;
	for (let i = 0; i < oct; i++) {
		sum += a * n.n2(x * f, y * f);
		norm += a;
		a *= gain;
		f *= lac;
	}
	return sum / norm;
}
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
var lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(e0, e1, x) {
	const t = clamp((x - e0) / (e1 - e0), 0, 1);
	return t * t * (3 - 2 * t);
}
/** Piecewise-linear spline through [x0,y0,x1,y1,...] (xs ascending). */
function spline(v, pts) {
	if (v <= pts[0]) return pts[1];
	for (let i = 2; i < pts.length; i += 2) if (v <= pts[i]) {
		const t = (v - pts[i - 2]) / (pts[i] - pts[i - 2]);
		return pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t;
	}
	return pts[pts.length - 1];
}
// src/data/biomes.ts
var b = (key, name, grass, foliage, water, fog = [
	1,
	1,
	1
], haze = 0) => ({
	key,
	name,
	grass,
	foliage,
	water,
	fog,
	haze
});
var BIOMES = [
	b("ocean", "Samudda", 8104059, 6856039, 5664952),
	b("beach", "Vela", 9745540, 8169583, 6135500),
	b("plains", "Yavas", 8760439, 7578470, 6128579),
	b("forest", "Vana", 7116645, 5934678, 5733048),
	b("palewood", "Davalavan", 9154691, 10010245, 6459336),
	b("bloomvale", "Kusum", 8960153, 8961171, 7779037, [
		1.04,
		.98,
		1.04
	]),
	b("taiga", "Tusāravan", 6785907, 5274980, 5403310, [
		.96,
		1,
		1.04
	]),
	b("tundra", "Hima", 8889237, 7641477, 4941987, [
		.95,
		1,
		1.08
	], .25),
	b("desert", "Marudesha", 11510904, 10263139, 6271182, [
		1.1,
		1,
		.86
	], .15),
	b("savanna", "Kāsa", 10984810, 9605974, 6068420, [
		1.06,
		1,
		.9
	]),
	b("jungle", "Aranna", 6460772, 5015895, 5813951, [
		.9,
		1.03,
		.92
	], .3),
	b("swamp", "Panka", 6651225, 5862475, 5536089, [
		.82,
		.95,
		.8
	], .6),
	b("crags", "Pabbat", 7837297, 6326111, 5666997),
	b("peaks", "Sānu", 8889237, 6983547, 4941987, [
		.96,
		1,
		1.06
	], .1),
	b("hollows", "Fungus Caverns", 4165510, 3837818, 3121290, [
		1,
		1,
		1
	]),
	b("hollows_crystal", "Crystal Caverns", 6254512, 5925552, 5921488, [
		1,
		1,
		1
	]),
	b("rift", "Island Meadow", 9427144, 10475744, 7323888, [
		1,
		1,
		1
	]),
	b("rift_shards", "Crystal Islands", 11585776, 12634360, 9416952, [
		1,
		1,
		1
	])
].map((x, id) => ({
	id,
	...x
}));
var BIOME = Object.fromEntries(BIOMES.map((x) => [x.key, x.id]));
var GRASS_RGB = new Uint8Array(BIOMES.length * 3);
var FOLIAGE_RGB = new Uint8Array(BIOMES.length * 3);
var WATER_RGB = new Uint8Array(BIOMES.length * 3);
for (const x of BIOMES) {
	const put = (a, c) => {
		a[x.id * 3] = c >> 16;
		a[x.id * 3 + 1] = c >> 8 & 255;
		a[x.id * 3 + 2] = c & 255;
	};
	put(GRASS_RGB, x.grass);
	put(FOLIAGE_RGB, x.foliage);
	put(WATER_RGB, x.water);
}
// src/world/gen/climate.ts
var newCol = () => ({
	h: 0,
	biome: 0,
	temp: 0,
	hum: 0,
	mount: 0,
	cont: 0,
	wet: 0
});
var BASE = [
	-1,
	48,
	-.55,
	60,
	-.22,
	82,
	-.1,
	92,
	-.03,
	97.5,
	.15,
	102,
	.5,
	112,
	1,
	126
];
var Climate = class {
	seed;
	nCont;
	nEro;
	nPv;
	nDet;
	nTemp;
	nHum;
	nRiv;
	nWeird;
	constructor(seed) {
		this.seed = seed;
		this.nCont = new Simplex(seed + 11);
		this.nEro = new Simplex(seed + 23);
		this.nPv = new Simplex(seed + 37);
		this.nDet = new Simplex(seed + 41);
		this.nTemp = new Simplex(seed + 53);
		this.nHum = new Simplex(seed + 67);
		this.nRiv = new Simplex(seed + 71);
		this.nWeird = new Simplex(seed + 83);
	}
	sample(x, z, o) {
		const cont = fbm2(this.nCont, x / 1150, z / 1150, 4) * 1.6 + .18;
		const ero = fbm2(this.nEro, x / 640, z / 640, 3) * 1.6;
		const pvRaw = fbm2(this.nPv, x / 270, z / 270, 4) * 1.5;
		const det = fbm2(this.nDet, x / 72, z / 72, 3);
		let temp = fbm2(this.nTemp, x / 1500, z / 1500, 3) * 1.5;
		const hum = fbm2(this.nHum, x / 1050, z / 1050, 3) * 1.5;
		const riv = Math.abs(fbm2(this.nRiv, x / 500, z / 500, 2));
		const weird = fbm2(this.nWeird, x / 520, z / 520, 2) * 1.5;
		const land = smoothstep(-.1, .02, cont);
		const mount = smoothstep(.12, .55, cont) * smoothstep(.12, -.42, ero);
		const hill = land * (.25 + .75 * smoothstep(.5, -.3, ero));
		const ridge = Math.max(0, 1 - Math.abs(pvRaw) * 2.2);
		let h = spline(cont, BASE) + det * (1.5 + 8 * hill) + mount * (Math.pow(ridge, 1.5) * 86 + pvRaw * 12 + 10);
		const rv = land * (1 - smoothstep(.3, .8, mount));
		const valley = smoothstep(.22, .05, riv) * rv;
		h = lerp(h, Math.min(h, 98 + (h - 96) * .35), valley * .8);
		h = lerp(h, 91.5, smoothstep(.055, .012, riv) * rv);
		const wet = smoothstep(.28, .5, hum) * smoothstep(-.25, .05, temp) * land * (1 - mount) * smoothstep(110, 102, h);
		h = lerp(h, 96.4 + det * 1.6, wet);
		temp -= Math.max(0, h - 136) * .011;
		const t = temp + (hash01(x, 1, z, this.seed) - .5) * .045;
		const m = hum + (hash01(x, 2, z, this.seed) - .5) * .045;
		let biome;
		if (cont < -.08 && h < 95) biome = BIOME.ocean;
		else if (mount > .4 && h > 154) biome = h > 184 - t * 16 ? BIOME.peaks : BIOME.crags;
		else if (h < 98.4 && cont < 0 && wet < .3 && t > -.4) biome = BIOME.beach;
		else if (t < -.5) biome = BIOME.tundra;
		else if (t < -.18) biome = BIOME.taiga;
		else if (t > .42) biome = m < -.12 ? BIOME.desert : m < .28 ? BIOME.savanna : BIOME.jungle;
		else if (wet > .5) biome = BIOME.swamp;
		else if (weird > .55) biome = BIOME.bloomvale;
		else if (m < -.25) biome = BIOME.plains;
		else if (m < .12) biome = weird < -.5 ? BIOME.plains : BIOME.forest;
		else if (m < .32) biome = BIOME.palewood;
		else biome = BIOME.forest;
		o.h = h;
		o.biome = biome;
		o.temp = temp;
		o.hum = hum;
		o.mount = mount;
		o.cont = cont;
		o.wet = wet;
	}
	tmp = newCol();
	sp = null;
	/** Where a new world starts, as x and z: the first gentle dry land on a spiral out from the origin. The walk takes up
	*  to about 2,000 samples, so it is made once for a climate and kept. */
	get spawn() {
		if (this.sp) return this.sp;
		const c = newCol();
		for (let r = 0; r < 3e3; r += 12) for (let a = 0; a < 8; a++) {
			const x = Math.round(Math.cos(a * .785 + r) * r), z = Math.round(Math.sin(a * .785 + r) * r);
			this.sample(x, z, c);
			if (c.biome !== BIOME.ocean && c.biome !== BIOME.beach && c.h > 98 && c.h < 136 && c.mount < .25) return this.sp = [x, z];
		}
		return this.sp = [0, 0];
	}
	heightAt(x, z) {
		this.sample(x, z, this.tmp);
		return Math.floor(this.tmp.h);
	}
	biomeAt(x, z) {
		this.sample(x, z, this.tmp);
		return this.tmp.biome;
	}
};
// src/world/gen/types.ts
/** Writes blocks using world coordinates, silently clipping to one chunk. Lets trees and
*  structures be stamped identically from every chunk they overlap. */
var ChunkWriter = class {
	blocks;
	ox;
	oz;
	ents = [];
	constructor(blocks, ox, oz) {
		this.blocks = blocks;
		this.ox = ox;
		this.oz = oz;
	}
	inside(x, y, z) {
		const lx = x - this.ox, lz = z - this.oz;
		return lx >= 0 && lx < 16 && lz >= 0 && lz < 16 && y >= 0 && y < 256;
	}
	get(x, y, z) {
		const lx = x - this.ox, lz = z - this.oz;
		if (lx < 0 || lx >= 16 || lz < 0 || lz >= 16 || y < 0 || y >= 256) return -1;
		return this.blocks[(lz << 4 | lx) << 8 | y];
	}
	set(x, y, z, id) {
		const lx = x - this.ox, lz = z - this.oz;
		if (lx < 0 || lx >= 16 || lz < 0 || lz >= 16 || y < 1 || y >= 252) return;
		this.blocks[(lz << 4 | lx) << 8 | y] = id;
	}
	/** Set only where the cell is air or another replaceable block. */
	soft(x, y, z, id) {
		const lx = x - this.ox, lz = z - this.oz;
		if (lx < 0 || lx >= 16 || lz < 0 || lz >= 16 || y < 1 || y >= 252) return;
		const i = (lz << 4 | lx) << 8 | y;
		if (T_REPLACE[this.blocks[i]]) this.blocks[i] = id;
	}
	fill(x0, y0, z0, x1, y1, z1, id) {
		const ax = Math.max(x0, this.ox), bx = Math.min(x1, this.ox + 16 - 1);
		const az = Math.max(z0, this.oz), bz = Math.min(z1, this.oz + 16 - 1);
		for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) for (let y = y0; y <= y1; y++) this.set(x, y, z, id);
	}
	ent(x, y, z, kind, data = "") {
		if (this.inside(x, y, z)) this.ents.push({
			x,
			y,
			z,
			kind,
			data
		});
	}
};
// src/world/gen/sky.ts
var Sky = class {
	seed;
	mask;
	lift;
	d3;
	nB;
	constructor(seed) {
		this.seed = seed;
		this.mask = new Simplex(seed + 701);
		this.lift = new Simplex(seed + 703);
		this.d3 = new Simplex(seed + 707);
		this.nB = new Simplex(seed + 709);
	}
	shards(wx, wz) {
		return fbm2(this.nB, wx / 260, wz / 260, 2) > .2;
	}
	/** The lowest and highest cell of an island layer (0 low, 1 high) in the column, or null where that layer is absent. */
	layer(wx, wz, layer) {
		const m = fbm2(this.mask, wx / (layer ? 70 : 110) + layer * 40, wz / (layer ? 70 : 110), 3) * 1.5 - (layer ? .42 : .18);
		if (m <= 0) return null;
		const centre = (layer ? 168 : 120) + fbm2(this.lift, wx / 200 + layer * 9, wz / 200, 2) * 16;
		const up = Math.min(5, m * 9) + this.d3.n2(wx / 18, wz / 18) * 1.2, down = Math.min(26, m * 44) * (.7 + this.d3.n2(wx / 9 + 5, wz / 9) * .3);
		return [Math.floor(centre - down), Math.floor(centre + up)];
	}
};
var skies = /* @__PURE__ */ new Map();
function skyOf(seed) {
	let s = skies.get(seed);
	if (!s) {
		if (skies.size > 16) skies.clear();
		s = new Sky(seed);
		skies.set(seed, s);
	}
	return s;
}
/** `shards`: the column is of `rift_shards`. `top`: the highest top of its island layers, -1 where it has none, as the
*  generator keeps it. `turf`: the generator set `skyturf` in that cell; a layer so thin that its foot lies over its
*  top sets no cell, though its top still counts. */
function skyColumn(seed, wx, wz) {
	const s = skyOf(seed);
	let top = -1, turf = false;
	for (let layer = 0; layer < 2; layer++) {
		const l = s.layer(wx, wz, layer);
		if (!l) continue;
		if (l[1] > top) {
			top = l[1];
			turf = Math.max(2, l[0]) <= l[1];
		} else if (l[1] === top && Math.max(2, l[0]) <= l[1]) turf = true;
	}
	return {
		shards: s.shards(wx, wz),
		top,
		turf
	};
}
// src/world/gen/traces.ts
/** +x, +z, -x, -z: the four directions in the order the rows name them. */
var DIRS = [
	[1, 0],
	[0, 1],
	[-1, 0],
	[0, -1]
];
var GEN_TRACES = 2;
var BLOCK_KEYS = BLOCKS.map((b) => b.key);
var region = (t, v) => Math.floor(v / (t.cell * 16));
var col = newCol();
/** The cell at `SEA` of a column under water is ice (overworld.ts, the solid columns). */
function iceAt(cl, x, z, seed) {
	cl.sample(x, z, col);
	return col.temp < -.52 + (hash01(x, 3, z, seed) - .5) * .06;
}
var lines = /* @__PURE__ */ new Map();
var STONES_MAX = 120;
/** What a line keeps clear of: the origins of the rows A.3 names, each with its radius plus 2, and of the dungeons, whose
*  dressed stone under the sea floor would stand in a column of the line at another height than the waterline. */
function obstacles(fx, fz, dx, dz, seed, cl, gen) {
	const l = [];
	const ex = fx + dx * 2 * STONES_MAX, ez = fz + dz * 2 * STONES_MAX;
	const x0 = Math.min(fx, ex), x1 = Math.max(fx, ex), z0 = Math.min(fz, ez), z1 = Math.max(fz, ez);
	for (const u of STRUCTS) {
		if (u.dim !== 0 || u.walks || (u.since ?? 1) > gen) continue;
		if (!(u.key === "village" || u.key === "ruin" || u.key === "dungeon" || u.key.startsWith("arena") || u.site)) continue;
		const d = u.radius + 2, size = u.cell * 16;
		for (let rz = Math.floor((z0 - d) / size); rz <= Math.floor((z1 + d) / size); rz++) for (let rx = Math.floor((x0 - d) / size); rx <= Math.floor((x1 + d) / size); rx++) {
			const o = structAt(u, rx, rz, seed, cl, gen);
			if (o) l.push([
				o[0],
				o[2],
				d
			]);
		}
	}
	return l;
}
/** The line of the crossing of region (rx, rz) with origin (x, z), or null where the row's test fails. `raw`: the line
*  as another crossing sees it, without the rule that it gives way to the lines of the crossings before it. */
function walkLine(t, rx, rz, x, z, seed, cl, gen, raw) {
	if (cl.biomeAt(x, z) !== BIOME.ocean || cl.heightAt(x, z) >= 94) return null;
	const [dx, dz] = DIRS[Math.floor(hash01(rx, t.salt + 3, rz, seed) * 4)];
	let back = 0;
	for (let k = 1; k <= 48 && !back; k++) if (cl.heightAt(x - k * dx, z - k * dz) >= 96) back = k;
	if (!back) return null;
	const sx = x - back * dx, sz = z - back * dz;
	let k0 = 1;
	while (cl.biomeAt(sx + k0 * dx, sz + k0 * dz) !== BIOME.ocean) k0++;
	const fx = sx + k0 * dx, fz = sz + k0 * dz;
	const r = mulberry32(hashInt(rx, t.salt, rz, seed)), count = 16 + Math.floor(r() * 57), runOn = r() < 1 / 6;
	const obs = obstacles(fx, fz, dx, dz, seed, cl, gen);
	const before = [];
	if (!raw) for (let qz = rz - 2; qz <= rz + 2; qz++) for (let qx = rx - 2; qx <= rx + 2; qx++) {
		if (!(qz < rz || qz === rz && qx < rx)) continue;
		const l = crossingLine(qx, qz, seed, cl, gen, true);
		if (l) before.push(l);
	}
	/** The walk stops at column `i` (index 0 is the first stone's). */
	const stops = (i) => {
		const cx = fx + i * dx, cz = fz + i * dz;
		if (cl.heightAt(cx, cz) >= 96 || cl.biomeAt(cx, cz) !== BIOME.ocean || iceAt(cl, cx, cz, seed)) return true;
		for (const [ox, oz, d] of obs) if (Math.abs(cx - ox) <= d && Math.abs(cz - oz) <= d) return true;
		for (const l of before) {
			const ex = l.x + l.dx * l.last, ez = l.z + l.dz * l.last;
			const nx = Math.max(Math.min(l.x, ex), Math.min(Math.max(l.x, ex), cx)), nz = Math.max(Math.min(l.z, ez), Math.min(Math.max(l.z, ez), cz));
			if (Math.abs(nx - cx) <= 1 && Math.abs(nz - cz) <= 1) return true;
		}
		return false;
	};
	for (let i = 0; i < 5; i++) if (stops(i)) return null;
	let stones = 0, last = 0;
	for (let i = 0; !stops(i); i++) {
		if (i % 2) continue;
		stones++;
		last = i;
		if (!runOn && stones === count || stones === STONES_MAX) break;
	}
	return {
		x: fx,
		z: fz,
		dx,
		dz,
		last,
		shore: [sx, sz]
	};
}
/** The line of the crossing of a region, or null where it has none. */
function crossingLine(rx, rz, seed, cl, gen, raw = false) {
	const t = CROSSING, k = `${rx},${rz},${seed},${gen},${raw ? 1 : 0}`;
	const hit = lines.get(k);
	if (hit !== void 0) return hit;
	const o = raw ? structBase(t, rx, rz, seed, cl, gen) : structAt(t, rx, rz, seed, cl, gen);
	const l = o ? walkLine(t, rx, rz, o[0], o[2], seed, cl, gen, raw) : null;
	if (lines.size > 2e4) lines.clear();
	lines.set(k, l);
	return l;
}
var CROSSING = {
	key: "crossing",
	dim: 0,
	cell: 16,
	chance: .5,
	radius: 2,
	salt: 157,
	y: 96,
	since: GEN_TRACES,
	site: true,
	walks: true,
	long: true,
	reach: 240,
	fits(x, z, cl, seed, gen, base) {
		return !!cl && !!walkLine(this, region(this, x), region(this, z), x, z, seed, cl, gen, base);
	},
	sight: {
		dist: 12,
		near: 48,
		point(o, cl, seed, gen) {
			const l = cl && crossingLine(region(CROSSING, o[0]), region(CROSSING, o[2]), seed, cl, gen);
			return l ? [
				l.x,
				96,
				l.z
			] : null;
		}
	},
	build(w, x, _y, z, _r, cl, seed, gen) {
		const l = crossingLine(region(this, x), region(this, z), seed, cl, gen);
		if (!l) return;
		for (let i = 0; i <= l.last; i += 2) w.set(l.x + l.dx * i, 96, l.z + l.dz * i, B.wardstone);
		w.set(l.x + l.dx * l.last, 97, l.z + l.dz * l.last, B.wardstone);
	}
};
var VILLAGE_NEAR = 160;
/** A pan is clean where the origin of a village lies within 160 strides. */
function panClean(x, z, seed, cl, gen) {
	const v = structRow("village");
	return regionsNear(v, x, z, VILLAGE_NEAR, (rx, rz) => {
		const o = structAt(v, rx, rz, seed, cl, gen);
		return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 <= 25600;
	});
}
/** Every cell from `y0` up to BUILD_MAX of a column is air. */
function clearUp(w, x, y0, z) {
	if (!w.inside(x, 0, z)) return;
	for (let y = y0; y <= 250; y++) w.set(x, y, z, 0);
}
var PAN = {
	key: "pan",
	dim: 0,
	cell: 5,
	chance: .6,
	radius: 5,
	salt: 163,
	y: "surface",
	since: GEN_TRACES,
	site: true,
	sight: { dist: 12 },
	fits(x, z, cl) {
		if (!cl || cl.biomeAt(x, z) !== BIOME.beach) return false;
		const h = cl.heightAt(x, z);
		if (h < 96 || h > 98) return false;
		let lo = h, hi = h;
		for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
			const v = cl.heightAt(x + dx, z + dz);
			lo = Math.min(lo, v);
			hi = Math.max(hi, v);
		}
		if (hi - lo > 1) return false;
		for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
			if (Math.max(Math.abs(dx), Math.abs(dz)) !== 4) continue;
			const b = cl.biomeAt(x + dx, z + dz);
			if (b !== BIOME.beach && b !== BIOME.desert || cl.heightAt(x + dx, z + dz) < 96) return false;
		}
		return true;
	},
	build(w, x, y, z, _r, cl, seed, gen) {
		const clean = panClean(x, z, seed, cl, gen);
		for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
			const rim = Math.max(Math.abs(dx), Math.abs(dz)) === 3, cx = x + dx, cz = z + dz;
			for (let k = rim ? 1 : 2; k <= 3; k++) w.set(cx, y - k, cz, B.sandstone);
			if (rim) w.set(cx, y, cz, B.sandstone);
			else {
				w.set(cx, y - 1, cz, clean ? B.salt_crust : B.sandstone);
				w.set(cx, y, cz, clean ? 0 : B.sand);
			}
			clearUp(w, cx, y + 1, cz);
		}
	}
};
/** A fold's two runs: the turn (the first run's direction; the second goes along the next of the four) and the length
*  of each, as the build draws them. */
function foldRuns(x, z, seed) {
	const rx = region(FOLD, x), rz = region(FOLD, z), r = mulberry32(hashInt(rx, FOLD.salt, rz, seed));
	const n1 = 5 + Math.floor(r() * 5), n2 = 5 + Math.floor(r() * 5);
	return {
		turn: Math.floor(hash01(rx, FOLD.salt + 3, rz, seed) * 4),
		n: [n1, n2]
	};
}
var FOLD = {
	key: "fold",
	dim: 0,
	cell: 6,
	chance: .5,
	radius: 10,
	salt: 167,
	y: "surface",
	since: GEN_TRACES,
	site: true,
	sight: { dist: 12 },
	fits(x, z, cl, seed) {
		if (!cl || cl.biomeAt(x, z) !== BIOME.plains) return false;
		const h = cl.heightAt(x, z), { turn } = foldRuns(x, z, seed), a = DIRS[turn], b = DIRS[(turn + 1) % 4];
		const cols = [[x + a[0] + b[0], z + a[1] + b[1]]];
		for (let i = 0; i <= 8; i++) cols.push([x + a[0] * i, z + a[1] * i], [x + b[0] * i, z + b[1] * i]);
		return cols.every(([cx, cz]) => {
			const v = cl.heightAt(cx, cz);
			return v > 96 && Math.abs(v - h) <= 2;
		});
	},
	build(w, x, _y, z, _r, cl, seed) {
		const { turn, n } = foldRuns(x, z, seed);
		for (let k = 0; k < 2; k++) {
			const [dx, dz] = DIRS[(turn + k) % 4];
			for (let i = 0; i < n[k]; i++) {
				const cx = x + dx * i, cz = z + dz * i;
				if (!w.inside(cx, 0, cz)) continue;
				const h = cl.heightAt(cx, cz);
				w.set(cx, h + 1, cz, B.cobble);
				w.set(cx, h + 2, cz, B.cobble);
			}
		}
		const a = DIRS[turn], b = DIRS[(turn + 1) % 4], ox = x + a[0] + b[0], oz = z + a[1] + b[1];
		stampTree(w, 0, ox, cl.heightAt(ox, oz), oz, seed);
	}
};
var TREE_KEYS = [
	"oak",
	"pine",
	"pale",
	"kapok",
	"rose",
	"star"
];
var woody = null;
/** The leaves and logs of every kind of tree, which the round of a lone tree is cleared of. */
function isWoody(id) {
	if (!woody) {
		woody = /* @__PURE__ */ new Uint8Array(256);
		for (const k of TREE_KEYS) {
			woody[B[k + "_leaves"]] = 1;
			woody[B[k + "_log"]] = 1;
		}
	}
	return woody[id] === 1;
}
/** The island tree a lone tree is, as the island generator stamps one (dims.ts), drawn from the row's own `r`: the
*  trunk's height and the cells of the crown over the trunk's top, as offsets from the cell over the top. */
function loneTree(x, z, seed) {
	const r = mulberry32(hashInt(region(LONE_TREE, x), LONE_TREE.salt, region(LONE_TREE, z), seed)), th = 4 + (r() * 4 | 0), crown = [];
	for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
		const d = (dx * dx + dz * dz) / 8.5 + dy * dy / 4.6;
		if (d <= 1 && !(d > .6 && r() < .3)) crown.push([
			dx,
			th + 1 + dy,
			dz
		]);
	}
	return {
		th,
		crown
	};
}
/** Every column the crown hangs over has, in the cell over its top, the light of a leaf within four steps: the light
*  the spawn test (src/sim/spawn.ts) refuses a feeder in, as the simulation reckons light (src/sim/light.ts). A leaf
*  counts only where it stands clear over its own column's ground and plants, and only the crown's own light counts. */
function lightUnder(x, z, cl, seed) {
	const { th, crown } = loneTree(x, z, seed), h0 = cl.heightAt(x, z), hs = /* @__PURE__ */ new Map();
	const ht = (dx, dz) => {
		const k = dx * 16 + dz;
		let v = hs.get(k);
		if (v === void 0) {
			v = cl.heightAt(x + dx, z + dz);
			hs.set(k, v);
		}
		return v;
	};
	const leaves = crown.map(([dx, dy, dz]) => [
		dx,
		h0 + dy,
		dz
	]).filter(([dx, y, dz]) => y > ht(dx, dz) + 1 && !(dx === 0 && dz === 0 && y <= h0 + th));
	const under = new Set(leaves.map(([dx, , dz]) => dx * 16 + dz));
	for (const k of under) {
		const dx = Math.round(k / 16), dz = k - dx * 16, y = ht(dx, dz) + 1;
		if (!leaves.some(([lx, ly, lz]) => Math.abs(lx - dx) + Math.abs(ly - y) + Math.abs(lz - dz) <= 4)) return false;
	}
	return true;
}
var LONE_TREE = {
	key: "lone_tree",
	dim: 0,
	cell: 10,
	chance: .5,
	radius: 8,
	salt: 173,
	y: "surface",
	dry: true,
	since: GEN_TRACES,
	site: true,
	sight: { dist: 12 },
	fits(x, z, cl, seed) {
		return !!cl && cl.biomeAt(x, z) === BIOME.bloomvale && lightUnder(x, z, cl, seed);
	},
	build(w, x, _y, z, _r, cl, seed) {
		for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
			const d = dx * dx + dz * dz, cx = x + dx, cz = z + dz;
			if (d > 36 || !w.inside(cx, 0, cz)) continue;
			const h = cl.heightAt(cx, cz);
			for (let y = h + 1; y <= 250; y++) if (isWoody(w.get(cx, y, cz))) w.set(cx, y, cz, 0);
			if (d > 9 && w.get(cx, h, cz) === B.grass) w.set(cx, h + 1, cz, (dx + dz) % 2 === 0 ? B.flower_white : B.flower_blue);
		}
		for (const [dx, dz, f] of [[
			4,
			0,
			B.flower_white
		], [
			-4,
			1,
			B.flower_blue
		]]) {
			const h = cl.heightAt(x + dx, z + dz);
			w.set(x + dx, h, z + dz, B.grass);
			w.set(x + dx, h + 1, z + dz, f);
		}
		const { th, crown } = loneTree(x, z, seed), h0 = cl.heightAt(x, z);
		for (const [dx, dy, dz] of crown) w.soft(x + dx, h0 + dy, z + dz, B.star_leaves);
		for (let k = 1; k <= th; k++) w.set(x, h0 + k, z, B.star_log);
	}
};
/** The four directions and the four between them. */
var DIRS8 = [
	[1, 0],
	[0, 1],
	[-1, 0],
	[0, -1],
	[1, 1],
	[-1, 1],
	[-1, -1],
	[1, -1]
];
/** The direction and the count of a line of prints, as the build draws them. */
function printsLine(x, z, seed) {
	const r = mulberry32(hashInt(region(PRINTS, x), PRINTS.salt, region(PRINTS, z), seed));
	return {
		d: DIRS8[Math.floor(r() * 8)],
		count: 7 + Math.floor(r() * 7)
	};
}
var PRINTS = {
	key: "prints",
	dim: 0,
	cell: 4,
	chance: .5,
	radius: 19,
	salt: 179,
	y: "surface",
	since: GEN_TRACES,
	site: true,
	sight: { dist: 12 },
	fits(x, z, cl, seed, gen, base) {
		if (!cl) return false;
		for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
			if (dx * dx + dz * dz > 36) continue;
			if (cl.biomeAt(x + dx, z + dz) !== BIOME.tundra || cl.heightAt(x + dx, z + dz) <= 96) return false;
		}
		for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (hash01(x + dx, 20, z + dz, seed) < .003) return false;
		if (base) return true;
		const rx = region(this, x), rz = region(this, z);
		for (let qz = rz - 1; qz <= rz + 1; qz++) for (let qx = rx - 1; qx <= rx + 1; qx++) {
			if (qx === rx && qz === rz) continue;
			const o = structBase(this, qx, qz, seed, cl, gen);
			if (o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < 1024) return false;
		}
		return true;
	},
	build(w, x, _y, z, _r, cl, seed) {
		const { d, count } = printsLine(x, z, seed);
		for (let i = 0; i < count; i++) {
			const cx = x + d[0] * i, cz = z + d[1] * i;
			if (i >= 3 && cl.biomeAt(cx, cz) !== BIOME.tundra) break;
			if (!w.inside(cx, 0, cz)) continue;
			const h = cl.heightAt(cx, cz);
			if (i < 3) {
				w.set(cx, h, cz, B.snowy_grass);
				w.set(cx, h + 1, cz, B.snow_prints);
				continue;
			}
			const top = w.get(cx, h, cz);
			if (top === B.snowy_grass || top === B.snow) w.set(cx, h + 1, cz, B.snow_prints);
		}
	}
};
/** The houses and the three stacks of fuel of a fire ring, as the build draws them: each stack as the column of its
*  corner nearest the fire and the signs of the steps outward. */
function fireRing(x, z, seed) {
	const r = mulberry32(hashInt(region(FIRE_RING, x), FIRE_RING.salt, region(FIRE_RING, z), seed));
	const n = 6 + Math.floor(r() * 5), a0 = r() * Math.PI * 2, part = Math.PI * 2 / n, houses = [];
	for (let i = 0; i < n; i++) {
		const b = a0 + i * part, c = Math.cos(b), s = Math.sin(b);
		houses.push({
			hx: x + Math.round(c * 11),
			hz: z + Math.round(s * 11),
			face: Math.abs(c) > Math.abs(s) ? c > 0 ? 1 : 0 : s > 0 ? 3 : 2
		});
	}
	return {
		houses,
		stacks: [
			0,
			Math.floor(n / 3),
			Math.floor(2 * n / 3)
		].map((i, k) => {
			const a = a0 + (i + .5) * part, c = Math.cos(a), s = Math.sin(a);
			return {
				cx: x + Math.round(c * 6),
				cz: z + Math.round(s * 6),
				sx: c < 0 ? -1 : 1,
				sz: s < 0 ? -1 : 1,
				log: k < 2 ? B.kapok_log : B.oak_log
			};
		})
	};
}
var FIRE_CLEAR = 64;
var DUNGEON_SQUARE = 44;
var FIRE_RING = {
	key: "fire_ring",
	dim: 0,
	cell: 20,
	chance: .6,
	radius: 16,
	salt: 191,
	y: "surface",
	dry: true,
	since: GEN_TRACES,
	site: true,
	sight: {
		dist: 16,
		point: (o) => [
			o[0],
			o[1] + 1,
			o[2]
		]
	},
	fits(x, z, cl, seed, gen) {
		if (!cl || cl.biomeAt(x, z) !== BIOME.desert) return false;
		const a = cl.heightAt(x + 14, z), b = cl.heightAt(x - 14, z), c = cl.heightAt(x, z + 14), d = cl.heightAt(x, z - 14);
		if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 9 || Math.min(a, b, c, d) < 96) return false;
		for (const u of STRUCTS) {
			if (u.dim !== 0 || (u.since ?? 1) > gen) continue;
			if (u.key === "dungeon") {
				if (regionsNear(u, x, z, DUNGEON_SQUARE * 1.5, (rx, rz) => {
					const o = structAt(u, rx, rz, seed, cl, gen);
					return !!o && Math.abs(o[0] - x) <= DUNGEON_SQUARE && Math.abs(o[2] - z) <= DUNGEON_SQUARE;
				})) return false;
				continue;
			}
			if (!(u.key === "village" || u.key === "ruin" || u.key.startsWith("arena"))) continue;
			if (regionsNear(u, x, z, FIRE_CLEAR, (rx, rz) => {
				const o = structAt(u, rx, rz, seed, cl, gen);
				return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < 4096;
			})) return false;
		}
		return true;
	},
	build(w, x, y, z, _r, cl, seed) {
		for (let dz = -15; dz <= 15; dz++) for (let dx = -15; dx <= 15; dx++) {
			const d = dx * dx + dz * dz, cx = x + dx, cz = z + dz;
			if (d > 225 || !w.inside(cx, 0, cz)) continue;
			const h = cl.heightAt(cx, cz);
			for (let k = Math.min(y - 4, h + 1); k <= y - 1; k++) w.set(cx, k, cz, B.sandstone);
			w.set(cx, y, cz, d <= 25 ? B.ash_glass : B.sand);
			clearUp(w, cx, y + 1, cz);
		}
		w.set(x, y + 1, z, B.great_fire);
		w.ent(x, y + 1, z, "fire");
		const { houses, stacks } = fireRing(x, z, seed);
		for (const { hx, hz, face } of houses) {
			for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
				const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
				w.set(hx + dx, y, hz + dz, B.sandstone);
				w.set(hx + dx, y + 3, hz + dz, B.sandstone);
				for (let k = 1; k <= 2; k++) w.set(hx + dx, y + k, hz + dz, edge ? B.sandstone_bricks : 0);
			}
			const ox = face === 0 ? 2 : face === 1 ? -2 : 0, oz = face === 2 ? 2 : face === 3 ? -2 : 0, door = face < 2 ? B.door_z : B.door_x;
			w.set(hx + ox, y + 1, hz + oz, door);
			w.set(hx + ox, y + 2, hz + oz, door);
		}
		for (const s of stacks) for (const [a, b] of [
			[0, 0],
			[s.sx, 0],
			[0, s.sz],
			[s.sx, s.sz]
		]) for (let k = 1; k <= 2; k++) w.set(s.cx + a, y + k, s.cz + b, s.log);
	}
};
var logs = null;
var isLog = (id) => {
	if (!logs) {
		logs = /* @__PURE__ */ new Uint8Array(256);
		for (const k of TREE_KEYS) logs[B[k + "_log"]] = 1;
	}
	return logs[id] === 1;
};
/** The height of a tree floor over the ground at its origin, as the build draws it. */
function treeFloorRise(x, z, seed) {
	return 7 + Math.floor(mulberry32(hashInt(region(TREE_FLOOR, x), TREE_FLOOR.salt, region(TREE_FLOOR, z), seed))() * 4);
}
var TREE_FLOOR = {
	key: "tree_floor",
	dim: 0,
	cell: 6,
	chance: .5,
	radius: 4,
	salt: 197,
	y: "surface",
	dry: true,
	since: GEN_TRACES,
	site: true,
	sight: { dist: 12 },
	fits(x, z, cl) {
		if (!cl || cl.biomeAt(x, z) !== BIOME.jungle) return false;
		const h = cl.heightAt(x, z);
		for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(cl.heightAt(x + dx, z + dz) - h) > 2) return false;
		return true;
	},
	build(w, x, _y, z, _r, cl, seed) {
		const F = cl.heightAt(x, z) + treeFloorRise(x, z, seed);
		for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
			const cx = x + dx, cz = z + dz;
			if (!w.inside(cx, 0, cz)) continue;
			if (!isLog(w.get(cx, F, cz))) w.set(cx, F, cz, B.kapok_planks);
			for (let k = 1; k <= 3; k++) if (BLOCK_KEYS[w.get(cx, F + k, cz)]?.endsWith("_leaves")) w.set(cx, F + k, cz, 0);
		}
		for (const [dx, dz, id] of [
			[
				-2,
				-2,
				B.lantern
			],
			[
				1,
				0,
				B.crate
			],
			[
				1,
				1,
				B.bedroll
			]
		]) {
			w.set(x + dx, F, z + dz, B.kapok_planks);
			w.set(x + dx, F + 1, z + dz, id);
		}
		w.ent(x + 1, F + 1, z, "crate", "crate");
	}
};
/** The cut of a quarry: `d`, the direction of the most rise to 8 strides out (the first on a tie), and `p`, that
*  direction turned a quarter to the left. A cell of the cut is `origin + a d + b p`. */
function quarryAxes(x, z, cl) {
	const y = cl.heightAt(x, z);
	let best = 0, rise = -Infinity;
	for (let i = 0; i < 4; i++) {
		const v = cl.heightAt(x + DIRS[i][0] * 8, z + DIRS[i][1] * 8) - y;
		if (v > rise) {
			rise = v;
			best = i;
		}
	}
	return {
		d: DIRS[best],
		p: DIRS[(best + 3) % 4],
		rise
	};
}
var QUARRY = {
	key: "quarry",
	dim: 0,
	cell: 8,
	chance: .5,
	radius: 9,
	salt: 211,
	y: "surface",
	since: GEN_TRACES,
	site: true,
	sight: { dist: 12 },
	fits(x, z, cl) {
		if (!cl || cl.biomeAt(x, z) !== BIOME.crags) return false;
		const y = cl.heightAt(x, z);
		if (y < 116) return false;
		const { d, p, rise } = quarryAxes(x, z, cl);
		if (rise < 5) return false;
		for (let b = -3; b <= 3; b++) if (cl.heightAt(x + 7 * d[0] + b * p[0], z + 7 * d[1] + b * p[1]) < y + 3) return false;
		return true;
	},
	build(w, x, y, z, _r, cl) {
		const { d, p } = quarryAxes(x, z, cl), at = (a, b) => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
		for (let a = 1; a <= 6; a++) for (let b = -3; b <= 3; b++) {
			const [cx, cz] = at(a, b);
			if (!w.inside(cx, 0, cz)) continue;
			const h = cl.heightAt(cx, cz);
			for (let k = h + 1; k <= y; k++) w.set(cx, k, cz, B.stone);
			w.set(cx, y, cz, B.stone);
			clearUp(w, cx, y + 1, cz);
		}
		const face = (a, b) => {
			const [cx, cz] = at(a, b);
			if (!w.inside(cx, 0, cz)) return;
			const h = cl.heightAt(cx, cz);
			for (let k = y + 1; k <= h; k++) w.set(cx, k, cz, B.stone);
		};
		for (let b = -4; b <= 4; b++) face(7, b);
		for (let a = 1; a <= 6; a++) {
			face(a, -4);
			face(a, 4);
		}
		const [rx, rz] = at(1, 0);
		w.set(rx, y + 1, rz, B.rough_block);
	}
};
var COLUMN_TOP = 242;
/** The column of a summit: the moved origin (the highest column within 6 strides, the first in a scan from -6 to 6, z
*  then x, on a tie), its ground `h`, and the height of the column, cut short at COLUMN_TOP. */
function summitColumn(x, z, cl, seed) {
	let mx = x, mz = z, h = -1;
	for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
		const v = cl.heightAt(x + dx, z + dz);
		if (v > h) {
			h = v;
			mx = x + dx;
			mz = z + dz;
		}
	}
	const n = 30 + Math.floor(mulberry32(hashInt(region(COLUMN, x), COLUMN.salt, region(COLUMN, z), seed))() * 41);
	return {
		x: mx,
		z: mz,
		h,
		n: Math.min(n, COLUMN_TOP - h)
	};
}
var COLUMN = {
	key: "column",
	dim: 0,
	cell: 8,
	chance: .4,
	radius: 8,
	salt: 223,
	y: "surface",
	since: GEN_TRACES,
	site: true,
	sight: {
		dist: 12,
		point: (o, cl, seed) => {
			const c = summitColumn(o[0], o[2], cl, seed);
			return [
				c.x,
				c.h + 1,
				c.z
			];
		}
	},
	fits(x, z, cl, seed) {
		if (!cl || cl.biomeAt(x, z) !== BIOME.peaks) return false;
		const c = summitColumn(x, z, cl, seed);
		if (c.n < 10 || cl.heightAt(c.x + 1, c.z) < c.h - 2 || cl.heightAt(c.x - 1, c.z) < c.h - 2) return false;
		for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) if (cl.heightAt(c.x + dx, c.z + dz) > c.h) return false;
		return true;
	},
	build(w, x, _y, z, _r, cl, seed) {
		const c = summitColumn(x, z, cl, seed);
		for (let k = 1; k <= c.n; k++) w.set(c.x, c.h + k, c.z, B.cobble);
		w.set(c.x + 1, cl.heightAt(c.x + 1, c.z) + 1, c.z, B.bedroll);
		w.set(c.x - 1, cl.heightAt(c.x - 1, c.z) + 1, c.z, B.torch);
	}
};
var SHAFT_DUNGEON = 50;
var SOLID_OPAQUE = (id) => T_SOLID[id] === 1 && T_OPAQUE[id] === 1;
/** `T`, one over the highest ground of the sixteen columns of a shaft and its ring. */
function shaftTop(x, z, cl) {
	let h = -1;
	for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) h = Math.max(h, cl.heightAt(x + dx, z + dz));
	return h + 1;
}
var SHAFT = {
	key: "shaft",
	dim: 0,
	cell: 16,
	chance: .4,
	radius: 3,
	salt: 233,
	y: "surface",
	dry: true,
	since: GEN_TRACES,
	site: true,
	sight: {
		dist: 12,
		point: (o, cl) => [
			o[0],
			cl.heightAt(o[0], o[2]) + 1,
			o[2]
		]
	},
	fits(x, z, cl, seed, gen) {
		if (!cl) return false;
		const bio = cl.biomeAt(x, z);
		if (bio === BIOME.ocean || bio === BIOME.beach || bio === BIOME.swamp) return false;
		let lo = Infinity, hi = -Infinity;
		for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) {
			const h = cl.heightAt(x + dx, z + dz);
			lo = Math.min(lo, h);
			hi = Math.max(hi, h);
		}
		if (hi - lo > 1) return false;
		const sp = cl.spawn;
		if ((sp[0] - x) ** 2 + (sp[1] - z) ** 2 < 9216) return false;
		const du = structRow("dungeon");
		return !regionsNear(du, x, z, SHAFT_DUNGEON, (rx, rz) => {
			const o = structAt(du, rx, rz, seed, cl, gen);
			return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < 2500;
		});
	},
	build(w, x, _y, z, _r, cl) {
		const T = shaftTop(x, z, cl);
		for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) {
			const cx = x + dx, cz = z + dz;
			if (!w.inside(cx, 0, cz)) continue;
			const h = cl.heightAt(cx, cz), shaft = dx >= 0 && dx <= 1 && dz >= 0 && dz <= 1;
			for (let y = h + 1; y <= 250; y++) if (isWoody(w.get(cx, y, cz))) w.set(cx, y, cz, 0);
			if (shaft) {
				for (let y = h + 1; y <= T; y++) w.set(cx, y, cz, 0);
				let y = h;
				for (; y > 0 && w.get(cx, y, cz) !== B.bedrock; y--) w.set(cx, y, cz, 0);
				if (dx === 0 && dz === 0) {
					w.set(cx, y + 1, cz, B.chest);
					w.ent(cx, y + 1, cz, "chest", "shaft");
				}
				continue;
			}
			for (let y = 1; y < T; y++) if (!SOLID_OPAQUE(w.get(cx, y, cz))) w.set(cx, y, cz, B.wardstone);
			w.set(cx, T, cz, B.wardstone);
		}
	}
};
/** A column of the islands where the generator raises a spire of crystal (dims.ts): shard country, island turf on top
*  over the highest cloud, and the spire's draw. */
function spireColumn(seed, wx, wz) {
	const c = skyColumn(seed, wx, wz);
	return c.shards && c.turf && c.top > 108 && hash01(wx, 5, wz, seed) < .03 ? c : null;
}
var STUMP = {
	key: "stump",
	dim: 2,
	cell: 3,
	chance: .8,
	radius: 4,
	salt: 229,
	y: 150,
	since: GEN_TRACES,
	site: true,
	sight: {
		dist: 12,
		point(o, _cl, seed) {
			for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
				if (dx * dx + dz * dz > 9) continue;
				const c = spireColumn(seed, o[0] + dx, o[2] + dz);
				if (c) return [
					o[0] + dx,
					c.top + 1,
					o[2] + dz
				];
			}
			return null;
		}
	},
	fits(x, z, _cl, seed, gen) {
		let near = 0, ring = 0;
		for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
			const d = dx * dx + dz * dz;
			if (d > 81) continue;
			if (!skyOf(seed).shards(x + dx, z + dz)) return false;
			if (d <= 36 && spireColumn(seed, x + dx, z + dz)) {
				if (d <= 9) near++;
				else ring++;
			}
		}
		if (near < 2 || ring < 1) return false;
		const c2 = structRow("cache2");
		return !regionsNear(c2, x, z, 12, (rx, rz) => {
			const o = structAt(c2, rx, rz, seed, null, gen);
			return !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 <= 144;
		});
	},
	build(w, x, _y, z) {
		for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
			const cx = x + dx, cz = z + dz;
			if (dx * dx + dz * dz > 9 || !w.inside(cx, 0, cz)) continue;
			let inRun = false;
			for (let y = 90; y <= 200; y++) {
				if (w.get(cx, y, cz) !== B.prism_crystal) {
					inRun = false;
					continue;
				}
				if (inRun) w.set(cx, y, cz, 0);
				else inRun = true;
			}
		}
	}
};
var ROUND = 18;
var LAMPS = [
	10,
	14,
	18
];
/** What a vault's row keeps clear of: the rounds of the killing floors of the hollow near it, and the cells of the
*  vault of the next region along z. */
function lampBounds(x, z, seed, gen) {
	const a4 = structRow("arena4"), c1 = structRow("cache1"), floors = [];
	regionsNear(a4, x, z, LAMP_ROW.reach + ROUND, (rx, rz) => {
		const o = structAt(a4, rx, rz, seed, null, gen);
		if (o) floors.push(o);
		return false;
	});
	const n = structAt(c1, region(c1, x), region(c1, z) + 1, seed, null, gen);
	return {
		round: (cx, cz) => floors.some((o) => (cx - o[0]) ** 2 + (cz - o[2]) ** 2 <= 324),
		vault: (cx, cy, cz) => !!n && Math.abs(cx - n[0]) <= 3 && Math.abs(cz - n[2]) <= 3 && cy >= n[1] - 1 && cy <= n[1] + 4
	};
}
var KEEP = (id) => id === B.wardstone || id === B.chest || id === B.brood_nest;
/** The vault at (x, y, z) has its row to see: the whole passage, its three lamps and the rock over them lie outside
*  every round and every cell of the next vault, so all of it is built as the row gives it. */
function lampRowSeen(x, y, z, seed, gen) {
	const b = lampBounds(x, z, seed, gen);
	for (let dz = 4; dz <= 23; dz++) for (let dx = -1; dx <= 1; dx++) {
		if (b.round(x + dx, z + dz)) return false;
		for (let k = 0; k <= 3; k++) if ((k < 3 || dx === 0) && b.vault(x + dx, y + k, z + dz)) return false;
	}
	return true;
}
var LAMP_ROW = {
	key: "lamp_row",
	dim: 1,
	cell: 6,
	chance: .6,
	radius: 5,
	salt: 137,
	y: "under",
	since: GEN_TRACES,
	long: true,
	reach: 24,
	fits(x, z, cl, seed, gen, base) {
		return structRow("cache1").fits(x, z, cl, seed, gen, base);
	},
	sight: {
		dist: 12,
		near: 10,
		point: (o, _cl, seed, gen) => lampRowSeen(o[0], o[1], o[2], seed, gen) ? [
			o[0],
			o[1] + 2,
			o[2] + 10
		] : null
	},
	build(w, x, y, z, _r, _cl, seed, gen) {
		const b = lampBounds(x, z, seed, gen);
		for (let dz = 4; dz <= 23; dz++) for (let dx = -1; dx <= 1; dx++) {
			const cx = x + dx, cz = z + dz;
			if (!w.inside(cx, 0, cz) || b.round(cx, cz)) continue;
			for (let k = 0; k <= 2; k++) if (!b.vault(cx, y + k, cz) && !KEEP(w.get(cx, y + k, cz))) w.set(cx, y + k, cz, 0);
		}
		for (const dz of LAMPS) {
			const cz = z + dz;
			if (!w.inside(x, 0, cz) || b.round(x, cz)) continue;
			if (!b.vault(x, y + 2, cz)) w.set(x, y + 2, cz, B.sporelamp);
			if (!b.vault(x, y + 3, cz) && !KEEP(w.get(x, y + 3, cz))) w.set(x, y + 3, cz, B.gloomstone);
		}
	}
};
// src/data/stores.ts
var STORE_SPECS = {
	sea_store: {
		rooms: 6,
		shell: "wardstone",
		fittedRoom: 5,
		nests: [[1, "stonegnawer"], [3, "rustbound"]],
		fill: [],
		chests: [[5, "sea_inner"], [4, "sea"]]
	},
	mud_store: {
		rooms: 4,
		shell: "fitted_stone",
		fittedRoom: null,
		nests: [
			[0, "bog_lurker"],
			[1, "bog_lurker"],
			[2, "bog_lurker"],
			[3, "bog_lurker"]
		],
		fill: [
			[
				0,
				"mud",
				2
			],
			[
				1,
				"mud",
				2
			],
			[
				2,
				"mud",
				2
			],
			[
				3,
				"mud",
				3
			]
		],
		chests: [[3, "mud"]],
		elderRoom: 3
	},
	quarry_store: {
		rooms: 2,
		shell: "rough_block",
		fittedRoom: 1,
		nests: [[0, "stonegnawer"], [1, "stonegnawer"]],
		fill: [],
		chests: [[1, "quarry_inner"]]
	},
	sand_store: {
		rooms: 4,
		shell: "wardstone",
		fittedRoom: null,
		nests: [[3, "cinder_wisp"]],
		fill: [
			[
				0,
				"sand",
				3
			],
			[
				1,
				"sand",
				3
			],
			[
				2,
				"sand",
				3
			],
			[
				3,
				"sand",
				3
			]
		],
		chests: [[3, "sand"]]
	},
	air_store: {
		rooms: 2,
		shell: "wardstone",
		fittedRoom: 1,
		nests: [],
		fill: [],
		chests: [[0, "air"], [1, "air_inner"]]
	},
	dungeon: {
		rooms: 3,
		shell: "wardstone",
		fittedRoom: -2,
		nests: [],
		fill: [],
		chests: [[-2, "sealed"], [-1, "store"]]
	}
};
// src/world/gen/stores.ts
var ROOM = 9;
var HIGH = 5;
var room = (cx, y, cz, fitted = false) => ({
	x: cx - 4,
	y,
	z: cz - 4,
	w: ROOM,
	h: HIGH,
	d: ROOM,
	fitted
});
var mid = (q) => [q.x + 4, q.z + 4];
/** A passage 3 wide from the middle of one room to the middle of the next, along the one axis they differ in. */
function hall(a, b, y0, y1, floor) {
	const [ax, az] = mid(a), [bx, bz] = mid(b);
	return {
		x0: Math.min(ax, bx) - 1,
		z0: Math.min(az, bz) - 1,
		x1: Math.max(ax, bx) + 1,
		z1: Math.max(az, bz) + 1,
		y0,
		y1,
		floor
	};
}
/** The middle of each room of a store with its origin at (x, z): the `dungeonRooms` walk, each next room 12 to 16 strides
*  across or along from the last and kept within `keep` of the origin. Where the drawn step would share a cell with an
*  earlier room, the step turns: the other sign, then the other axis; null where every way is taken. */
function storeRooms(n, x, z, r, keep) {
	const rooms = [[x, z]];
	const clamp = (v, o) => Math.max(o - keep, Math.min(o + keep, v));
	for (let i = 1; i < n; i++) {
		const p = rooms[i - 1], horiz = r() < .5, len = 12 + (r() * 5 | 0), sign = r() < .5 ? -1 : 1;
		let next = null;
		for (const [h, sg] of [
			[horiz, sign],
			[horiz, -sign],
			[!horiz, sign],
			[!horiz, -sign]
		]) {
			const q = [clamp(p[0] + (h ? len * sg : 0), x), clamp(p[1] + (h ? 0 : len * sg), z)];
			if (rooms.some((o) => Math.max(Math.abs(o[0] - q[0]), Math.abs(o[1] - q[1])) < 12)) continue;
			next = q;
			break;
		}
		if (!next) return null;
		rooms.push(next);
	}
	return rooms;
}
/** Cell size of each store row's regions, for the hashes of its own choices (salt per row, 9.3). */
var CELL = {
	sea_store: 24,
	mud_store: 12,
	quarry_store: 8,
	sand_store: 16,
	air_store: 20,
	dungeon: 10
};
var SALT = {
	sea_store: 257,
	mud_store: 263,
	quarry_store: 211,
	sand_store: 277,
	air_store: 283,
	dungeon: 37
};
var regionOf = (kind, x) => Math.floor(x / (CELL[kind] * 16));
/** The plan of a store of `kind` with its origin at `o` in region (rx, rz), or null where its rooms cannot be laid. */
function planAt(kind, o, rx, rz, seed, cl, gen) {
	const r = mulberry32(hashInt(rx, SALT[kind], rz, seed)), [x, , z] = o;
	const plan = {
		kind,
		rooms: [],
		rx,
		rz,
		origin: o,
		halls: [],
		chests: [],
		nests: [],
		extra: [],
		cut: []
	};
	const spec = STORE_SPECS[kind];
	const put = (list, i, dx, dy, dz, what) => {
		const q = plan.rooms[i < 0 ? plan.rooms.length + i : i], [cx, cz] = mid(q);
		list.push([
			cx + dx,
			q.y + dy,
			cz + dz,
			what
		]);
	};
	if (kind === "sea_store") {
		if (!cl) return null;
		const bed = cl.heightAt(x, z), y = bed - 4 - HIGH;
		[
			[-14, -7],
			[0, -7],
			[14, -7],
			[14, 7],
			[0, 7],
			[-14, 7]
		].forEach(([dx, dz], i) => plan.rooms.push(room(x + dx, y, z + dz, i === spec.fittedRoom)));
		for (let i = 1; i < 6; i++) plan.halls.push(hall(plan.rooms[i - 1], plan.rooms[i], y + 1, y + 3));
		plan.extra.push([
			x,
			bed + 1,
			z,
			B.wardstone
		]);
		const q = plan.rooms[0];
		plan.roof = [];
		for (let dz = 0; dz < ROOM; dz++) for (let dx = 0; dx < ROOM; dx++) plan.roof.push([
			q.x + dx,
			y + HIGH,
			q.z + dz
		]);
		put(plan.nests, 1, 2, 0, 2, "stonegnawer");
		put(plan.nests, 3, 2, 0, 2, "rustbound");
		put(plan.chests, 5, 0, 0, 0, hash01(rx, 317, rz, seed) < .5 ? "sea_inner_jar" : "sea_inner");
		put(plan.chests, 4, 0, 0, 0, "sea");
	} else if (kind === "mud_store") {
		if (!cl) return null;
		const g = cl.heightAt(x, z), walk = storeRooms(4, x, z, r, 24);
		if (!walk) return null;
		const top = g - 10 - HIGH;
		walk.forEach(([cx, cz], i) => plan.rooms.push(room(cx, top - 3 * i, cz)));
		for (let i = 1; i < 4; i++) {
			const a = plan.rooms[i - 1], b = plan.rooms[i], [ax, az] = mid(a), [bx, bz] = mid(b);
			const along = ax !== bx, s0 = along ? ax : az, dir = Math.sign((along ? bx : bz) - s0);
			const floor = (cx, cz) => {
				const k = ((along ? cx : cz) - s0) * dir - 5;
				return a.y - Math.max(0, Math.min(3, k));
			};
			plan.halls.push(hall(a, b, b.y, a.y + 2, floor));
		}
		for (let y = g - 2; y >= top + HIGH; y--) plan.cut.push([
			x,
			y,
			z
		]);
		plan.extra.push([
			x,
			g - 1,
			z,
			B.fitted_stone
		]);
		for (const [dx, dz] of [
			[2, 0],
			[-2, 0],
			[0, 2],
			[0, -2]
		]) plan.extra.push([
			x + dx,
			g,
			z + dz,
			B.wardstone
		]);
		for (let i = 0; i < 4; i++) put(plan.nests, i, 2, i === 3 ? 3 : 2, 2, "bog_lurker");
		put(plan.chests, 3, -2, 3, -2, "mud");
		const q = plan.rooms[3], [ex, ez] = mid(q);
		plan.elder = [
			ex,
			q.y + 3,
			ez
		];
	} else if (kind === "quarry_store") {
		if (!cl) return null;
		const { d, p } = quarryAxes(x, z, cl), top = o[1];
		const at = (a, b) => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
		const ground = (a, b) => {
			const [cx, cz] = at(a, b);
			return cl.heightAt(cx, cz);
		};
		const box = (a0, a1, b0, b1) => {
			const [ux, uz] = at(a0, b0), [vx, vz] = at(a1, b1);
			return [
				Math.min(ux, vx),
				Math.min(uz, vz),
				Math.max(ux, vx),
				Math.max(uz, vz)
			];
		};
		let under = Infinity;
		for (let a = 40; a <= 64; a++) for (let b = -5; b <= 5; b++) under = Math.min(under, ground(a, b));
		const y = Math.min(top, under - 6);
		if (top - y > 32) return null;
		const floor = (a) => Math.max(y + 1, top + 1 - Math.max(0, a - 7));
		for (let a = 7; a <= 40; a++) {
			const [c0, c1, c2, c3] = box(a, a, -1, 1), y0 = floor(a), y1 = floor(a - 1) + 2;
			for (let b = -2; b <= 2; b++) if (ground(a, b) < y1 + 1) return null;
			plan.halls.push({
				x0: c0,
				z0: c1,
				x1: c2,
				z1: c3,
				y0,
				y1
			});
		}
		for (const [a, fit] of [[45, false], [59, true]]) {
			const [cx, cz] = at(a, 0);
			plan.rooms.push(room(cx, y + 1, cz, fit));
		}
		plan.halls.push(hall(plan.rooms[0], plan.rooms[1], y + 1, y + 3));
		for (const a of [
			41,
			44,
			47
		]) for (let da = 0; da < 3; da++) for (let b = -4; b <= -2; b++) for (let k = 0; k < 2; k++) {
			const [cx, cz] = at(a + da, b);
			plan.extra.push([
				cx,
				y + 1 + k,
				cz,
				b === -2 ? B.wardstone : B.rough_block
			]);
		}
		const [n0x, n0z] = at(45, 2), [n1x, n1z] = at(57, 2), [chx, chz] = at(59, -2);
		plan.nests.push([
			n0x,
			y + 1,
			n0z,
			"stonegnawer"
		], [
			n1x,
			y + 1,
			n1z,
			"stonegnawer"
		]);
		plan.chests.push([
			chx,
			y + 1,
			chz,
			hash01(rx, 272, rz, seed) < .34 ? "quarry_inner_jar" : "quarry_inner"
		]);
	} else if (kind === "sand_store") {
		if (!cl) return null;
		const g = cl.heightAt(x, z), walk = storeRooms(4, x, z, r, 22);
		if (!walk) return null;
		const y = g - 8 - HIGH;
		walk.forEach(([cx, cz]) => plan.rooms.push(room(cx, y, cz)));
		for (let i = 1; i < 4; i++) plan.halls.push(hall(plan.rooms[i - 1], plan.rooms[i], y, y + 2));
		const [hx, hz] = mid(plan.rooms[0]);
		for (let k = 1; k <= 4; k++) for (const [dx, dz] of [
			[0, 0],
			[1, 0],
			[0, 1],
			[1, 1]
		]) plan.cut.push([
			hx + dx,
			y - k,
			hz + dz
		]);
		put(plan.chests, 3, -2, 0, 0, "sand");
		put(plan.nests, 3, 2, 0, 0, "cinder_wisp");
	} else if (kind === "air_store") {
		const y = o[1];
		plan.rooms.push(room(x - 6, y + 1, z), room(x + 6, y + 1, z, true));
		plan.halls.push(hall(plan.rooms[0], plan.rooms[1], y + 1, y + 3));
		plan.halls.push({
			x0: x - 13,
			z0: z - 1,
			x1: x - 6,
			z1: z + 1,
			y0: y + 1,
			y1: y + 3
		});
		put(plan.chests, 0, 0, 0, 0, "air");
		const jar = hash01(rx, 331, rz, seed) < .5, net = hash01(rx, 337, rz, seed) < .34;
		put(plan.chests, 1, 0, 0, 0, "air_inner" + (jar ? "_jar" : "") + (net ? "_net" : ""));
	} else return null;
	return plan;
}
/** Inside a room or a passage of the plan: air in the build. */
function inside(plan, x, y, z) {
	for (const q of plan.rooms) if (x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d && y >= q.y && y < q.y + q.h) return true;
	for (const h of plan.halls) if (x >= h.x0 && x <= h.x1 && z >= h.z0 && z <= h.z1 && y <= h.y1 && y >= (h.floor ? h.floor(x, z) : h.y0)) return true;
	return false;
}
/** In the shell of a fitted room: the room's box with its walls, floor and roof. */
function inFitted(plan, x, y, z) {
	for (const q of plan.rooms) if (q.fitted && x >= q.x - 1 && x <= q.x + q.w && z >= q.z - 1 && z <= q.z + q.d && y >= q.y - 1 && y <= q.y + q.h) return true;
	return false;
}
/** The room of the plan whose inside holds the cell, or -1. */
function roomAt(plan, x, y, z) {
	return plan.rooms.findIndex((q) => x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d && y >= q.y && y < q.y + q.h);
}
/** Stamp a store's plan into the chunk the writer covers. */
function buildStore(w, plan) {
	const kind = plan.kind, spec = STORE_SPECS[kind], shell = B[spec.shell];
	const cutShell = kind === "sand_store" ? B.deepstone : kind === "mud_store" ? B.fitted_stone : shell;
	const x0 = w.ox, z0 = w.oz, x1 = w.ox + 15, z1 = w.oz + 15;
	const each = (ax, ay, az, bx, by, bz, fn) => {
		for (let z = Math.max(az, z0); z <= Math.min(bz, z1); z++) for (let x = Math.max(ax, x0); x <= Math.min(bx, x1); x++) for (let y = ay; y <= by; y++) fn(x, y, z);
	};
	const wall = (x, y, z) => {
		if (!inside(plan, x, y, z)) w.set(x, y, z, shell);
	};
	for (const q of plan.rooms) each(q.x - 1, q.y - 1, q.z - 1, q.x + q.w, q.y + q.h, q.z + q.d, wall);
	for (const h of plan.halls) each(h.x0 - 1, (h.floor ? h.y0 : h.y0) - 1, h.z0 - 1, h.x1 + 1, h.y1 + 1, h.z1 + 1, wall);
	for (const [cx, cy, cz] of plan.cut) each(cx - 1, cy - 1, cz - 1, cx + 1, cy + 1, cz + 1, (x, y, z) => {
		if (!inside(plan, x, y, z) && !plan.cut.some((c) => c[0] === x && c[1] === y && c[2] === z)) w.set(x, y, z, cutShell);
	});
	const air = (x, y, z) => {
		if (inside(plan, x, y, z) && (roomAt(plan, x, y, z) >= 0 || !inFitted(plan, x, y, z))) w.set(x, y, z, 0);
	};
	for (const q of plan.rooms) each(q.x, q.y, q.z, q.x + q.w - 1, q.y + q.h - 1, q.z + q.d - 1, air);
	for (const h of plan.halls) each(h.x0, h.y0, h.z0, h.x1, h.y1, h.z1, air);
	for (const [cx, cy, cz] of plan.cut) each(cx, cy, cz, cx, cy, cz, (x, y, z) => w.set(x, y, z, 0));
	for (const q of plan.rooms) if (q.fitted) each(q.x - 1, q.y - 1, q.z - 1, q.x + q.w, q.y + q.h, q.z + q.d, (x, y, z) => {
		if (x === q.x - 1 || x === q.x + q.w || z === q.z - 1 || z === q.z + q.d || y === q.y - 1 || y === q.y + q.h) w.set(x, y, z, B.fitted_stone);
	});
	for (const [i, block, height] of spec.fill) {
		const q = plan.rooms[i];
		each(q.x, q.y, q.z, q.x + q.w - 1, q.y + height - 1, q.z + q.d - 1, (x, y, z) => w.set(x, y, z, B[block]));
	}
	if (kind === "sand_store") for (const h of plan.halls) each(h.x0, h.y0, h.z0, h.x1, h.y0 + 1, h.z1, (x, y, z) => {
		if (roomAt(plan, x, y, z) < 0) w.set(x, y, z, B.sand);
	});
	for (const [x, y, z, id] of plan.extra) w.set(x, y, z, id);
	if (kind === "air_store") {
		const [ox, oy, oz] = plan.origin;
		for (let k = 0; k < 3; k++) {
			const R = 13 - k * 3;
			each(ox - R, oy - k, oz - R, ox + R, oy - k, oz + R, (x, y, z) => {
				if ((x - ox) ** 2 + (z - oz) ** 2 <= R * R + R && !inFitted(plan, x, y, z) && roomAt(plan, x, y + 1, z) < 0) w.set(x, y, z, k === 0 ? B.skyturf : B.riftstone);
			});
		}
		for (const [dx, dz, hgt] of [[
			-3,
			9,
			3
		], [
			3,
			-9,
			2
		]]) {
			for (let k = 1; k <= hgt; k++) w.set(ox + dx, oy + k, oz + dz, B.star_log);
			w.set(ox + dx, oy + hgt + 1, oz + dz, B.prism_crystal);
		}
	}
	for (const [x, y, z, mob] of plan.nests) {
		w.set(x, y, z, B.brood_nest);
		w.ent(x, y, z, "nest", mob);
	}
	for (const [x, y, z, table] of plan.chests) {
		w.set(x, y, z, B.chest);
		w.ent(x, y, z, "chest", "+" + table);
	}
}
/** The plan of a Sealed Store (`dungeon`) as its build lays it: from version 3 on, the room before the last is fitted,
*  holding the Sealed Bench or a chest, and the last room's chest is a store chest. */
function dungeonPlan(o, rx, rz, seed, gen) {
	if (gen < 2) return null;
	const [x, y, z] = o, mids = dungeonRooms(x, z, mulberry32(hashInt(rx, 37, rz, seed))), n = mids.length, v3 = gen >= 3;
	const plan = {
		kind: "dungeon",
		rooms: [],
		rx,
		rz,
		origin: o,
		halls: [],
		chests: [],
		nests: [],
		extra: [],
		cut: []
	};
	mids.forEach(([cx, cz], i) => plan.rooms.push(room(cx, y, cz, v3 && i === n - 2)));
	for (let i = 1; i < n; i++) plan.halls.push(hall(plan.rooms[i - 1], plan.rooms[i], y, y + 2));
	mids.forEach(([cx, cz], i) => {
		if (i === n - 1) {
			if (v3) plan.chests.push([
				cx,
				y,
				cz,
				"store"
			]);
		} else if (v3 && i === n - 2) {
			if (hash01(rx, 311, rz, seed) < .25) plan.extra.push([
				cx,
				y,
				cz,
				B.sealed_bench
			]);
			else plan.chests.push([
				cx,
				y,
				cz,
				hash01(rx, 313, rz, seed) < .34 ? "sealed_jar" : "sealed"
			]);
		} else if (i > 0 || n < 5) plan.nests.push([
			cx,
			y,
			cz,
			i % 2 ? "rustbound" : "stonegnawer"
		]);
	});
	return plan;
}
/** What a version 3 build does to a Sealed Store after the rooms of step 4 are laid: the fitted room's shell, what lies
*  in it, and the store chest of the last room in place of the old one. */
function sealDungeon(w, plan) {
	const q = plan.rooms.find((r) => r.fitted);
	if (!q) return;
	for (let z = q.z - 1; z <= q.z + q.d; z++) for (let x = q.x - 1; x <= q.x + q.w; x++) for (let y = q.y - 1; y <= q.y + q.h; y++) if (x === q.x - 1 || x === q.x + q.w || z === q.z - 1 || z === q.z + q.d || y === q.y - 1 || y === q.y + q.h) w.set(x, y, z, B.fitted_stone);
	const mine = new Set([...plan.chests, ...plan.extra].map(([x, y, z]) => `${x},${y},${z}`));
	w.ents = w.ents.filter((e) => !mine.has(`${e.x},${e.y},${e.z}`));
	for (const [x, y, z, id] of plan.extra) w.set(x, y, z, id);
	for (const [x, y, z, table] of plan.chests) {
		w.set(x, y, z, B.chest);
		w.ent(x, y, z, "chest", "+" + table);
	}
}
/** The rooms of the store of `kind` whose region is (rx, rz), or null where there is none. */
function storePlan(kind, rx, rz, seed, cl, gen) {
	const t = structRow(kind);
	if (!t || !(kind in STORE_SPECS)) return null;
	const o = structAt(t, rx, rz, seed, t.dim === 0 ? cl : null, gen);
	if (!o) return null;
	return kind === "dungeon" ? dungeonPlan(o, rx, rz, seed, gen) : planAt(kind, o, rx, rz, seed, cl, gen);
}
Object.keys(STORE_SPECS);
// src/world/gen/landmarks.ts
var LANDMARK_KINDS = [
	"briar_shrine",
	"sun_obelisk",
	"frost_watchtower",
	"mycelial_cathedral",
	"skyrift_astrolabe",
	"seam_wayshrine"
];
var SEAM_BIOMES = [
	BIOME.crags,
	BIOME.swamp,
	BIOME.plains,
	BIOME.forest,
	BIOME.palewood,
	BIOME.bloomvale,
	BIOME.taiga,
	BIOME.tundra,
	BIOME.desert,
	BIOME.savanna,
	BIOME.jungle
];
var LANDMARK_SPECS = {
	briar_shrine: {
		kind: "briar_shrine",
		dim: 0,
		cell: 16,
		chance: .65,
		radius: 8,
		salt: 503,
		lootTable: "ruin",
		guardMob: "thornling",
		guardCount: 3,
		biomes: [
			BIOME.forest,
			BIOME.plains,
			BIOME.bloomvale,
			BIOME.palewood
		],
		maxSlope: 8
	},
	sun_obelisk: {
		kind: "sun_obelisk",
		dim: 0,
		cell: 16,
		chance: .72,
		radius: 9,
		salt: 509,
		lootTable: "sand",
		guardMob: "cinder_wisp",
		guardCount: 3,
		biomes: [BIOME.desert, BIOME.savanna],
		maxSlope: 10
	},
	frost_watchtower: {
		kind: "frost_watchtower",
		dim: 0,
		cell: 16,
		chance: .68,
		radius: 7,
		salt: 521,
		lootTable: "dungeon",
		guardMob: "frost_stalker",
		guardCount: 3,
		biomes: [
			BIOME.tundra,
			BIOME.taiga,
			BIOME.peaks
		],
		maxSlope: 10
	},
	mycelial_cathedral: {
		kind: "mycelial_cathedral",
		dim: 1,
		cell: 14,
		chance: .72,
		radius: 10,
		salt: 541,
		lootTable: "hollow",
		guardMob: "mycelid_knight",
		guardCount: 2
	},
	skyrift_astrolabe: {
		kind: "skyrift_astrolabe",
		dim: 2,
		cell: 14,
		chance: .72,
		radius: 11,
		salt: 547,
		lootTable: "air_inner",
		guardMob: "shardling",
		guardCount: 2
	},
	seam_wayshrine: {
		kind: "seam_wayshrine",
		dim: 0,
		cell: 24,
		chance: .45,
		radius: 11,
		salt: 563,
		lootTable: "sea_inner",
		guardMob: "rustbound",
		guardCount: 2,
		biomes: SEAM_BIOMES,
		maxSlope: 10
	}
};
function fillBox(set, x0, y0, z0, x1, y1, z1, id) {
	for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set(x, y, z, id);
}
function fillDisc(set, ox, y, oz, R, pick) {
	const lim = R * R + R;
	for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
		const d2 = dx * dx + dz * dz;
		if (d2 <= lim) set(ox + dx, y, oz + dz, pick(dx, dz, d2));
	}
}
function placeChest(set, addChest, x, y, z, table) {
	set(x, y, z, B.chest);
	addChest(x, y, z, table);
}
function buildBriarShrine(set, addChest, ox, oy, oz) {
	const mossOrBrick = (dx, dz, k = 0) => (dx * 7 + dz * 13 + k * 5 & 3) === 0 ? B.stone_bricks : (dx + dz + k & 1) === 0 ? B.mossy_bricks : B.moss_stone;
	for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
		if (Math.abs(dx) + Math.abs(dz) > 9) continue;
		for (let dy = 1; dy <= 11; dy++) set(ox + dx, oy + dy, oz + dz, 0);
	}
	for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
		if (Math.abs(dx) + Math.abs(dz) > 8) continue;
		for (let dy = -4; dy <= -1; dy++) set(ox + dx, oy + dy, oz + dz, dy === -1 ? B.moss_stone : B.cobble);
		set(ox + dx, oy, oz + dz, mossOrBrick(dx, dz));
	}
	for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
		const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
		const center = Math.abs(dx) <= 1 && Math.abs(dz) <= 1;
		const walkway = dx === 0 || dz === 0;
		set(ox + dx, oy + 1, oz + dz, center ? B.wardstone : edge ? mossOrBrick(dx, dz, 1) : walkway ? B.oak_planks : B.mossy_bricks);
	}
	for (const [sx, sz] of [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	]) {
		const px = -sz, pz = sx;
		for (let side = -1; side <= 1; side++) set(ox + sx * 4 + px * side, oy, oz + sz * 4 + pz * side, side === 0 ? B.stone_bricks : B.mossy_bricks);
		set(ox + sx * 5, oy, oz + sz * 5, B.path);
		set(ox + sx * 6, oy, oz + sz * 6, B.moss_stone);
		for (const side of [-2, 2]) {
			const bx = ox + sx * 4 + px * side, bz = oz + sz * 4 + pz * side;
			set(bx, oy + 1, bz, B.mossy_bricks);
			set(bx, oy + 2, bz, B.lantern);
		}
	}
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
		const cx = ox + sx * 3, cz = oz + sz * 3;
		set(cx, oy + 1, cz, B.mossy_bricks);
		for (let dy = 2; dy <= 7; dy++) set(cx, oy + dy, cz, B.oak_log);
		set(cx + sx, oy + 1, cz, B.oak_log);
		set(cx, oy + 1, cz + sz, B.oak_log);
		for (let dy = 5; dy <= 8; dy++) {
			set(cx + sx, oy + dy, cz, B.oak_leaves);
			set(cx, oy + dy, cz + sz, B.oak_leaves);
			if (dy >= 6) set(cx + sx, oy + dy, cz + sz, B.oak_leaves);
		}
		set(cx + sx, oy + 4, cz, B.oak_leaves);
		set(cx, oy + 3, cz + sz, B.oak_leaves);
		set(ox + sx * 2, oy + 5, oz + sz * 2, B.oak_planks);
		set(ox + sx * 2, oy + 6, oz + sz * 2, B.lantern);
	}
	for (const s of [-3, 3]) {
		set(ox - 2, oy + 6, oz + s, B.mossy_bricks);
		set(ox + 2, oy + 6, oz + s, B.mossy_bricks);
		set(ox - 2, oy + 7, oz + s, B.stone_bricks);
		set(ox + 2, oy + 7, oz + s, B.stone_bricks);
		set(ox - 1, oy + 7, oz + s, B.mossy_bricks);
		set(ox + 1, oy + 7, oz + s, B.mossy_bricks);
		set(ox, oy + 8, oz + s, B.mossy_bricks);
		set(ox + s, oy + 6, oz - 2, B.mossy_bricks);
		set(ox + s, oy + 6, oz + 2, B.mossy_bricks);
		set(ox + s, oy + 7, oz - 2, B.stone_bricks);
		set(ox + s, oy + 7, oz + 2, B.stone_bricks);
		set(ox + s, oy + 7, oz - 1, B.mossy_bricks);
		set(ox + s, oy + 7, oz + 1, B.mossy_bricks);
		set(ox + s, oy + 8, oz, B.mossy_bricks);
	}
	for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) === 3 || Math.abs(dz) === 3) set(ox + dx, oy + 8, oz + dz, mossOrBrick(dx, dz, 2));
	for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) === 2 || Math.abs(dz) === 2) set(ox + dx, oy + 9, oz + dz, mossOrBrick(dx, dz, 3));
	for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) set(ox + dx, oy + 10, oz + dz, dx === 0 && dz === 0 ? B.wardstone : mossOrBrick(dx, dz, 4));
	set(ox, oy + 11, oz, B.lantern);
	set(ox + 2, oy + 10, oz - 2, B.oak_leaves);
	set(ox - 2, oy + 10, oz + 2, B.oak_leaves);
	set(ox - 3, oy + 9, oz - 1, B.oak_leaves);
	set(ox + 3, oy + 9, oz + 1, B.flower_blue);
	set(ox - 1, oy + 9, oz + 3, B.flower_yellow);
	set(ox, oy + 2, oz, B.hearth_brazier);
	set(ox, oy + 2, oz + 2, B.relic_pedestal);
	set(ox - 2, oy + 2, oz, B.glowshroom);
	set(ox + 2, oy + 2, oz, B.glowshroom);
	set(ox - 1, oy + 2, oz - 2, B.mossy_bricks);
	set(ox + 1, oy + 2, oz - 2, B.mossy_bricks);
	set(ox - 1, oy + 3, oz - 2, B.stone_bricks);
	set(ox + 1, oy + 3, oz - 2, B.stone_bricks);
	set(ox, oy + 4, oz - 2, B.mossy_bricks);
	set(ox, oy + 5, oz - 2, B.lantern);
	placeChest(set, addChest, ox, oy + 2, oz - 2, LANDMARK_SPECS.briar_shrine.lootTable);
	set(ox - 4, oy + 1, oz - 3, B.fern);
	set(ox + 4, oy + 1, oz + 3, B.fern);
	set(ox + 3, oy + 1, oz - 4, B.flower_yellow);
	set(ox - 3, oy + 1, oz + 4, B.flower_blue);
}
function buildSunObelisk(set, addChest, ox, oy, oz) {
	fillBox(set, ox - 7, oy + 1, oz - 7, ox + 7, oy + 18, oz + 7, 0);
	fillBox(set, ox - 6, oy - 5, oz - 6, ox + 6, oy - 1, oz + 6, B.sandstone);
	for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
		const m = Math.max(Math.abs(dx), Math.abs(dz));
		const drifted = m === 6 && (dx * 3 + dz * 5 & 3) === 0;
		set(ox + dx, oy, oz + dz, drifted ? B.sand : m === 6 ? B.sandstone : B.sandstone_bricks);
	}
	for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
		const m = Math.max(Math.abs(dx), Math.abs(dz));
		set(ox + dx, oy + 1, oz + dz, m === 5 && (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) ? B.gilded_bricks : B.sandstone_bricks);
	}
	for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
		const m = Math.max(Math.abs(dx), Math.abs(dz));
		set(ox + dx, oy + 2, oz + dz, m === 4 ? B.gilded_bricks : B.sandstone_bricks);
	}
	for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
		const m = Math.max(Math.abs(dx), Math.abs(dz));
		set(ox + dx, oy + 3, oz + dz, m === 3 || m === 1 ? B.gilded_bricks : B.sandstone_bricks);
	}
	for (let dy = 4; dy <= 7; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
		const corner = Math.abs(dx) === 1 && Math.abs(dz) === 1;
		const face = Math.abs(dx) + Math.abs(dz) === 1;
		if (dy === 5 && face) set(ox + dx, oy + dy, oz + dz, 0);
		else if (dy === 5 && dx === 0 && dz === 0) set(ox + dx, oy + dy, oz + dz, B.crystal_amber);
		else set(ox + dx, oy + dy, oz + dz, corner || dy === 7 ? B.gilded_bricks : B.sandstone_bricks);
	}
	set(ox + 2, oy + 4, oz, B.torch);
	set(ox - 2, oy + 4, oz, B.torch);
	set(ox, oy + 4, oz - 2, B.torch);
	set(ox, oy + 4, oz + 2, B.torch);
	for (let dy = 8; dy <= 11; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
		if (Math.abs(dx) + Math.abs(dz) > 1) continue;
		if (dy === 9 && !(dx === 0 && dz === 0)) set(ox + dx, oy + dy, oz + dz, B.crystal_amber);
		else set(ox + dx, oy + dy, oz + dz, dy % 2 === 0 ? B.gilded_bricks : B.sandstone_bricks);
	}
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) set(ox + sx, oy + 8, oz + sz, B.torch);
	set(ox, oy + 12, oz, B.gilded_bricks);
	set(ox, oy + 13, oz, B.sandstone_bricks);
	set(ox, oy + 14, oz, B.gilded_bricks);
	set(ox, oy + 15, oz, B.gold_block);
	set(ox, oy + 16, oz, B.crystal_amber);
	set(ox, oy + 17, oz, B.gold_block);
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
		const px = ox + sx * 5, pz = oz + sz * 5;
		set(px, oy + 1, pz, B.gilded_bricks);
		for (let dy = 2; dy <= 5; dy++) set(px, oy + dy, pz, dy === 4 ? B.gilded_bricks : B.sandstone_bricks);
		set(px, oy + 6, pz, B.gilded_bricks);
		set(px, oy + 7, pz, B.hearth_brazier);
		set(px - sx, oy + 6, pz, B.sandstone_bricks);
		set(px, oy + 6, pz - sz, B.sandstone_bricks);
	}
	for (let dx = -1; dx <= 1; dx++) {
		for (let dy = 1; dy <= 3; dy++) set(ox + dx, oy + dy, oz + 5, 0);
		set(ox + dx, oy, oz + 5, B.sandstone_bricks);
		for (let dy = 0; dy <= 3; dy++) set(ox + dx, oy + dy, oz + 4, 0);
		set(ox + dx, oy - 1, oz + 4, B.sandstone_bricks);
		for (let dy = -1; dy <= 2; dy++) set(ox + dx, oy + dy, oz + 3, 0);
		set(ox + dx, oy - 2, oz + 3, B.gilded_bricks);
		for (let dy = -2; dy <= 1; dy++) set(ox + dx, oy + dy, oz + 2, 0);
		set(ox + dx, oy - 3, oz + 2, B.sandstone_bricks);
	}
	set(ox - 2, oy + 2, oz + 4, B.gilded_bricks);
	set(ox + 2, oy + 2, oz + 4, B.gilded_bricks);
	set(ox - 2, oy + 3, oz + 4, B.sandstone_bricks);
	set(ox + 2, oy + 3, oz + 4, B.sandstone_bricks);
	set(ox - 1, oy + 3, oz + 4, B.gilded_bricks);
	set(ox, oy + 3, oz + 4, B.gilded_bricks);
	set(ox + 1, oy + 3, oz + 4, B.gilded_bricks);
	set(ox - 2, oy + 4, oz + 4, B.lantern);
	set(ox + 2, oy + 4, oz + 4, B.lantern);
	fillBox(set, ox - 2, oy - 3, oz - 2, ox + 2, oy - 1, oz + 1, 0);
	for (let dz = -2; dz <= 1; dz++) for (let dx = -2; dx <= 2; dx++) {
		set(ox + dx, oy - 4, oz + dz, dx === 0 || dz === 0 ? B.gilded_bricks : B.sandstone_bricks);
		set(ox + dx, oy, oz + dz, B.sandstone_bricks);
	}
	set(ox - 2, oy - 3, oz - 2, B.gilded_bricks);
	set(ox - 2, oy - 2, oz - 2, B.torch);
	set(ox + 2, oy - 3, oz - 2, B.gilded_bricks);
	set(ox + 2, oy - 2, oz - 2, B.torch);
	set(ox, oy - 2, oz - 3, B.crystal_amber);
	set(ox - 1, oy - 3, oz - 1, B.gilded_bricks);
	set(ox + 1, oy - 3, oz - 1, B.gilded_bricks);
	placeChest(set, addChest, ox, oy - 3, oz - 1, LANDMARK_SPECS.sun_obelisk.lootTable);
}
function buildFrostWatchtower(set, addChest, ox, oy, oz) {
	fillBox(set, ox - 5, oy + 1, oz - 5, ox + 5, oy + 19, oz + 5, 0);
	fillBox(set, ox - 4, oy - 5, oz - 4, ox + 4, oy - 1, oz + 4, B.cobble);
	for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
		const inner = Math.abs(dx) <= 3 && Math.abs(dz) <= 3;
		set(ox + dx, oy, oz + dz, inner ? B.stone_bricks : (dx + dz & 1) === 0 ? B.cobble : B.snow);
	}
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [bx, bz] of [[sx * 4, sz * 3], [sx * 3, sz * 4]]) {
		set(ox + bx, oy + 1, oz + bz, B.stone_bricks);
		set(ox + bx, oy + 2, oz + bz, B.cobble);
		set(ox + bx, oy + 3, oz + bz, B.snow);
	}
	for (let dy = 1; dy <= 13; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
		const ax = Math.abs(dx), az = Math.abs(dz);
		if (ax !== 3 && az !== 3) continue;
		if (ax === 3 && az === 3) {
			set(ox + dx, oy + dy, oz + dz, B.pine_log);
			continue;
		}
		if (dz === 3 && dx === 0 && (dy === 1 || dy === 2)) {
			set(ox + dx, oy + dy, oz + dz, 0);
			continue;
		}
		if (dz === 3 && ax === 1 && dy <= 3) {
			set(ox + dx, oy + dy, oz + dz, dy === 3 ? B.wardstone : B.pine_log);
			continue;
		}
		const centered = ax === 3 && dz === 0 || az === 3 && dx === 0;
		if (centered && (dy === 5 || dy === 6 || dy === 10 || dy === 11)) {
			set(ox + dx, oy + dy, oz + dz, 0);
			continue;
		}
		if (centered && (dy === 7 || dy === 12)) {
			set(ox + dx, oy + dy, oz + dz, B.wardstone);
			continue;
		}
		const band = dy === 4 || dy === 8 || dy === 12;
		set(ox + dx, oy + dy, oz + dz, band ? B.wardstone : (dx + dz + dy & 3) === 0 ? B.cobble : B.stone_bricks);
	}
	set(ox, oy, oz + 4, B.stone_bricks);
	set(ox - 2, oy + 1, oz + 4, B.stone_bricks);
	set(ox - 2, oy + 2, oz + 4, B.lantern);
	set(ox + 2, oy + 1, oz + 4, B.stone_bricks);
	set(ox + 2, oy + 2, oz + 4, B.lantern);
	for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) set(ox + dx, oy + 12, oz + dz, dx === 0 && dz === 0 ? B.wardstone : B.pine_planks);
	for (let dy = 1; dy <= 11; dy++) set(ox, oy + dy, oz, B.pine_log);
	for (const [sx, sy, sz] of [
		[
			1,
			1,
			2
		],
		[
			2,
			2,
			2
		],
		[
			2,
			3,
			1
		],
		[
			2,
			4,
			0
		],
		[
			2,
			5,
			-1
		],
		[
			2,
			6,
			-2
		],
		[
			1,
			7,
			-2
		],
		[
			0,
			8,
			-2
		],
		[
			-1,
			9,
			-2
		],
		[
			-2,
			10,
			-2
		],
		[
			-2,
			11,
			-1
		],
		[
			-2,
			12,
			0
		]
	]) {
		set(ox + sx, oy + sy, oz + sz, B.pine_planks);
		set(ox + sx, oy + sy + 1, oz + sz, 0);
		set(ox + sx, oy + sy + 2, oz + sz, 0);
	}
	set(ox - 2, oy + 12, oz + 1, 0);
	set(ox - 2, oy + 12, oz - 1, 0);
	set(ox - 2, oy + 1, oz - 2, B.pine_log);
	set(ox - 2, oy + 2, oz - 2, B.torch);
	set(ox + 2, oy + 7, oz - 2, B.torch);
	for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
		const ax = Math.abs(dx), az = Math.abs(dz);
		if (ax === 4 || az === 4) {
			set(ox + dx, oy + 13, oz + dz, ax === 4 && az === 4 ? B.pine_log : B.stone_bricks);
			if (ax === 4 && az === 4 || ax === 4 && (dz & 1) === 0 || az === 4 && (dx & 1) === 0) {
				set(ox + dx, oy + 14, oz + dz, B.stone_bricks);
				set(ox + dx, oy + 15, oz + dz, ax === 4 && az === 4 ? B.lantern : B.snow);
			}
		}
	}
	for (const sx of [-2, 2]) for (const sz of [-2, 2]) for (let dy = 13; dy <= 15; dy++) set(ox + sx, oy + dy, oz + sz, B.pine_log);
	for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) === 2 || Math.abs(dz) === 2) set(ox + dx, oy + 16, oz + dz, B.pine_planks);
	for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) set(ox + dx, oy + 16, oz + dz, dx === 0 && dz === 0 ? B.crystal_cyan : B.ice);
	set(ox, oy + 17, oz, B.prism_crystal);
	set(ox, oy + 18, oz, B.lantern);
	set(ox, oy + 13, oz + 1, B.hearth_brazier);
	placeChest(set, addChest, ox, oy + 13, oz - 1, LANDMARK_SPECS.frost_watchtower.lootTable);
}
function buildMycelialCathedral(set, addChest, ox, oy, oz) {
	const vaultHeight = (adx) => {
		if (adx <= 1) return 11;
		if (adx === 2) return 10;
		if (adx === 3) return 9;
		if (adx === 4) return 8;
		if (adx === 5) return 7;
		if (adx === 6) return 5;
		return 0;
	};
	fillBox(set, ox - 7, oy - 4, oz - 8, ox + 7, oy - 1, oz + 8, B.gloomstone);
	for (let dz = -8; dz <= 8; dz++) {
		const endWall = Math.abs(dz) === 8;
		for (let dx = -7; dx <= 7; dx++) {
			const adx = Math.abs(dx);
			const vh = vaultHeight(adx);
			if (adx <= 6 && !endWall) {
				const aisle = adx <= 1;
				set(ox + dx, oy, oz + dz, aisle ? B.wardstone : adx === 2 ? B.deepstone : adx <= 4 ? B.mycel : B.gloomstone);
			} else set(ox + dx, oy, oz + dz, B.gloomstone);
			for (let dy = 1; dy <= 12; dy++) if (endWall) {
				if (dz === 8 && adx <= 2 && dy <= 6 - adx) set(ox + dx, oy + dy, oz + dz, 0);
				else if (dy <= vh + 1) set(ox + dx, oy + dy, oz + dz, adx === 3 && dy <= 5 ? B.stone_bricks : B.deepstone);
			} else if (dy <= vh) set(ox + dx, oy + dy, oz + dz, 0);
			else if (dy === vh + 1 && adx <= 6) {
				const cap = (dx + dz & 3) === 0 ? B.gloomcap_teal : (dx * 3 + dz & 3) === 0 ? B.gloomcap_violet : B.deepstone;
				set(ox + dx, oy + dy, oz + dz, cap);
			} else if (adx === 7 && dy <= 6) set(ox + dx, oy + dy, oz + dz, dy <= 2 ? B.deepstone : B.gloomstone);
		}
	}
	for (let dz = -7; dz <= 7; dz++) for (const sx of [-6, 6]) {
		set(ox + sx, oy + 1, oz + dz, B.deepstone);
		if (Math.abs(dz) % 4 === 0) set(ox + sx, oy + 2, oz + dz, B.sporelamp);
	}
	for (const rz of [
		-6,
		-2,
		2,
		6
	]) {
		for (const sx of [-1, 1]) {
			set(ox + sx * 5, oy + 1, oz + rz, B.deepstone);
			set(ox + sx * 5, oy + 2, oz + rz, B.stone_bricks);
			for (let dy = 3; dy <= 6; dy++) set(ox + sx * 5, oy + dy, oz + rz, B.gloom_stem);
			set(ox + sx * 5, oy + 7, oz + rz, sx < 0 ? B.gloomcap_teal : B.gloomcap_violet);
			set(ox + sx * 4, oy + 8, oz + rz, B.bone_block);
			set(ox + sx * 3, oy + 9, oz + rz, B.bone_block);
			set(ox + sx * 2, oy + 10, oz + rz, B.bone_block);
			set(ox + sx * 1, oy + 11, oz + rz, B.bone_block);
		}
		set(ox, oy + 11, oz + rz, B.bone_block);
		set(ox, oy + 10, oz + rz, B.gloomcap_violet);
	}
	for (let dz = -7; dz <= 7; dz++) set(ox, oy + 11, oz + dz, dz % 2 === 0 ? B.bone_block : B.deepstone);
	for (const lz of [
		-4,
		0,
		4
	]) {
		set(ox, oy + 10, oz + lz, B.gloom_stem);
		set(ox, oy + 9, oz + lz, B.gloom_stem);
		set(ox, oy + 8, oz + lz, B.sporelamp);
		set(ox - 3, oy + 8, oz + lz, B.gloom_stem);
		set(ox - 3, oy + 7, oz + lz, B.sporelamp);
		set(ox + 3, oy + 8, oz + lz, B.gloom_stem);
		set(ox + 3, oy + 7, oz + lz, B.sporelamp);
	}
	set(ox, oy + 7, oz - 8, B.crystal_violet);
	for (const [rx, ry] of [
		[-1, 7],
		[1, 7],
		[0, 6],
		[0, 8]
	]) set(ox + rx, oy + ry, oz - 8, B.gloomcap_teal);
	for (const [rx, ry] of [
		[-2, 7],
		[2, 7],
		[-1, 6],
		[1, 6],
		[-1, 8],
		[1, 8],
		[0, 5],
		[0, 9]
	]) set(ox + rx, oy + ry, oz - 8, B.bone_block);
	for (const fz of [
		-5,
		-3,
		-1,
		1,
		3,
		5
	]) {
		set(ox - 4, oy + 1, oz + fz, fz % 4 === 1 ? B.glowshroom : B.lumen_frond);
		set(ox + 4, oy + 1, oz + fz, fz % 4 === -1 ? B.glowshroom : B.lumen_frond);
	}
	fillBox(set, ox - 3, oy + 1, oz - 6, ox + 3, oy + 1, oz - 2, B.deepstone);
	fillBox(set, ox - 2, oy + 2, oz - 5, ox + 2, oy + 2, oz - 3, B.wardstone);
	set(ox - 2, oy + 3, oz - 3, B.bone_block);
	set(ox - 2, oy + 4, oz - 3, B.sporelamp);
	set(ox + 2, oy + 3, oz - 3, B.bone_block);
	set(ox + 2, oy + 4, oz - 3, B.sporelamp);
	set(ox, oy + 1, oz + 1, B.relic_pedestal);
	placeChest(set, addChest, ox, oy + 3, oz - 4, LANDMARK_SPECS.mycelial_cathedral.lootTable);
}
function buildSkyriftAstrolabe(set, addChest, ox, oy, oz) {
	for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
		if (dx * dx + dz * dz > 90) continue;
		for (let dy = -5; dy <= 15; dy++) set(ox + dx, oy + dy, oz + dz, 0);
	}
	fillDisc(set, ox, oy - 1, oz, 7, (dx, dz, d2) => d2 > 38 ? B.gilded_bricks : B.riftstone);
	fillDisc(set, ox, oy - 2, oz, 5, () => B.riftstone);
	fillDisc(set, ox, oy - 3, oz, 3, (dx, dz, d2) => d2 <= 2 ? B.prism_crystal : B.riftstone);
	fillDisc(set, ox, oy - 4, oz, 1, () => B.gilded_bricks);
	set(ox, oy - 5, oz, B.prism_crystal);
	fillDisc(set, ox, oy, oz, 8, (dx, dz, d2) => {
		if (d2 >= 50) return B.gilded_bricks;
		if (dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz)) return d2 <= 9 ? B.prism_crystal : B.gilded_bricks;
		if (d2 <= 10) return B.riftstone;
		return B.star_planks;
	});
	for (const [px, pz] of [
		[6, 0],
		[-6, 0],
		[0, 6],
		[0, -6]
	]) {
		set(ox + px, oy + 1, oz + pz, B.gilded_bricks);
		set(ox + px, oy + 2, oz + pz, B.gilded_bricks);
		for (let dy = 3; dy <= 9; dy++) set(ox + px, oy + dy, oz + pz, dy % 3 === 0 ? B.gilded_bricks : B.star_log);
		set(ox + px, oy + 10, oz + pz, B.gilded_bricks);
		set(ox + px, oy + 11, oz + pz, B.gold_block);
		set(ox + px, oy + 12, oz + pz, B.prism_crystal);
		set(ox + px, oy + 13, oz + pz, B.prism_crystal);
		const ix = px === 0 ? 0 : -Math.sign(px), iz = pz === 0 ? 0 : -Math.sign(pz);
		set(ox + px + ix, oy + 10, oz + pz + iz, B.gilded_bricks);
	}
	for (const sx of [-4, 4]) for (const sz of [-4, 4]) {
		set(ox + sx, oy + 1, oz + sz, B.gilded_bricks);
		set(ox + sx, oy + 2, oz + sz, B.star_log);
		set(ox + sx, oy + 3, oz + sz, B.star_log);
		set(ox + sx, oy + 4, oz + sz, B.gilded_bricks);
		set(ox + sx, oy + 5, oz + sz, B.lantern);
	}
	for (let i = 0; i < 32; i++) {
		const a = i / 32 * Math.PI * 2;
		const rx = Math.round(Math.cos(a) * 6), rz = Math.round(Math.sin(a) * 6);
		set(ox + rx, oy + 8, oz + rz, i % 4 === 0 ? B.prism_crystal : B.gilded_bricks);
	}
	for (const [d, h] of [
		[-5, 9],
		[-4, 10],
		[-3, 11],
		[-2, 12],
		[-1, 13],
		[0, 13],
		[1, 13],
		[2, 12],
		[3, 11],
		[4, 10],
		[5, 9]
	]) {
		const id = Math.abs(d) === 3 || d === 0 ? B.prism_crystal : Math.abs(d) % 2 === 0 ? B.gilded_bricks : B.gold_block;
		set(ox + d, oy + h, oz, id);
		set(ox, oy + h, oz + d, id);
	}
	set(ox, oy + 6, oz, B.prism_crystal);
	set(ox, oy + 7, oz, B.lumenite_block);
	set(ox + 1, oy + 7, oz, B.prism_crystal);
	set(ox - 1, oy + 7, oz, B.prism_crystal);
	set(ox, oy + 7, oz + 1, B.prism_crystal);
	set(ox, oy + 7, oz - 1, B.prism_crystal);
	set(ox, oy + 8, oz, B.prism_crystal);
	for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
		if (Math.abs(dx) + Math.abs(dz) > 2) continue;
		set(ox + dx, oy + 1, oz + dz, dx === 0 && dz === 0 ? B.gold_block : B.gilded_bricks);
	}
	set(ox - 2, oy + 2, oz, B.resonance_pylon);
	set(ox + 2, oy + 2, oz, B.resonance_pylon);
	placeChest(set, addChest, ox, oy + 2, oz, LANDMARK_SPECS.skyrift_astrolabe.lootTable);
}
function buildSeamWayshrine(set, addChest, ox, oy, oz) {
	for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
		if (dx * dx + dz * dz > 90) continue;
		for (let dy = 1; dy <= 15; dy++) set(ox + dx, oy + dy, oz + dz, 0);
	}
	for (let dy = -5; dy <= -1; dy++) fillDisc(set, ox, oy + dy, oz, 8, () => B.deepstone);
	fillDisc(set, ox, oy, oz, 8, (dx, dz, d2) => {
		if (d2 >= 56) return B.deepstone;
		if ((dx === 0 || dz === 0) && d2 > 9) return B.crystal_violet;
		return (dx * 5 + dz * 7 & 3) === 0 ? B.nightglass : B.deepstone;
	});
	fillDisc(set, ox, oy + 1, oz, 5, (dx, dz, d2) => d2 >= 20 ? B.nightglass : B.wardstone);
	fillDisc(set, ox, oy + 2, oz, 2, (dx, dz, d2) => d2 === 0 ? B.cairn_base : B.nightglass);
	for (const [sx, sz] of [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	]) {
		set(ox + sx * 6, oy, oz + sz * 6, B.wardstone);
		set(ox + sx * 5, oy + 1, oz + sz * 5, B.cairn_base);
	}
	for (let i = 0; i < 6; i++) {
		const a = i / 6 * Math.PI * 2 + Math.PI / 6;
		const ca = Math.cos(a), sa = Math.sin(a);
		const maxH = 10 + i % 2 * 2;
		for (let dy = 1; dy <= maxH; dy++) {
			const r = dy <= 4 ? 7.2 : dy <= 7 ? 6 : dy <= 9 ? 5 : 4;
			const px = ox + Math.round(ca * r), pz = oz + Math.round(sa * r);
			const blk = dy === maxH ? i % 2 === 0 ? B.crystal_violet : B.crystal_cyan : dy === 6 ? B.crystal_violet : dy >= 8 && (dy & 1) === 0 ? B.ash_glass : dy <= 2 ? B.deepstone : B.nightglass;
			set(px, oy + dy, pz, blk);
			if (dy <= 4) {
				const tx = ox + Math.round(ca * (r - .9)), tz = oz + Math.round(sa * (r - .9));
				if (tx !== px || tz !== pz) set(tx, oy + dy, tz, dy === 4 ? B.ash_glass : B.nightglass);
			}
		}
	}
	set(ox, oy + 6, oz, B.crystal_violet);
	set(ox, oy + 7, oz, B.crystal_cyan);
	set(ox + 1, oy + 7, oz, B.crystal_violet);
	set(ox - 1, oy + 7, oz, B.crystal_violet);
	set(ox, oy + 7, oz + 1, B.crystal_violet);
	set(ox, oy + 7, oz - 1, B.crystal_violet);
	set(ox, oy + 8, oz, B.seam_beacon);
	set(ox + 1, oy + 8, oz, B.crystal_cyan);
	set(ox - 1, oy + 8, oz, B.crystal_cyan);
	set(ox, oy + 8, oz + 1, B.crystal_cyan);
	set(ox, oy + 8, oz - 1, B.crystal_cyan);
	set(ox, oy + 9, oz, B.crystal_violet);
	set(ox, oy + 10, oz, B.prism_crystal);
	set(ox - 2, oy + 3, oz, B.relic_pedestal);
	set(ox + 2, oy + 3, oz, B.relic_pedestal);
	set(ox, oy + 2, oz - 4, B.hearth_brazier);
	set(ox - 3, oy + 2, oz + 3, B.hearth_brazier);
	set(ox + 3, oy + 2, oz + 3, B.hearth_brazier);
	placeChest(set, addChest, ox, oy + 3, oz, LANDMARK_SPECS.seam_wayshrine.lootTable);
}
function buildLandmark(kind, set, addChest, ox, oy, oz) {
	switch (kind) {
		case "briar_shrine":
			buildBriarShrine(set, addChest, ox, oy, oz);
			break;
		case "sun_obelisk":
			buildSunObelisk(set, addChest, ox, oy, oz);
			break;
		case "frost_watchtower":
			buildFrostWatchtower(set, addChest, ox, oy, oz);
			break;
		case "mycelial_cathedral":
			buildMycelialCathedral(set, addChest, ox, oy, oz);
			break;
		case "skyrift_astrolabe":
			buildSkyriftAstrolabe(set, addChest, ox, oy, oz);
			break;
		case "seam_wayshrine": buildSeamWayshrine(set, addChest, ox, oy, oz);
	}
}
/** Cheap raw candidate draw for a landmark region (before structure/sibling clearance). */
function rawLandmarkAt(spec, rx, rz, seed, cl, gen) {
	if (gen < 3) return null;
	if (hash01(rx, spec.salt, rz, seed) >= spec.chance) return null;
	const size = spec.cell * 16;
	const margin = spec.radius + 2;
	const x = rx * size + margin + Math.floor(hash01(rx, spec.salt + 1, rz, seed) * (size - margin * 2));
	const z = rz * size + margin + Math.floor(hash01(rx, spec.salt + 2, rz, seed) * (size - margin * 2));
	let y;
	if (spec.dim === 0) {
		if (cl) {
			const sp = cl.spawn;
			if ((x - sp[0]) ** 2 + (z - sp[1]) ** 2 < 5184) return null;
			const h = cl.heightAt(x, z);
			if (h < 97) return null;
			if (spec.biomes && !spec.biomes.includes(cl.biomeAt(x, z))) return null;
			const r = Math.min(spec.radius, 8);
			const h1 = cl.heightAt(x + r, z), h2 = cl.heightAt(x - r, z), h3 = cl.heightAt(x, z + r), h4 = cl.heightAt(x, z - r);
			const lo = Math.min(h, h1, h2, h3, h4), hi = Math.max(h, h1, h2, h3, h4);
			if (lo < 96 || spec.maxSlope !== void 0 && hi - lo > spec.maxSlope) return null;
			y = Math.max(97, h);
		} else y = 100;
	} else if (spec.dim === 1) y = 58 + Math.floor(hash01(rx, spec.salt + 3, rz, seed) * 34);
	else {
		const sky = skyOf(seed);
		let maxTop = -1;
		for (let dz = -8; dz <= 8; dz += 4) for (let dx = -8; dx <= 8; dx += 4) for (let layer = 0; layer < 2; layer++) {
			const l = sky.layer(x + dx, z + dz, layer);
			if (l && l[1] > maxTop) maxTop = l[1];
		}
		y = maxTop >= 0 ? Math.min(188, maxTop + 14) : 146;
	}
	return {
		kind: spec.kind,
		x,
		y,
		z,
		dim: spec.dim,
		lootTable: spec.lootTable,
		guardMob: spec.guardMob,
		guardCount: spec.guardCount
	};
}
/** Check whether a candidate overlaps any earlier landmark kind in the same dimension. */
function overlapsEarlierLandmark(p, spec, seed, cl, gen) {
	for (const otherKind of LANDMARK_KINDS) {
		if (otherKind === spec.kind) break;
		const u = LANDMARK_SPECS[otherKind];
		if (u.dim !== spec.dim) continue;
		const minDist = spec.radius + u.radius + 16;
		const size = u.cell * 16;
		for (let rz = Math.floor((p.z - minDist) / size); rz <= Math.floor((p.z + minDist) / size); rz++) for (let rx = Math.floor((p.x - minDist) / size); rx <= Math.floor((p.x + minDist) / size); rx++) {
			const q = rawLandmarkAt(u, rx, rz, seed, cl, gen);
			if (q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < minDist * minDist) return true;
		}
	}
	return false;
}
/** Return all landmarks whose footprint overlaps chunk (cx, cz) in `dim`. */
function landmarksNearChunk(dim, cx, cz, seed, cl, gen, isBlocked) {
	if (gen < 3) return [];
	const x0 = cx * 16, z0 = cz * 16;
	const out = [];
	for (const kind of LANDMARK_KINDS) {
		const spec = LANDMARK_SPECS[kind];
		if (spec.dim !== dim) continue;
		const raw = rawLandmarkAt(spec, Math.floor(cx / spec.cell), Math.floor(cz / spec.cell), seed, cl, gen);
		if (!raw) continue;
		if (raw.x + spec.radius < x0 || raw.x - spec.radius > x0 + 15 || raw.z + spec.radius < z0 || raw.z - spec.radius > z0 + 15) continue;
		if (overlapsEarlierLandmark(raw, spec, seed, cl, gen)) continue;
		if (isBlocked && isBlocked(raw.x, raw.z, spec.radius, spec.dim)) continue;
		out.push(raw);
	}
	return out;
}
/** Stamp any biome landmarks overlapping chunk (cx, cz) into `w`. */
function placeLandmarksInChunk(w, dim, cx, cz, seed, cl, gen, isBlocked) {
	const hits = landmarksNearChunk(dim, cx, cz, seed, cl, gen, isBlocked);
	for (const p of hits) buildLandmark(p.kind, (x, y, z, id) => w.set(x, y, z, id), (x, y, z, table) => {
		w.set(x, y, z, B.chest);
		w.ent(x, y, z, "chest", table);
	}, p.x, p.y, p.z);
	return hits;
}
// src/world/gen/structures.ts
function disc(w, x, y, z, R, id, alt = 0, r, altP = 0) {
	for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
		if (dx * dx + dz * dz > R * R + R) continue;
		const useAlt = alt && r ? r() < altP : false;
		w.set(x + dx, y, z + dz, useAlt ? alt : id);
	}
}
/** Level a circular site: foundation below, floor at y, open air above. */
function pad(w, x, y, z, R, floor, alt, r, altP, under = B.stone, clear = 16) {
	for (let dz = -R - 1; dz <= R + 1; dz++) for (let dx = -R - 1; dx <= R + 1; dx++) {
		const d = dx * dx + dz * dz, edge = d > R * R + R;
		if (d > (R + 1) * (R + 1) + R) continue;
		const pick = r() < altP ? alt : floor;
		if (!w.inside(x + dx, y, z + dz)) continue;
		for (let k = 1; k <= 7; k++) w.set(x + dx, y - k, z + dz, under);
		w.set(x + dx, y, z + dz, edge ? under : pick);
		for (let k = 1; k <= clear; k++) w.set(x + dx, y + k, z + dz, 0);
	}
}
function pillar(w, x, y, z, h, id, cap = 0) {
	for (let k = 1; k <= h; k++) w.set(x, y + k, z, id);
	if (cap) w.set(x, y + h + 1, z, cap);
}
function ringOf(n, R, fn, phase = 0) {
	for (let i = 0; i < n; i++) {
		const a = phase + i / n * Math.PI * 2;
		fn(Math.round(Math.cos(a) * R), Math.round(Math.sin(a) * R), i);
	}
}
/** The sight point of a killing floor: its stone, `dy` over the origin. */
var stoneOn = (dy) => (o) => [
	o[0],
	o[1] + dy,
	o[2]
];
function dais(w, x, y, z, block, altar) {
	for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.set(x + dx, y + 1, z + dz, block);
	w.set(x, y + 2, z, altar);
}
/** `hearth`: a hearthstone in the floor opposite the door, a `ward_core` under it where `core`, and the bedroll or
*  workbench moved off the line from the door to it (plan A.5). `burned`: the floor round the hearthstone's cell is
*  burned black (plan A.3 `burned_hearths`). */
function house(w, x, y, z, hw, hd, face, bed, wall, post, roof, loot, burned = false, hearth = false, core = false) {
	for (let dz = -hd; dz <= hd; dz++) for (let dx = -hw; dx <= hw; dx++) {
		for (let k = 1; k <= 5; k++) w.set(x + dx, y - k, z + dz, B.cobble);
		w.set(x + dx, y, z + dz, B.oak_planks);
		for (let k = 1; k <= 6; k++) w.set(x + dx, y + k, z + dz, 0);
	}
	for (let k = 1; k <= 3; k++) for (let dz = -hd; dz <= hd; dz++) for (let dx = -hw; dx <= hw; dx++) {
		const ex = Math.abs(dx) === hw, ez = Math.abs(dz) === hd;
		if (!ex && !ez) continue;
		const corner = ex && ez, window = k === 2 && !corner && (ex && dz % 2 === 0 || ez && dx % 2 === 0);
		w.set(x + dx, y + k, z + dz, corner ? post : window ? B.glass : wall);
	}
	for (let dz = -hd - 1; dz <= hd + 1; dz++) for (let dx = -hw - 1; dx <= hw + 1; dx++) w.set(x + dx, y + 4, z + dz, roof);
	for (let dz = -hd + 1; dz <= hd - 1; dz++) for (let dx = -hw + 1; dx <= hw - 1; dx++) w.set(x + dx, y + 5, z + dz, roof);
	const dxo = face === 0 ? hw : face === 1 ? -hw : 0, dzo = face === 2 ? hd : face === 3 ? -hd : 0, door = face < 2 ? B.door_z : B.door_x;
	w.set(x + dxo, y + 1, z + dzo, door);
	w.set(x + dxo, y + 2, z + dzo, door);
	w.set(x + dxo, y + 3, z + dzo, wall);
	const sx = face === 0 ? 1 : face === 1 ? -1 : 0, sz = face === 2 ? 1 : face === 3 ? -1 : 0;
	for (let k = 1; k <= 2; k++) {
		w.set(x + dxo + sx * k, y + 1, z + dzo + sz * k, 0);
		w.set(x + dxo + sx * k, y + 2, z + dzo + sz * k, 0);
	}
	const cx = x - sx * (hw - 1) - (sx === 0 ? hw - 1 : 0), cz = z - sz * (hd - 1) - (sz === 0 ? hd - 1 : 0);
	w.set(cx, y + 1, cz, B.crate);
	w.ent(cx, y + 1, cz, "crate", loot);
	w.set(x + (sx === 0 ? hw - 1 : -sx * (hw - 1)), y + 1, z + (sz === 0 ? 0 : -sz * (hd - 1)) + (sx === 0 ? 0 : hd - 1), B.lantern);
	const hx = x - sx * (hw - 1), hz = z - sz * (hd - 1);
	if (hearth) {
		w.set(face < 2 ? x : x + 1, y + 1, face < 2 ? z + 1 : z, bed ? B.bedroll : B.workbench);
		w.set(hx, y, hz, B.wardstone);
		if (core) w.set(hx, y - 1, hz, B.ward_core);
	} else w.set(x - sx, y + 1, z - sz, bed ? B.bedroll : B.workbench);
	if (!burned) return;
	for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && w.get(hx + dx, y, hz + dz) === B.oak_planks) w.set(hx + dx, y, hz + dz, B.charred_planks);
}
var STRUCTS = [
	CROSSING,
	PAN,
	FOLD,
	LONE_TREE,
	PRINTS,
	FIRE_RING,
	TREE_FLOOR,
	QUARRY,
	COLUMN,
	SHAFT,
	{
		key: "village",
		dim: 0,
		cell: 20,
		chance: .75,
		radius: 30,
		salt: 11,
		y: "surface",
		biomes: [
			BIOME.plains,
			BIOME.forest,
			BIOME.palewood,
			BIOME.bloomvale,
			BIOME.taiga,
			BIOME.savanna,
			BIOME.desert
		],
		dry: true,
		sight: {
			dist: 12,
			since: 2
		},
		fits(x, z, cl, seed, gen) {
			return gen < 2 || !STRUCTS.some((u) => u.dim === 0 && (u.key === "ruin" || u.key.startsWith("arena")) && regionsNear(u, x, z, 32 + u.radius, (rx, rz) => near(structAt(u, rx, rz, seed, cl, gen), x, z, 32 + u.radius + 1)));
		},
		build(w, x, y, z, r, cl, seed, gen) {
			const bio = cl.biomeAt(x, z), desert = bio === BIOME.desert, taiga = bio === BIOME.taiga;
			const wall = desert ? B.sandstone_bricks : taiga ? B.pine_planks : B.oak_planks, post = desert ? B.sandstone : taiga ? B.pine_log : B.oak_log, roof = desert ? B.sandstone : B.thatch;
			for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
				const rim = Math.abs(dx) === 2 || Math.abs(dz) === 2;
				for (let k = 1; k <= 4; k++) w.set(x + dx, y - k, z + dz, B.cobble);
				w.set(x + dx, y, z + dz, rim ? B.cobble : B.water);
				w.set(x + dx, y + 1, z + dz, rim ? B.cobble : 0);
				for (let k = 2; k <= 5; k++) w.set(x + dx, y + k, z + dz, 0);
			}
			for (const [dx, dz] of [
				[-2, -2],
				[2, -2],
				[-2, 2],
				[2, 2]
			]) pillar(w, x + dx, y + 1, z + dz, 2, post);
			for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) w.set(x + dx, y + 4, z + dz, roof);
			w.set(x, y + 3, z, B.lantern);
			const v = housesOf(x, y, z, r, seed, cl, gen);
			const built = (qx, qz) => gen >= 2 && (Math.abs(qx - x) <= 2 && Math.abs(qz - z) <= 2 || v.houses.some((o) => Math.abs(qx - o.hx) <= o.hw + 1 && Math.abs(qz - o.hz) <= o.hd + 1));
			for (const h of v.houses) {
				const { a, R, hx, hz, hw } = h;
				house(w, hx, h.hy, hz, hw, h.hd, h.face, h.bed, wall, post, roof, "village", v.burned, v.hearths, h.core);
				const steps = Math.ceil(R);
				for (let s = 3; s < steps - hw; s++) {
					const px = Math.round(x + Math.cos(a) * s), pz = Math.round(z + Math.sin(a) * s);
					for (let o = 0; o <= 1; o++) {
						const qx = px + (Math.abs(Math.sin(a)) > .7 ? o : 0), qz = pz + (Math.abs(Math.sin(a)) > .7 ? 0 : o);
						if (w.inside(qx, 100, qz) && !built(qx, qz)) {
							const h = cl.heightAt(qx, qz);
							if (h >= 96) {
								w.set(qx, h, qz, B.path);
								w.set(qx, h + 1, qz, 0);
							}
						}
					}
				}
			}
		}
	},
	{
		key: "ruin",
		dim: 0,
		cell: 8,
		chance: .5,
		radius: 6,
		salt: 23,
		y: "surface",
		dry: true,
		sight: {
			dist: 12,
			since: 2
		},
		fits(x, z, cl, seed, gen) {
			return gen < 2 || !STRUCTS.some((u) => u.dim === 0 && u.key.startsWith("arena") && regionsNear(u, x, z, 8 + u.radius, (rx, rz) => near(structAt(u, rx, rz, seed, cl, gen), x, z, 8 + u.radius + 1)));
		},
		build(w, x, y, z, r, _cl, _seed, gen) {
			for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
				const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4, f = r(), hgt = edge ? r() * 5 | 0 : 0;
				for (let k = 1; k <= 3; k++) w.set(x + dx, y - k, z + dz, B.cobble);
				w.set(x + dx, y, z + dz, f < .35 ? B.moss_stone : f < .6 ? B.cobble : B.stone_bricks);
				for (let k = 1; k <= 5; k++) w.set(x + dx, y + k, z + dz, k <= hgt ? r() < .4 ? B.mossy_bricks : B.stone_bricks : 0);
			}
			w.set(x + 4, y + 1, z, 0);
			w.set(x + 4, y + 2, z, 0);
			w.set(x - 2, y + 1, z - 2, B.chest);
			w.ent(x - 2, y + 1, z - 2, "chest", "ruin");
			if (r() < .45) {
				const ny = gen >= 2 ? y - 1 : y + 1;
				if (gen >= 2) w.set(x + 2, y, z + 2, 0);
				w.set(x + 2, ny, z + 2, B.brood_nest);
				w.ent(x + 2, ny, z + 2, "nest", "gloomshade");
			}
			pillar(w, x, y, z, 2, B.stone_bricks, B.lantern);
		}
	},
	{
		key: "dungeon",
		dim: 0,
		cell: 10,
		chance: .8,
		radius: 34,
		salt: 37,
		y: "under",
		fits(x, z, cl, seed, gen) {
			if (gen < 2) return true;
			const rx = Math.floor(x / 160), rz = Math.floor(z / 160), y = 26 + Math.floor(hash01(rx, 40, rz, seed) * 22);
			const rooms = dungeonRooms(x, z, mulberry32(hashInt(rx, 37, rz, seed)));
			for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) if (Math.max(Math.abs(rooms[i][0] - rooms[j][0]), Math.abs(rooms[i][1] - rooms[j][1])) < 10) return false;
			return !cl || rooms.every((p) => {
				for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) if (cl.heightAt(p[0] + dx, p[1] + dz) <= y + 5) return false;
				return true;
			});
		},
		build(w, x, y, z, r, _cl, _seed, gen) {
			const rooms = dungeonRooms(x, z, r), sealed = gen >= 2;
			const halls = rooms.slice(1).map((b, i) => {
				const a = rooms[i];
				return [
					Math.min(a[0], b[0]) - 1,
					Math.min(a[1], b[1]) - 1,
					Math.max(a[0], b[0]) + 1,
					Math.max(a[1], b[1]) + 1
				];
			});
			const inside = (xx, k, zz) => k >= 0 && k <= 2 && halls.some((h) => xx >= h[0] && xx <= h[2] && zz >= h[1] && zz <= h[3]) || k >= 0 && k <= 4 && rooms.some((p) => Math.abs(xx - p[0]) <= 4 && Math.abs(zz - p[1]) <= 4);
			const box = (x0, z0, x1, z1, h) => {
				for (let zz = z0 - 1; zz <= z1 + 1; zz++) for (let xx = x0 - 1; xx <= x1 + 1; xx++) for (let k = -1; k <= h; k++) if (!(xx < x0 || xx > x1 || zz < z0 || zz > z1 || k < 0 || k === h)) w.set(xx, y + k, zz, 0);
				else if (sealed ? !inside(xx, k, zz) : w.get(xx, y + k, zz) !== 0) w.set(xx, y + k, zz, B.wardstone);
			};
			for (let i = 1; i < rooms.length; i++) {
				const a = rooms[i - 1], b = rooms[i];
				box(Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1, 3);
			}
			rooms.forEach((p, i) => {
				for (let zz = p[1] - 5; zz <= p[1] + 5; zz++) for (let xx = p[0] - 5; xx <= p[0] + 5; xx++) for (let k = -1; k <= 5; k++) {
					const shell = Math.abs(xx - p[0]) === 5 || Math.abs(zz - p[1]) === 5 || k < 0 || k === 5;
					const door = sealed ? shell && inside(xx, k, zz) : shell && k >= 0 && k < 3 && (Math.abs(xx - p[0]) <= 1 || Math.abs(zz - p[1]) <= 1) && k !== 5;
					w.set(xx, y + k, zz, shell && !door ? B.wardstone : 0);
				}
				for (const [dx, dz] of [
					[-4, -4],
					[4, -4],
					[-4, 4],
					[4, 4]
				]) pillar(w, p[0] + dx, y - 1, p[1] + dz, 3, B.stone_bricks, i % 2 ? B.crystal_cyan : B.lantern);
				if (i === rooms.length - 1) {
					w.set(p[0], y, p[1], B.chest);
					w.ent(p[0], y, p[1], "chest", "dungeon");
					w.set(p[0] + 1, y, p[1], B.crate);
					w.ent(p[0] + 1, y, p[1], "crate", "crate");
				} else if (i > 0 || rooms.length < (sealed ? 5 : 4)) {
					w.set(p[0], y, p[1], B.brood_nest);
					w.ent(p[0], y, p[1], "nest", i % 2 ? "rustbound" : "stonegnawer");
				}
				if (r() < .5) {
					w.set(p[0] - 3, y, p[1] + 2, B.crate);
					w.ent(p[0] - 3, y, p[1] + 2, "crate", "crate");
				}
			});
			if (gen >= 3) {
				const plan = storePlan("dungeon", regionOf("dungeon", x), regionOf("dungeon", z), _seed, _cl, gen);
				if (plan) sealDungeon(w, plan);
			}
		}
	},
	{
		key: "arena1",
		dim: 0,
		cell: 14,
		chance: 1,
		radius: 16,
		salt: 101,
		y: "surface",
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(2)
		},
		fits(x, z, cl, seed, gen) {
			if (gen < 2 || !cl) return true;
			const t = BY_KEY.get("arena1"), size = t.cell * 16, p = firstStone(cl, seed), sp = cl.spawn, rx = Math.floor(p[0] / size), rz = Math.floor(p[1] / size);
			if (Math.floor(x / size) === rx && Math.floor(z / size) === rz) return true;
			const o = place(t, rx, rz, seed, cl, gen);
			return Math.hypot(x - sp[0], z - sp[1]) > Math.hypot(o[0] - sp[0], o[2] - sp[1]);
		},
		build(w, x, y, z, r, _cl, seed, gen) {
			pad(w, x, y, z, 13, B.moss_stone, B.grass, r, .35, B.dirt);
			if (gen >= 2) ringOf(6, 11, (dx, dz) => stampTree(w, 0, x + dx, y - 1, z + dz, seed, 6));
			else ringOf(6, 11, (dx, dz) => {
				pillar(w, x + dx, y, z + dz, 5, B.oak_log, B.oak_leaves);
				for (const [a, b] of [
					[1, 0],
					[-1, 0],
					[0, 1],
					[0, -1]
				]) w.set(x + dx + a, y + 5, z + dz + b, B.oak_leaves);
			});
			ringOf(6, 8, (dx, dz) => w.set(x + dx, y + 1, z + dz, B.glowshroom), .5);
			dais(w, x, y, z, B.mossy_bricks, B.altar1);
		}
	},
	{
		key: "arena2",
		dim: 0,
		cell: 18,
		chance: 1,
		radius: 18,
		salt: 103,
		y: "surface",
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(-1)
		},
		fits: floorFits,
		build(w, x, y, z, r, _cl, _seed, gen) {
			pad(w, x, y - 3, z, 14, B.sandstone, B.sand, r, .4, B.sandstone, 19);
			const v2 = gen >= 2, out = v2 ? 17.4 : 16.4;
			if (v2) {
				for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) if (dx * dx + dz * dz <= 210) {
					w.set(x + dx, y - 3, z + dz, B.sand);
					w.set(x + dx, y - 4, z + dz, B.sand);
				}
			}
			for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
				const d = Math.sqrt(dx * dx + dz * dz);
				if (d <= 14.4 || d >= out) continue;
				for (let k = v2 ? -5 : -2; k <= 0; k++) w.set(x + dx, y + k, z + dz, k < -2 ? B.sandstone : B.gilded_bricks);
				for (let k = 1; k <= 8; k++) w.set(x + dx, y + k, z + dz, 0);
			}
			if (v2) ringOf(4, 15, (dx, dz) => pillar(w, x + dx, y, z + dz, 4, B.sandstone_bricks, B.lantern), .78);
			else ringOf(4, 11, (dx, dz) => pillar(w, x + dx, y - 3, z + dz, 4, B.sandstone_bricks, B.lantern), .78);
			dais(w, x, y - 3, z, B.gilded_bricks, B.altar2);
		}
	},
	{
		key: "arena3",
		dim: 0,
		cell: 22,
		chance: 1,
		radius: 17,
		salt: 107,
		y: "surface",
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(2)
		},
		fits: floorFits,
		build(w, x, y, z, r, _cl, _seed, gen) {
			pad(w, x, y, z, 14, B.wardstone, B.stone_bricks, r, .3);
			ringOf(8, 12, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 4 + i % 2 * 2, B.bone_block, B.crystal_cyan));
			if (gen >= 2) ringOf(8, 12, (dx, dz, i) => {
				if (i % 2) w.set(x + dx - Math.round(dx / 12), y, z + dz - Math.round(dz / 12), B.crystal_cyan);
			});
			dais(w, x, y, z, B.wardstone, B.altar3);
		}
	},
	{
		key: "arena5",
		dim: 0,
		cell: 24,
		chance: 1,
		radius: 17,
		salt: 109,
		y: "surface",
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(2)
		},
		fits: floorFits,
		build(w, x, y, z, r, _cl, _seed, gen) {
			pad(w, x, y, z, 14, B.stone_bricks, B.storm_block, r, .12, B.stone, 30);
			ringOf(6, 12, (dx, dz, i) => {
				const h = 8 + i % 3 * 3;
				if (gen < 2) {
					pillar(w, x + dx, y, z + dz, h, B.storm_block);
					return;
				}
				for (let k = 1; k <= h; k++) w.set(x + dx, y + k, z + dz, mastGlassed(k, h) ? B.storm_block : B.stone_bricks);
			});
			dais(w, x, y, z, B.stone_bricks, B.altar5);
		}
	},
	{
		key: "arena7",
		dim: 0,
		cell: 26,
		chance: 1,
		radius: 17,
		salt: 113,
		y: "surface",
		sight: {
			dist: 16,
			point: (o) => [
				o[0],
				o[1] + 2,
				o[2]
			]
		},
		fits: floorFits,
		build(w, x, y, z, r) {
			pad(w, x, y, z, 14, B.nightglass, B.deepstone, r, .5, B.deepstone);
			ringOf(10, 12, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 2 + i % 2 * 3, B.nightglass, B.crystal_violet));
			dais(w, x, y, z, B.nightglass, B.altar7);
		}
	},
	{
		key: "arena8",
		dim: 0,
		cell: 30,
		chance: 1,
		radius: 20,
		salt: 127,
		y: "surface",
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(4)
		},
		fits: floorFits,
		build(w, x, y, z, r, _cl, seed, gen) {
			pad(w, x, y, z, 17, B.stone_bricks, B.cobble, r, .4);
			ringOf(8, 14, (dx, dz) => {
				for (let k = 0; k < 4; k++) disc(w, x + dx, y + 1 + k, z + dz, Math.max(0, 2 - k), B.cobble);
				w.set(x + dx, y + 5, z + dz, B.lantern);
			});
			if (gen < 2) {
				for (let k = 0; k < 2; k++) disc(w, x, y + 1 + k, z, 3 - k, B.wardstone);
				w.set(x, y + 3, z, B.altar8);
				return;
			}
			[
				4,
				4,
				3
			].forEach((R, k) => disc(w, x, y + 1 + k, z, R, B.cairn_base));
			w.set(x, y + 4, z, B.altar8);
			for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let k = 0; k <= 5; k++) if (dx * dx + dz * dz <= 12 && hash01(x + dx, y - k, z + dz, seed + 127) < .5) w.set(x + dx, y - k, z + dz, 0);
		}
	},
	{
		key: "arena4",
		dim: 1,
		cell: 12,
		chance: 1,
		radius: 18,
		salt: 131,
		y: 70,
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(2)
		},
		build(w, x, y, z, r, _cl, seed, gen) {
			for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
				const d = Math.sqrt(dx * dx + dz * dz);
				if (d > 17) continue;
				const bare = r() < .2;
				if (!w.inside(x + dx, y, z + dz)) continue;
				const dome = domeOf(dx, dz);
				for (let k = 1; k <= 5; k++) w.set(x + dx, y - k, z + dz, B.gloomstone);
				w.set(x + dx, y, z + dz, d > 15.5 || bare ? B.gloomstone : B.mycel);
				for (let k = 1; k <= dome; k++) w.set(x + dx, y + k, z + dz, 0);
			}
			if (gen < 2) {
				ringOf(6, 12, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 4, B.gloom_stem, i % 2 ? B.gloomcap_teal : B.gloomcap_violet));
				ringOf(4, 6, (dx, dz) => w.set(x + dx, y + 1, z + dz, B.sporelamp), .4);
				dais(w, x, y, z, B.gloomstone, B.altar4);
				return;
			}
			for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) {
				if (!w.inside(x + dx, y, z + dz)) continue;
				for (let k = 1; k <= 15; k++) {
					if (domeAir(dx, k, dz)) continue;
					if (domeFace(dx, k, dz)) w.set(x + dx, y + k, z + dz, hash01(x + dx, y + k, z + dz, seed) < .2 ? B.gloomcap_teal : B.gloomcap_violet);
					else if (dx * dx + dz * dz <= 324 && !T_SOLID[w.get(x + dx, y + k, z + dz)] && STEPS.some(([a, b, c]) => domeFace(dx + a, k + b, dz + c))) w.set(x + dx, y + k, z + dz, B.gloomstone);
				}
			}
			ringOf(6, 12, (dx, dz, i) => {
				pillar(w, x + dx, y, z + dz, 4, B.gloom_stem);
				for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) w.set(x + dx + a, y + 5, z + dz + b, i % 2 ? B.gloomcap_teal : B.gloomcap_violet);
			});
			ringOf(4, 6, (dx, dz) => w.set(x + dx, y + domeOf(dx, dz) - 2, z + dz, B.sporelamp), .4);
			for (const d of [
				7,
				11,
				15
			]) w.set(x + d, y + domeOf(d, 0), z, B.sporelamp);
			dais(w, x, y, z, B.gloomstone, B.altar4);
		}
	},
	{
		key: "cache1",
		dim: 1,
		cell: 6,
		chance: .6,
		radius: 5,
		salt: 137,
		y: "under",
		sight: {
			dist: 8,
			since: 2
		},
		fits: vaultFits,
		build(w, x, y, z) {
			for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let k = -1; k <= 4; k++) {
				const shell = Math.abs(dx) === 3 || Math.abs(dz) === 3 || k < 0 || k === 4, gap = shell && dz === 3 && Math.abs(dx) <= 0 && k >= 0 && k < 2;
				w.set(x + dx, y + k, z + dz, shell && !gap ? B.wardstone : 0);
			}
			w.set(x, y, z, B.chest);
			w.ent(x, y, z, "chest", "hollow");
			w.set(x - 2, y, z - 2, B.sporelamp);
			w.set(x + 2, y, z - 2, B.sporelamp);
			w.set(x + 2, y, z + 1, B.brood_nest);
			w.ent(x + 2, y, z + 1, "nest", "mycelid_knight");
		}
	},
	LAMP_ROW,
	STUMP,
	{
		key: "arena6",
		dim: 2,
		cell: 12,
		chance: 1,
		radius: 18,
		salt: 139,
		y: 150,
		long: true,
		reach: 56,
		sight: {
			dist: 16,
			since: 2,
			point: stoneOn(2)
		},
		fits(x, z, _cl, seed, gen, base) {
			if (gen < 2) return true;
			for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) if (dx * dx + dz * dz <= 289 && !skyClear(seed, x + dx, z + dz)) return false;
			if (!floorLine(x, z, seed)) return false;
			if (base) return true;
			const size = this.cell * 16, rx = Math.floor(x / size), rz = Math.floor(z / size);
			for (let qz = rz - 1; qz <= rz + 1; qz++) for (let qx = rx - 1; qx <= rx + 1; qx++) {
				if (qx === rx && qz === rz) continue;
				const o = structBase(this, qx, qz, seed, null, gen);
				if (o && floorsNear(x, z, o[0], o[2], seed)) return false;
			}
			return true;
		},
		build(w, x, y, z, r, _cl, seed, gen) {
			for (let k = 0; k < 5; k++) disc(w, x, y - k, z, 15 - k * 2, B.riftstone, B.prism_crystal, r, k === 0 ? .06 : 0);
			for (let dz = -15; dz <= 15; dz++) for (let dx = -15; dx <= 15; dx++) if (dx * dx + dz * dz <= 240) for (let k = 1; k <= 18; k++) w.set(x + dx, y + k, z + dz, 0);
			ringOf(8, 13, (dx, dz, i) => pillar(w, x + dx, y, z + dz, 3 + i % 2 * 4, B.prism_crystal));
			dais(w, x, y, z, B.riftstone, B.altar6);
			if (gen < 2) return;
			const [dir, n] = floorLine(x, z, seed), [ax, az] = DIRS[dir];
			for (let j = 1; j <= n; j++) w.set(x + ax * (15 + 2 * j), y, z + az * (15 + 2 * j), B.riftstone);
		}
	},
	{
		key: "cache2",
		dim: 2,
		cell: 6,
		chance: .6,
		radius: 5,
		salt: 149,
		y: 132,
		sight: {
			dist: 8,
			since: 2
		},
		fits(x, z, _cl, seed, gen) {
			if (gen < 2) return true;
			const sky = skyOf(seed);
			for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) for (let layer = 0; layer < 2; layer++) {
				const l = sky.layer(x + dx, z + dz, layer);
				if (l && Math.max(2, l[0]) <= 137 && l[1] + 10 >= 129) return false;
			}
			return true;
		},
		build(w, x, y, z, r) {
			for (let k = 0; k < 3; k++) disc(w, x, y - k, z, 4 - k, k === 0 ? B.skyturf : B.riftstone);
			w.set(x, y + 1, z, B.chest);
			w.ent(x, y + 1, z, "chest", "rift");
			pillar(w, x + 3, y, z, 3, B.star_log, B.prism_crystal);
			pillar(w, x - 3, y, z, 2, B.star_log, B.prism_crystal);
		}
	},
	{
		key: "sea_store",
		dim: 0,
		cell: 24,
		chance: .5,
		radius: 34,
		salt: 257,
		y: "under",
		since: 3,
		site: true,
		fits(x, z, cl, seed, gen) {
			if (!cl || cl.biomeAt(x, z) !== BIOME.ocean || cl.heightAt(x, z) > 88) return false;
			const plan = planAt("sea_store", [
				x,
				0,
				z
			], regionOf("sea_store", x), regionOf("sea_store", z), seed, cl, gen);
			return !!plan && plan.rooms[0].y > 6 && plan.rooms.every((q) => {
				for (let dz = -1; dz <= q.d; dz += 2) for (let dx = -1; dx <= q.w; dx += 2) if (cl.heightAt(q.x + dx, q.z + dz) < q.y + q.h + 2) return false;
				return true;
			}) && dungeonClear(plan, 34, seed, cl, gen);
		},
		build(w, x, y, z, _r, cl, seed, gen) {
			storeBuild(w, "sea_store", x, y, z, cl, seed, gen);
		}
	},
	{
		key: "mud_store",
		dim: 0,
		cell: 12,
		chance: .5,
		radius: 30,
		salt: 263,
		y: "under",
		since: 3,
		site: true,
		fits(x, z, cl, seed, gen) {
			if (!cl || cl.biomeAt(x, z) !== BIOME.swamp || cl.heightAt(x, z) <= 96) return false;
			const plan = planAt("mud_store", [
				x,
				0,
				z
			], regionOf("mud_store", x), regionOf("mud_store", z), seed, cl, gen);
			return !!plan && plan.rooms[3].y > 6 && plan.rooms.every((q) => cl.heightAt(q.x + 4, q.z + 4) > q.y + q.h + 2) && dungeonClear(plan, 30, seed, cl, gen);
		},
		build(w, x, y, z, _r, cl, seed, gen) {
			storeBuild(w, "mud_store", x, y, z, cl, seed, gen);
		}
	},
	{
		key: "quarry_store",
		dim: 0,
		cell: 8,
		chance: .5,
		radius: 9,
		salt: 211,
		y: "surface",
		since: 3,
		long: true,
		reach: 72,
		fits(x, z, cl, seed, gen) {
			const rx = regionOf("quarry_store", x), rz = regionOf("quarry_store", z), q = structAt(QUARRY, rx, rz, seed, cl, gen);
			if (!q || q[0] !== x || q[2] !== z || hash01(rx, 271, rz, seed) >= .5) return false;
			for (let qz = rz - 2; qz <= rz + 2; qz++) for (let qx = rx - 2; qx <= rx + 2; qx++) {
				if (qz > rz || qz === rz && qx >= rx || hash01(qx, 271, qz, seed) >= .5) continue;
				const o = structAt(QUARRY, qx, qz, seed, cl, gen);
				if (o && near(o, x, z, 146)) return false;
			}
			if (!cl) return true;
			const plan = planAt("quarry_store", q, rx, rz, seed, cl, gen);
			if (!plan || !dungeonClear(plan, 72, seed, cl, gen)) return false;
			const { d } = quarryAxes(x, z, cl), line = [];
			for (let a = 7; a <= 64; a += 4) line.push([x + a * d[0], z + a * d[1]]);
			for (const u of STRUCTS) {
				if (u.dim !== 0 || !OLD_NEAR(u.key) || !has(u, gen)) continue;
				const r = u.radius + 8;
				if (regionsNear(u, x, z, 72 + r, (ux, uz) => {
					const o = structAt(u, ux, uz, seed, cl, gen);
					return !!o && line.some(([px, pz]) => near(o, px, pz, r));
				})) return false;
			}
			return true;
		},
		build(w, x, y, z, _r, cl, seed, gen) {
			storeBuild(w, "quarry_store", x, y, z, cl, seed, gen);
		}
	},
	{
		key: "sand_store",
		dim: 0,
		cell: 16,
		chance: .6,
		radius: 28,
		salt: 277,
		y: "under",
		since: 3,
		site: true,
		fits(x, z, cl, seed, gen) {
			if (!cl || cl.biomeAt(x, z) !== BIOME.desert) return false;
			const a = cl.heightAt(x + 14, z), b = cl.heightAt(x - 14, z), c = cl.heightAt(x, z + 14), d = cl.heightAt(x, z - 14);
			if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 9 || Math.min(a, b, c, d) < 96) return false;
			if (regionsNear(FIRE_RING, x, z, 64, (fx, fz) => near(draw(FIRE_RING, fx, fz, seed, cl, gen, false), x, z, 64))) return false;
			const plan = planAt("sand_store", [
				x,
				0,
				z
			], regionOf("sand_store", x), regionOf("sand_store", z), seed, cl, gen);
			return !!plan && plan.rooms[0].y > 6 && plan.rooms.every((q) => {
				for (let dz = -1; dz <= q.d; dz++) for (let dx = -1; dx <= q.w; dx++) if (cl.heightAt(q.x + dx, q.z + dz) < q.y + q.h + 2) return false;
				return true;
			}) && plan.halls.every((hl) => {
				for (let hz = hl.z0 - 1; hz <= hl.z1 + 1; hz++) for (let hx = hl.x0 - 1; hx <= hl.x1 + 1; hx++) if (cl.heightAt(hx, hz) < hl.y1 + 2) return false;
				return true;
			}) && dungeonClear(plan, 28, seed, cl, gen);
		},
		build(w, x, y, z, _r, cl, seed, gen) {
			storeBuild(w, "sand_store", x, y, z, cl, seed, gen);
		}
	},
	{
		key: "air_store",
		dim: 2,
		cell: 20,
		chance: .5,
		radius: 14,
		salt: 283,
		y: 150,
		since: 3,
		site: true,
		fits(x, z, _cl, seed) {
			for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (skyColumn(seed, x + 4 * i, z + 4 * j).top >= 0) return false;
			return true;
		},
		build(w, x, y, z, _r, cl, seed, gen) {
			storeBuild(w, "air_store", x, y, z, cl, seed, gen);
		}
	}
];
/** Whether a store plan's rooms, passages and cuts clear every Sealed Store (`dungeon`) in 3D, including shells. */
function dungeonClear(plan, reach, seed, cl, gen) {
	const dung = BY_KEY.get("dungeon");
	const [x, , z] = plan.origin;
	let boxes = null;
	return !regionsNear(dung, x, z, reach + dung.radius + 4, (rx, rz) => {
		const dp = storePlan("dungeon", rx, rz, seed, cl, gen);
		if (!dp) return false;
		if (!boxes) {
			boxes = [];
			for (const r of plan.rooms) boxes.push([
				r.x - 1,
				r.y - 1,
				r.z - 1,
				r.x + r.w,
				r.y + r.h,
				r.z + r.d
			]);
			for (const h of plan.halls) boxes.push([
				h.x0 - 1,
				h.y0 - 1,
				h.z0 - 1,
				h.x1 + 1,
				h.y1 + 1,
				h.z1 + 1
			]);
			for (const [cx, cy, cz] of plan.cut) boxes.push([
				cx - 1,
				cy - 1,
				cz - 1,
				cx + 1,
				cy + 1,
				cz + 1
			]);
		}
		for (const r of dp.rooms) for (const b of boxes) if (b[0] <= r.x + r.w && b[3] >= r.x - 1 && b[1] <= r.y + r.h && b[4] >= r.y - 1 && b[2] <= r.z + r.d && b[5] >= r.z - 1) return true;
		for (const h of dp.halls) for (const b of boxes) if (b[0] <= h.x1 + 1 && b[3] >= h.x0 - 1 && b[1] <= h.y1 + 1 && b[4] >= h.y0 - 1 && b[2] <= h.z1 + 1 && b[5] >= h.z0 - 1) return true;
		return false;
	});
}
/** Build a store of step 5 at its origin from its plan. */
function storeBuild(w, kind, x, y, z, cl, seed, gen) {
	const plan = planAt(kind, [
		x,
		y,
		z
	], regionOf(kind, x), regionOf(kind, z), seed, cl, gen);
	if (plan) buildStore(w, plan);
}
var BY_KEY = new Map(STRUCTS.map((s) => [s.key, s]));
/** From step 4 on a vault of the hollow lies outside the round of every killing floor near it, so its doorway opens on
*  the passage its lamp row cuts. `lamp_row` takes the same test, so that it keeps the vault's origins. */
function vaultFits(x, z, _cl, seed, gen) {
	if (gen < 2) return true;
	const a4 = BY_KEY.get("arena4");
	return !regionsNear(a4, x, z, 25, (rx, rz) => near(structAt(a4, rx, rz, seed, null, gen), x, z, 26));
}
/** The height of the dome of `arena4` over the column (dx, dz) of its origin, and whether a cell of it is air or its inner
*  face: a cell outside the air beside one in it, or over one. */
var DOME = Array.from({ length: 1681 }, (_, i) => {
	const dx = i % 41 - 20, dz = Math.floor(i / 41) - 20, d = Math.sqrt(dx * dx + dz * dz);
	return d > 17 ? 0 : Math.round(Math.sqrt(Math.max(0, 256 - d * d)) * .8);
});
var domeOf = (dx, dz) => Math.abs(dx) > 20 || Math.abs(dz) > 20 ? 0 : DOME[(dz + 20) * 41 + dx + 20];
var domeAir = (dx, k, dz) => k >= 1 && k <= domeOf(dx, dz);
var STEPS = [
	[
		1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		0,
		0,
		1
	],
	[
		0,
		0,
		-1
	],
	[
		0,
		-1,
		0
	],
	[
		0,
		1,
		0
	]
];
var domeFace = (dx, k, dz) => k >= 1 && !domeAir(dx, k, dz) && STEPS.some(([a, b, c]) => domeAir(dx + a, k + b, dz + c));
/** Whether cell `k` (1 at the foot) of a mast of `h` of `arena5` is glassed stone. */
var mastGlassed = (k, h) => {
	const third = Math.floor(3 * (k - 1) / h);
	return third === 2 || (third === 1 ? k % 3 !== 0 : k % 3 === 0);
};
/** Whether a column of the islands is clear of every island, and of a tree or a spire on one, from 6 under the height of
*  `arena6` to 19 over it: the floor's disc, its pillars, the air it clears and a cell round them. */
function skyClear(seed, x, z) {
	const sky = skyOf(seed);
	for (let layer = 0; layer < 2; layer++) {
		const l = sky.layer(x, z, layer);
		if (l && Math.max(2, l[0]) <= 169 && l[1] + 10 >= 144) return false;
	}
	return true;
}
/** The line of stones off the rim of the `arena6` with its origin at (x, z): one of the four directions and the count of
*  stones, 15 + 2 to 15 + 2 * count strides out, from a hashed 12 to 40 strides. The direction is the hashed one or, where
*  an island lies by that line, the next of the four in order with none; null where all four have one. */
function floorLine(x, z, seed) {
	const size = 192, h = hash01(Math.floor(x / size), 142, Math.floor(z / size), seed) * 4, first = Math.floor(h), n = Math.floor((12 + Math.floor((h - first) * 29)) / 2);
	for (let i = 0; i < 4; i++) {
		const dir = (first + i) % 4, [ax, az] = DIRS[dir];
		let clear = true;
		for (let s = 16; s <= 16 + 2 * n && clear; s++) for (let o = -1; o <= 1; o++) if (!skyClear(seed, x + ax * s - az * o, z + az * s + ax * o)) {
			clear = false;
			break;
		}
		if (clear) return [dir, n];
	}
	return null;
}
/** The stones of the line of the `arena6` at (x, z), as columns. */
function lineCells(x, z, seed) {
	const [dir, n] = floorLine(x, z, seed), [ax, az] = DIRS[dir];
	return Array.from({ length: n }, (_, j) => [x + ax * (17 + 2 * j), z + az * (17 + 2 * j)]);
}
/** Whether two `arena6` floors, each its disc to the rim of the air it clears and its line, come within two cells. */
function floorsNear(x, z, u, v, seed) {
	if (Math.hypot(x - u, z - v) <= 34) return true;
	const a = lineCells(x, z, seed), b = lineCells(u, v, seed);
	if (a.some(([p, q]) => Math.hypot(p - u, q - v) <= 18) || b.some(([p, q]) => Math.hypot(p - x, q - z) <= 18)) return true;
	return a.some(([p, q]) => b.some(([r, s]) => Math.max(Math.abs(p - r), Math.abs(q - s)) <= 3));
}
/** From step 4 on a killing floor gives way to every floor of a lower number in its realm that lies within the two radii
*  plus 2, so that no floor is stamped over another. */
function floorFits(x, z, cl, seed, gen) {
	if (gen < 2) return true;
	const n = Number(this.key.slice(5));
	return !STRUCTS.some((u) => u.dim === this.dim && u.key.startsWith("arena") && Number(u.key.slice(5)) < n && regionsNear(u, x, z, this.radius + u.radius + 2, (rx, rz) => near(structAt(u, rx, rz, seed, cl, gen), x, z, this.radius + u.radius + 2)));
}
/** The rows a site keeps 40 strides from, in its own realm. */
var OLD_NEAR = (k) => k === "village" || k === "ruin" || k.startsWith("arena");
var SPAWN_CLEAR = 48;
var OLD_CLEAR = 40;
var structRow = (key) => BY_KEY.get(key);
var has = (t, gen) => (t.since ?? 1) <= gen;
var memo = /* @__PURE__ */ new Map();
var MEMO_MAX = 5e4;
/** The regions of a row whose origins can lie within `d` of (x, z) across the ground. */
function regionsNear(t, x, z, d, fn) {
	const size = t.cell * 16;
	for (let rz = Math.floor((z - d) / size); rz <= Math.floor((z + d) / size); rz++) for (let rx = Math.floor((x - d) / size); rx <= Math.floor((x + d) / size); rx++) if (fn(rx, rz)) return true;
	return false;
}
var near = (o, x, z, d) => !!o && (o[0] - x) ** 2 + (o[2] - z) ** 2 < d * d;
/** The origin a row draws for a region with every part of its test; `apart` false leaves out the rule of sites apart. */
function draw(t, rx, rz, seed, cl, gen, apart, base = false) {
	if (!t.site && !t.fits) return place(t, rx, rz, seed, cl, gen);
	const k = `${t.key},${rx},${rz},${seed},${gen},${cl ? 1 : 0},${apart ? 1 : 0},${base ? 1 : 0}`;
	const hit = memo.get(k);
	if (hit !== void 0) return hit;
	let o = place(t, rx, rz, seed, cl, gen);
	if (o && t.site && t.dim === 0 && cl) {
		const sp = cl.spawn;
		if (near(o, sp[0], sp[1], SPAWN_CLEAR)) o = null;
	}
	if (o && t.fits && !t.fits(o[0], o[2], cl, seed, gen, base)) o = null;
	if (o && t.site) {
		const [x, , z] = o;
		for (const u of STRUCTS) {
			if (u.dim !== t.dim || !OLD_NEAR(u.key) || !has(u, gen)) continue;
			const d = Math.max(OLD_CLEAR, t.radius + u.radius + 2);
			if (regionsNear(u, x, z, d, (ux, uz) => near(structAt(u, ux, uz, seed, cl, gen), x, z, d))) {
				o = null;
				break;
			}
		}
	}
	if (o && apart && t.site && t.dim === 0 && !t.walks) {
		const [x, , z] = o;
		for (const u of STRUCTS) {
			if (u === t || u.dim !== 0 || !u.site || u.walks || !has(u, gen)) continue;
			const d = t.radius + u.radius + 2;
			if (regionsNear(u, x, z, d, (ux, uz) => near(draw(u, ux, uz, seed, cl, gen, false), x, z, d))) {
				o = null;
				break;
			}
		}
	}
	if (memo.size >= MEMO_MAX) memo.clear();
	memo.set(k, o);
	return o;
}
/** The placement fields alone: chance, the drawn x and z, the dry and biome tests, and the height. */
function place(t, rx, rz, seed, cl, gen) {
	if (hash01(rx, t.salt, rz, seed) >= t.chance) return null;
	const size = t.cell * 16, margin = t.radius + 2;
	let x = rx * size + margin + Math.floor(hash01(rx, t.salt + 1, rz, seed) * (size - margin * 2));
	let z = rz * size + margin + Math.floor(hash01(rx, t.salt + 2, rz, seed) * (size - margin * 2));
	if (t.key === "arena1" && gen >= 2) {
		const p = cl && firstStone(cl, seed);
		if (p && Math.floor(p[0] / size) === rx && Math.floor(p[1] / size) === rz) {
			x = Math.max(rx * size + margin, Math.min(rx * size + size - margin - 1, p[0]));
			z = Math.max(rz * size + margin, Math.min(rz * size + size - margin - 1, p[1]));
		}
	} else if (t.key === "arena1" && rx === 0 && rz === 0) {
		x = 70 + Math.floor(hash01(1, 2, 3, seed) * 50);
		z = 60 + Math.floor(hash01(3, 2, 1, seed) * 50);
	}
	let y;
	if (t.y === "surface") {
		const h = cl ? cl.heightAt(x, z) : 100;
		if (t.dry && h < 97) return null;
		if (t.biomes && cl && !t.biomes.includes(cl.biomeAt(x, z))) return null;
		if (t.key === "village" && cl) {
			const a = cl.heightAt(x + 14, z), b = cl.heightAt(x - 14, z), c = cl.heightAt(x, z + 14), d = cl.heightAt(x, z - 14);
			if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > 9 || Math.min(a, b, c, d) < 96) return null;
		}
		y = Math.max(97, h);
	} else if (t.y === "under") y = t.dim === 0 ? 26 + Math.floor(hash01(rx, t.salt + 3, rz, seed) * 22) : 40 + Math.floor(hash01(rx, t.salt + 3, rz, seed) * 80);
	else y = t.y;
	return [
		x,
		y,
		z
	];
}
/** Where the first `arena1` of a world stands, from the spawn: a hashed 120 to 260 strides off, south-east (between +x
*  and +z) for three seeds in four and in a hashed direction for the fourth. Each draw is the chance draw of an `arena1`
*  region, which its chance of 1 never reads, so none moves another origin. */
function firstStone(cl, seed) {
	const sp = cl.spawn, d = 120 + Math.floor(hash01(7, 101, 5, seed) * 141);
	const a = hash01(5, 101, 9, seed) < .75 ? hash01(9, 101, 5, seed) * Math.PI / 2 : hash01(5, 101, 7, seed) * Math.PI * 2;
	return [Math.round(sp[0] + Math.cos(a) * d), Math.round(sp[1] + Math.sin(a) * d)];
}
/** The origin as `structAt` draws it, but with the row's test in its `base` form. */
function structBase(t, rx, rz, seed, cl, gen) {
	return has(t, gen) ? draw(t, rx, rz, seed, cl, gen, true, true) : null;
}
/** Origin of the structure in a region, or null if the region has none. `gen` is the world's generator version. */
function structAt(t, rx, rz, seed, cl, gen) {
	return has(t, gen) ? draw(t, rx, rz, seed, cl, gen, true) : null;
}
/** Whether a biome landmark at (x, z) with `radius` in `dim` would come too close to any existing site, village, ruin, arena, or store. */
function isLandmarkBlocked(x, z, radius, dim, seed, cl, gen) {
	for (const u of STRUCTS) {
		if (u.dim !== dim || u.walks || !has(u, gen)) continue;
		const reach = u.long ? u.reach : u.radius;
		const d = OLD_NEAR(u.key) ? Math.max(OLD_CLEAR, radius + reach + 6) : radius + reach + 6;
		if (regionsNear(u, x, z, d, (ux, uz) => near(structAt(u, ux, uz, seed, cl, gen), x, z, d))) return true;
	}
	return false;
}
function stampStructures(w, dim, cx, cz, seed, cl, gen) {
	const x0 = cx * 16, z0 = cz * 16;
	for (const t of STRUCTS) {
		if (t.dim !== dim || !has(t, gen)) continue;
		const rx = Math.floor(cx / t.cell), rz = Math.floor(cz / t.cell);
		if (!t.long) {
			const o = structAt(t, rx, rz, seed, cl, gen);
			if (!o) continue;
			if (o[0] + t.radius < x0 || o[0] - t.radius > x0 + 15 || o[2] + t.radius < z0 || o[2] - t.radius > z0 + 15) continue;
			t.build(w, o[0], o[1], o[2], mulberry32(hashInt(rx, t.salt, rz, seed)), cl, seed, gen);
			continue;
		}
		const R = t.reach;
		for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
			const o = structAt(t, rx + dx, rz + dz, seed, cl, gen);
			if (!o || o[0] + R < x0 || o[0] - R > x0 + 15 || o[2] + R < z0 || o[2] - R > z0 + 15) continue;
			t.build(w, o[0], o[1], o[2], mulberry32(hashInt(rx + dx, t.salt, rz + dz, seed)), cl, seed, gen);
		}
	}
	placeLandmarksInChunk(w, dim, cx, cz, seed, cl, gen, (x, z, r, d) => isLandmarkBlocked(x, z, r, d, seed, cl, gen));
}
/** The houses of a village with its origin at (x, y, z), from the draws the village build makes of `r`, in its order. */
function housesOf(x, y, z, r, seed, cl, gen) {
	const n = 4 + (r() * 3 | 0), phase = r() * 6.283, houses = [];
	for (let i = 0; i < n; i++) {
		const a = phase + i / n * 6.283, R = 13 + r() * 9, hx = Math.round(x + Math.cos(a) * R), hz = Math.round(z + Math.sin(a) * R);
		const hw = 2 + (r() * 2 | 0), hd = 2 + (r() * 2 | 0), hy = Math.max(97, cl.heightAt(hx, hz));
		const face = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? Math.cos(a) > 0 ? 1 : 0 : Math.sin(a) > 0 ? 3 : 2;
		const bed = r() >= .5, sx = face === 0 ? 1 : face === 1 ? -1 : 0, sz = face === 2 ? 1 : face === 3 ? -1 : 0;
		houses.push({
			hx,
			hy,
			hz,
			hw,
			hd,
			face,
			a,
			R,
			bed,
			hearth: [
				hx - sx * (hw - 1),
				hy,
				hz - sz * (hd - 1)
			],
			core: hash01(hx, 239, hz, seed) < .125
		});
	}
	const rx = Math.floor(x / (BY_KEY.get("village").cell * 16)), rz = Math.floor(z / (BY_KEY.get("village").cell * 16));
	const hearths = gen >= 2;
	return {
		x,
		y,
		z,
		burned: hearths && cl.biomeAt(x, z) === BIOME.savanna && hash01(rx, 18, rz, seed) < .4,
		hearths,
		houses
	};
}
/** The middle of each room of a dungeon with its origin at (x, z), from the draws that open its build: the first room
*  at the origin, then for each next one across or along, the length and the sign, clamped 24 from the origin. */
function dungeonRooms(x, z, r) {
	const rooms = [[x, z]];
	const n = 3 + (r() * 3 | 0);
	for (let i = 1; i < n; i++) {
		const p = rooms[i - 1], horiz = r() < .5, d = (12 + (r() * 5 | 0)) * (r() < .5 ? -1 : 1);
		rooms.push([Math.max(x - 24, Math.min(x + 24, p[0] + (horiz ? d : 0))), Math.max(z - 24, Math.min(z + 24, p[1] + (horiz ? 0 : d)))]);
	}
	return rooms;
}
// src/world/gen/overworld.ts
var PAD = 6;
var W = 28;
var LY$1 = 65;
var OVERWORLD_ORES = [
	{
		b: "dirt",
		n: 5,
		size: 22,
		y0: 40,
		y1: 150
	},
	{
		b: "gravel",
		n: 4,
		size: 18,
		y0: 10,
		y1: 130
	},
	{
		b: "coal_ore",
		n: 14,
		size: 10,
		y0: 30,
		y1: 190
	},
	{
		b: "iron_ore",
		n: 11,
		size: 6,
		y0: 12,
		y1: 120
	},
	{
		b: "gold_ore",
		n: 4,
		size: 5,
		y0: 6,
		y1: 60
	},
	{
		b: "mana_ore",
		n: 3,
		size: 4,
		y0: 8,
		y1: 72
	},
	{
		b: "lumenite_ore",
		n: 2,
		size: 4,
		y0: 4,
		y1: 34
	},
	{
		b: "cindrite_ore",
		n: 3,
		size: 5,
		y0: 3,
		y1: 26
	},
	{
		b: "eclipsium_ore",
		n: 1,
		size: 3,
		y0: 2,
		y1: 14
	}
];
var TREES = {
	[BIOME.plains]: [
		.0025,
		0,
		0,
		0
	],
	[BIOME.forest]: [
		.04,
		0,
		2,
		.18
	],
	[BIOME.palewood]: [
		.035,
		2,
		0,
		.1
	],
	[BIOME.bloomvale]: [
		.022,
		5,
		5,
		0
	],
	[BIOME.taiga]: [
		.035,
		1,
		1,
		0
	],
	[BIOME.tundra]: [
		.003,
		1,
		1,
		0
	],
	[BIOME.savanna]: [
		.005,
		4,
		4,
		0
	],
	[BIOME.jungle]: [
		.06,
		3,
		0,
		.35
	],
	[BIOME.swamp]: [
		.014,
		6,
		6,
		0
	],
	[BIOME.crags]: [
		.006,
		1,
		1,
		0
	]
};
function placeOres(blocks, cx, cz, seed, ores, hosts) {
	const rnd = mulberry32(hashInt(cx, 7, cz, seed));
	for (const o of ores) {
		const id = B[o.b];
		for (let n = 0; n < o.n; n++) {
			let x = rnd() * 16 | 0, z = rnd() * 16 | 0, y = o.y0 + rnd() * (o.y1 - o.y0) | 0;
			for (let s = 0; s < o.size; s++) {
				const i = (z << 4 | x) << 8 | y;
				if (hosts.includes(blocks[i])) blocks[i] = id;
				const a = rnd() * 6 | 0;
				if (a === 0 && x < 15) x++;
				else if (a === 1 && x > 0) x--;
				else if (a === 2 && z < 15) z++;
				else if (a === 3 && z > 0) z--;
				else if (a === 4 && y < 250) y++;
				else if (y > 1) y--;
			}
		}
	}
}
function blob(w, cx, cy, cz, rx, ry, id, rnd) {
	const R = Math.ceil(rx), RY = Math.ceil(ry);
	for (let dy = -RY; dy <= RY; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
		const d = (dx * dx + dz * dz) / (rx * rx) + dy * dy / (ry * ry);
		if (d > 1) continue;
		if (d > .62 && rnd() < .3) continue;
		w.soft(cx + dx, cy + dy, cz + dz, id);
	}
}
function disk(w, cx, y, cz, r, id, rnd) {
	for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
		if (r > 0 && Math.abs(dx) === r && Math.abs(dz) === r && (r > 1 || rnd() < .6)) continue;
		w.soft(cx + dx, y, cz + dz, id);
	}
}
/** Stamp a tree. kinds: 0 oak, 1 pine, 2 palebark, 3 kapok, 4 flat-top kapok, 5 rosewood, 6 swamp oak. `trunk`: the
*  trunk's height in place of the drawn one, which is still drawn, so that every draw after it is as without. */
function stampTree(w, kind, x, y, z, seed, trunk) {
	const rnd = mulberry32(hashInt(x, y, z, seed)), T = (drawn) => trunk ?? drawn;
	let log, leaves, th;
	switch (kind) {
		case 1:
			log = B.pine_log;
			leaves = B.pine_leaves;
			th = T(6 + (rnd() * 4 | 0));
			w.soft(x, y + th + 1, z, leaves);
			for (let k = 0, yy = y + th; yy >= y + 3; yy--, k++) disk(w, x, yy, z, Math.min(3, 1 + k % 2 + (k / 4 | 0)), leaves, rnd);
			break;
		case 2:
			log = B.pale_log;
			leaves = B.pale_leaves;
			th = T(5 + (rnd() * 3 | 0));
			blob(w, x, y + th, z, 2.1, 2.5, leaves, rnd);
			break;
		case 3: {
			log = B.kapok_log;
			leaves = B.kapok_leaves;
			th = T(9 + (rnd() * 7 | 0));
			blob(w, x, y + th, z, 3.7, 2.3, leaves, rnd);
			const n = 1 + (rnd() * 2 | 0);
			for (let i = 0; i < n; i++) {
				const a = rnd() * 6.283, hy = y + 4 + (rnd() * (th - 6) | 0);
				blob(w, x + Math.round(Math.cos(a) * 2), hy, z + Math.round(Math.sin(a) * 2), 2.1, 1.4, leaves, rnd);
			}
			break;
		}
		case 4:
			log = B.kapok_log;
			leaves = B.kapok_leaves;
			th = T(4 + (rnd() * 3 | 0));
			disk(w, x, y + th, z, 3, leaves, rnd);
			disk(w, x, y + th + 1, z, 2, leaves, rnd);
			break;
		case 5:
			log = B.rose_log;
			leaves = B.rose_leaves;
			th = T(4 + (rnd() * 3 | 0));
			blob(w, x, y + th + 1, z, 3.3, 2.3, leaves, rnd);
			break;
		case 6:
			log = B.oak_log;
			leaves = B.oak_leaves;
			th = T(4 + (rnd() * 3 | 0));
			blob(w, x, y + th, z, 3.4, 1.9, leaves, rnd);
			break;
		default:
			log = B.oak_log;
			leaves = B.oak_leaves;
			th = T(4 + (rnd() * 3 | 0));
			blob(w, x, y + th + 1, z, 2.7, 2.2, leaves, rnd);
	}
	for (let i = 1; i <= th; i++) w.set(x, y + i, z, log);
	if (w.get(x, y, z) === B.grass || w.get(x, y, z) === B.snowy_grass) w.set(x, y, z, B.dirt);
}
var OverworldGen = class {
	seed;
	gen;
	cl;
	c1;
	c2;
	t1;
	t2;
	nEnt;
	nRav;
	nRavG;
	nDeep;
	nMag;
	nPatch;
	ph = new Int16Array(W * W);
	pb = new Uint8Array(W * W);
	pOpen = new Uint8Array(W * W);
	pTemp = new Float32Array(W * W);
	pRav = new Float32Array(W * W);
	f1 = /* @__PURE__ */ new Float32Array(1625);
	f2 = /* @__PURE__ */ new Float32Array(1625);
	f3 = /* @__PURE__ */ new Float32Array(1625);
	col = newCol();
	pLow = /* @__PURE__ */ new Int16Array(256);
	/** `gen`: the world's generator version (core/constants.ts GEN). */
	constructor(seed, gen) {
		this.seed = seed;
		this.gen = gen;
		this.cl = new Climate(seed);
		this.c1 = new Simplex(seed + 101);
		this.c2 = new Simplex(seed + 103);
		this.t1 = new Simplex(seed + 107);
		this.t2 = new Simplex(seed + 109);
		this.nEnt = new Simplex(seed + 113);
		this.nRav = new Simplex(seed + 127);
		this.nRavG = new Simplex(seed + 131);
		this.nDeep = new Simplex(seed + 137);
		this.nMag = new Simplex(seed + 139);
		this.nPatch = new Simplex(seed + 149);
	}
	generate(cx, cz) {
		const blocks = new Uint8Array(CVOL), biomes = /* @__PURE__ */ new Uint8Array(256);
		const ox = cx * 16, oz = cz * 16, seed = this.seed;
		const w = new ChunkWriter(blocks, ox, oz);
		const { ph, pb, pOpen, pTemp, pRav, col, f1, f2, f3 } = this;
		const AIR = 0, STONE = B.stone, DEEP = B.deepstone, DIRT = B.dirt, GRASS = B.grass, SAND = B.sand, WATER = B.water, LAVA = B.lava, BED = B.bedrock;
		let maxH = 96;
		for (let lz = -6; lz < 16 + PAD; lz++) for (let lx = -6; lx < 16 + PAD; lx++) {
			const p = (lz + PAD) * W + lx + PAD, wx = ox + lx, wz = oz + lz;
			this.cl.sample(wx, wz, col);
			const h = Math.floor(col.h);
			ph[p] = h;
			pb[p] = col.biome;
			pTemp[p] = col.temp;
			if (h > maxH) maxH = h;
			const rr = this.nRavG.n2(wx / 800, wz / 800) > .35 && h > 98 ? Math.abs(this.nRav.n2(wx / 210, wz / 210)) : 1;
			pRav[p] = rr;
			pOpen[p] = rr < .036 || h > 98 && this.nEnt.n2(wx / 140, wz / 140) > .42 ? 1 : 0;
		}
		const deepR = fbm2(this.nDeep, (ox + 8) / 300, (oz + 8) / 300, 2) * 1.5;
		const magR = fbm2(this.nMag, (ox + 8) / 260, (oz + 8) / 260, 2) * 1.5;
		const region = deepR > .4 ? 1 : deepR < -.4 ? 2 : magR > .45 ? 3 : 0;
		const lavaY = region === 3 ? 17 : 10;
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const p = (lz + PAD) * W + lx + PAD, wx = ox + lx, wz = oz + lz;
			const h = ph[p], bio = pb[p], base = (lz << 4 | lx) << 8;
			biomes[lz << 4 | lx] = bio;
			const slope = Math.max(Math.abs(h - ph[p - 1]), Math.abs(h - ph[p + 1]), Math.abs(h - ph[p - W]), Math.abs(h - ph[p + W]));
			const r = hash01(wx, 3, wz, seed), patch = this.nPatch.n2(wx / 34, wz / 34);
			let top = GRASS, fill = DIRT, sub = STONE, fd = 3 + (r * 2 | 0), sd = 0;
			if (h < 96) {
				if (bio === BIOME.ocean) top = fill = h < 82 ? B.gravel : patch > .55 && h > 87 ? B.clay : SAND;
				else if (bio === BIOME.swamp) top = fill = B.mud;
				else top = fill = patch > .35 ? B.gravel : patch < -.5 ? B.clay : SAND;
			} else if (bio === BIOME.desert || bio === BIOME.beach) {
				top = fill = SAND;
				sub = B.sandstone;
				sd = bio === BIOME.desert ? 6 : 3;
			} else if (bio === BIOME.tundra) top = B.snowy_grass;
			else if (bio === BIOME.peaks) {
				top = fill = B.snow;
				fd = 2;
			} else if (bio === BIOME.crags) {
				if (slope > 1 || patch > .1) top = fill = STONE;
			} else if (bio === BIOME.swamp && h <= 96) top = B.mud;
			else if (bio === BIOME.taiga && h > 142) top = B.snowy_grass;
			if (slope >= 3 && h > 108 && bio !== BIOME.desert) top = fill = bio === BIOME.peaks && slope < 5 ? B.snow : STONE;
			const deepY = 33 + (hash01(wx, 4, wz, seed) * 5 | 0);
			for (let y = 0; y <= h; y++) {
				let id;
				if (y === 0 || y <= 3 && hash01(wx, y + 10, wz, seed) < (4 - y) / 4) id = BED;
				else if (y < deepY) id = region === 3 && y < 26 && hash01(wx, y, wz, seed + 5) < .6 ? B.scoria : DEEP;
				else if (y === h) id = top;
				else if (y >= h - fd) id = fill;
				else if (y >= h - fd - sd) id = sub;
				else id = STONE;
				blocks[base + y] = id;
			}
			if (h < 96) {
				for (let y = h + 1; y <= 96; y++) blocks[base + y] = WATER;
				if (pTemp[p] < -.52 + (r - .5) * .06) blocks[base + 96] = B.ice;
			}
		}
		placeOres(blocks, cx, cz, seed, OVERWORLD_ORES, [STONE, DEEP]);
		const pLow = this.pLow;
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			let lo = 999;
			for (let dz = -4; dz <= 4; dz += 2) for (let dx = -4; dx <= 4; dx += 2) {
				const v = ph[(lz + dz + PAD) * W + lx + dx + PAD];
				if (v < lo) lo = v;
			}
			pLow[lz << 4 | lx] = lo;
		}
		const maxLy = Math.min(62, (maxH >> 2) + 1);
		for (let lz = 0; lz < 5; lz++) for (let lx = 0; lx < 5; lx++) {
			const wx = ox + lx * 4, wz = oz + lz * 4, o = (lz * 5 + lx) * LY$1;
			for (let ly = 0; ly <= maxLy + 1; ly++) {
				const y = ly * 4;
				f1[o + ly] = this.c1.n3(wx / 95, y / 60, wz / 95) * .65 + this.c2.n3(wx / 40, y / 28, wz / 40) * .35;
				f2[o + ly] = this.t1.n3(wx / 72, y / 48, wz / 72);
				f3[o + ly] = this.t2.n3(wx / 72, y / 48, wz / 72);
			}
		}
		const cavern = region === 1 || region === 2;
		for (let cz4 = 0; cz4 < 4; cz4++) for (let cx4 = 0; cx4 < 4; cx4++) {
			const o00 = (cz4 * 5 + cx4) * LY$1, o10 = o00 + LY$1, o01 = o00 + 325, o11 = o01 + LY$1;
			for (let ly = 0; ly <= maxLy; ly++) for (let dy = 0; dy < 4; dy++) {
				const y = ly * 4 + dy;
				if (y < 4) continue;
				const ty = dy / 4, i0 = ly, i1 = ly + 1;
				const a00 = f1[o00 + i0] + (f1[o00 + i1] - f1[o00 + i0]) * ty, a10 = f1[o10 + i0] + (f1[o10 + i1] - f1[o10 + i0]) * ty;
				const a01 = f1[o01 + i0] + (f1[o01 + i1] - f1[o01 + i0]) * ty, a11 = f1[o11 + i0] + (f1[o11 + i1] - f1[o11 + i0]) * ty;
				const b00 = f2[o00 + i0] + (f2[o00 + i1] - f2[o00 + i0]) * ty, b10 = f2[o10 + i0] + (f2[o10 + i1] - f2[o10 + i0]) * ty;
				const b01 = f2[o01 + i0] + (f2[o01 + i1] - f2[o01 + i0]) * ty, b11 = f2[o11 + i0] + (f2[o11 + i1] - f2[o11 + i0]) * ty;
				const c00 = f3[o00 + i0] + (f3[o00 + i1] - f3[o00 + i0]) * ty, c10 = f3[o10 + i0] + (f3[o10 + i1] - f3[o10 + i0]) * ty;
				const c01 = f3[o01 + i0] + (f3[o01 + i1] - f3[o01 + i0]) * ty, c11 = f3[o11 + i0] + (f3[o11 + i1] - f3[o11 + i0]) * ty;
				let thr = .5 + (y > 70 ? (y - 70) * .004 : 0);
				if (cavern && y < 52) thr -= .13 * smoothstep(52, 40, y);
				const tw = .0065 + .004 * smoothstep(60, 20, y);
				for (let dz = 0; dz < 4; dz++) {
					const tz = dz / 4, z = cz4 * 4 + dz;
					const a0 = a00 + (a01 - a00) * tz, a1 = a10 + (a11 - a10) * tz;
					const b0 = b00 + (b01 - b00) * tz, b1 = b10 + (b11 - b10) * tz;
					const c0 = c00 + (c01 - c00) * tz, c1 = c10 + (c11 - c10) * tz;
					for (let dx = 0; dx < 4; dx++) {
						const tx = dx / 4, x = cx4 * 4 + dx;
						const p = (z + PAD) * W + x + PAD, h = ph[p];
						if (y > h) continue;
						const depth = Math.min(h, pLow[z << 4 | x] + 1) - y;
						if ((h < 97 || ph[p - 1] < 96 || ph[p + 1] < 96 || ph[p - W] < 96 || ph[p + W] < 96) && depth < 9) continue;
						const cheese = a0 + (a1 - a0) * tx, ta = b0 + (b1 - b0) * tx, tb = c0 + (c1 - c0) * tx;
						if (!(depth > 9 && cheese > thr || ta * ta + tb * tb < tw && (depth > 5 || pOpen[p] === 1))) continue;
						const i = (z << 4 | x) << 8 | y;
						if (blocks[i] === BED) continue;
						blocks[i] = y <= lavaY ? LAVA : AIR;
					}
				}
			}
		}
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const p = (lz + PAD) * W + lx + PAD, rr = pRav[p], h = ph[p];
			if (rr >= .034 || h <= 98) continue;
			if (ph[p - 1] < 96 || ph[p + 1] < 96 || ph[p - W] < 96 || ph[p + W] < 96) continue;
			const bottom = 26 + (hash01(ox + lx, 6, oz + lz, seed) * 3 | 0), base = (lz << 4 | lx) << 8;
			for (let y = bottom; y <= h; y++) if (rr < .006 + .028 * ((y - bottom) / (h - bottom))) blocks[base + y] = AIR;
		}
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const base = (lz << 4 | lx) << 8, wx = ox + lx, wz = oz + lz;
			for (let y = 4; y <= lavaY + 1; y++) {
				const i = base + y, id = blocks[i];
				if (id !== DEEP && id !== B.scoria) continue;
				if (blocks[i + 1] !== LAVA && blocks[i - 1] !== LAVA && !(lx > 0 && blocks[i - 256] === LAVA) && !(lx < 15 && blocks[i + 256] === LAVA) && !(lz > 0 && blocks[i - 4096] === LAVA) && !(lz < 15 && blocks[i + 4096] === LAVA)) continue;
				if (hash01(wx, y, wz, seed + 11) < .3) blocks[i] = B.nightglass;
			}
		}
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const p = (lz + PAD) * W + lx + PAD, base = (lz << 4 | lx) << 8, wx = ox + lx, wz = oz + lz;
			const top = Math.min(ph[p] - 8, 110);
			for (let y = 5; y < top; y++) {
				if (blocks[base + y] !== AIR) continue;
				const below = blocks[base + y - 1], above = blocks[base + y + 1];
				const r = hash01(wx, y, wz, seed + 9);
				if (below === STONE || below === DEEP || below === B.scoria) {
					if (region === 1 && y < 54) {
						if (r < .1) {
							const c = this.nPatch.n2(wx / 20, wz / 20) > 0 ? B.crystal_cyan : B.crystal_violet, n = 1 + (r * 40 | 0);
							for (let k = 0; k < n && blocks[base + y + k] === AIR; k++) blocks[base + y + k] = c;
						}
					} else if (region === 2 && y < 54) {
						blocks[base + y - 1] = B.mycel;
						if (r < .1) blocks[base + y] = B.glowshroom;
						else if (r < .16) blocks[base + y] = B.mushroom_brown;
					} else if (r < .004 && y < 70) blocks[base + y] = B.glowshroom;
					else if (r < .012) blocks[base + y] = r < .008 ? B.mushroom_brown : B.mushroom_red;
				} else if (region === 1 && y < 54 && (above === STONE || above === DEEP) && r < .05) blocks[base + y] = r < .025 ? B.crystal_cyan : B.crystal_amber;
			}
		}
		for (let lz = -5; lz < 21; lz++) for (let lx = -5; lx < 21; lx++) {
			const p = (lz + PAD) * W + lx + PAD, bio = pb[p], spec = TREES[bio];
			const wx = ox + lx, wz = oz + lz, h = ph[p];
			if (!spec || h <= 96 || pOpen[p]) continue;
			const r = hash01(wx, 20, wz, seed);
			if (r >= spec[0]) continue;
			if (bio === BIOME.crags && h > 186) continue;
			let lone = true;
			for (let dz = -1; dz <= 1 && lone; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && hash01(wx + dx, 20, wz + dz, seed) < r) {
				lone = false;
				break;
			}
			if (!lone) continue;
			if (Math.max(Math.abs(h - ph[p - 1]), Math.abs(h - ph[p + 1]), Math.abs(h - ph[p - W]), Math.abs(h - ph[p + W])) >= 3) continue;
			stampTree(w, hash01(wx, 21, wz, seed) < spec[3] ? spec[2] : spec[1], wx, h, wz, seed);
		}
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const p = (lz + PAD) * W + lx + PAD, base = (lz << 4 | lx) << 8, wx = ox + lx, wz = oz + lz;
			const h = ph[p], bio = pb[p];
			if (h < 96 || blocks[base + h + 1] !== AIR) continue;
			const g = blocks[base + h], r = hash01(wx, 30, wz, seed), fp = this.nPatch.n2(wx / 26 + 40, wz / 26);
			let put = 0;
			if (g === GRASS) {
				const flower = fp > .45 ? hash01(wx, 31, wz, seed) < .5 ? B.flower_red : B.flower_yellow : fp < -.45 ? hash01(wx, 31, wz, seed) < .5 ? B.flower_blue : B.flower_white : 0;
				switch (bio) {
					case BIOME.plains:
						put = r < .26 ? B.tall_grass : r < .3 && flower ? flower : 0;
						break;
					case BIOME.forest:
						put = r < .1 ? B.tall_grass : r < .15 ? B.fern : r < .156 ? B.berry_bush : r < .164 ? B.mushroom_brown : r < .19 && flower ? flower : 0;
						break;
					case BIOME.palewood:
						put = r < .16 ? B.tall_grass : r < .2 && flower ? flower : r < .206 ? B.berry_bush : 0;
						break;
					case BIOME.bloomvale:
						put = r < .2 ? B.tall_grass : r < .34 ? hash01(wx, 31, wz, seed) < .4 ? B.flower_white : hash01(wx, 32, wz, seed) < .5 ? B.flower_blue : B.flower_red : 0;
						break;
					case BIOME.taiga:
						put = r < .1 ? B.fern : r < .112 ? B.berry_bush : r < .13 ? B.tall_grass : 0;
						break;
					case BIOME.savanna:
						put = r < .3 ? B.tall_grass : r < .305 ? B.dead_bush : 0;
						break;
					case BIOME.jungle:
						put = r < .22 ? B.fern : r < .4 ? B.tall_grass : r < .43 && flower ? flower : 0;
						break;
					case BIOME.swamp:
						put = r < .14 ? B.tall_grass : r < .17 ? B.mushroom_brown : r < .18 ? B.mushroom_red : 0;
						break;
					case BIOME.crags: put = r < .08 ? B.tall_grass : 0;
				}
				if (!put && h <= 97 && r > .6 && (ph[p - 1] < 96 || ph[p + 1] < 96 || ph[p - W] < 96 || ph[p + W] < 96)) put = B.reeds;
			} else if (g === SAND && bio === BIOME.desert) {
				if (r < .007) {
					const n = 1 + (hash01(wx, 33, wz, seed) * 3 | 0);
					for (let k = 1; k <= n; k++) blocks[base + h + k] = B.cactus;
				} else if (r < .018) put = B.dead_bush;
			} else if (g === B.snowy_grass && r < .01) put = B.dead_bush;
			if (put) blocks[base + h + 1] = put;
		}
		stampStructures(w, 0, cx, cz, seed, this.cl, this.gen);
		let hasEmit = false;
		for (let i = 0; i < CVOL; i++) if (T_EMITS[blocks[i]]) {
			hasEmit = true;
			break;
		}
		return {
			blocks,
			biomes,
			hasEmit,
			ents: w.ents
		};
	}
};
// src/world/gen/dims.ts
var LY = 65;
var HollowsGen = class {
	seed;
	gen;
	a;
	b;
	c;
	nB;
	f = /* @__PURE__ */ new Float32Array(1625);
	constructor(seed, gen) {
		this.seed = seed;
		this.gen = gen;
		this.a = new Simplex(seed + 501);
		this.b = new Simplex(seed + 503);
		this.c = new Simplex(seed + 507);
		this.nB = new Simplex(seed + 509);
	}
	generate(cx, cz) {
		const blocks = new Uint8Array(CVOL), biomes = /* @__PURE__ */ new Uint8Array(256), ox = cx * 16, oz = cz * 16, seed = this.seed, f = this.f;
		const w = new ChunkWriter(blocks, ox, oz);
		const STONE = B.gloomstone, TOP = 180, POOL = 30;
		for (let lz = 0; lz < 5; lz++) for (let lx = 0; lx < 5; lx++) {
			const wx = ox + lx * 4, wz = oz + lz * 4, o = (lz * 5 + lx) * LY;
			const open = fbm2(this.c, wx / 240, wz / 240, 2) * .22;
			for (let ly = 0; ly <= 46; ly++) {
				const y = ly * 4;
				const band = smoothstep(8, 40, y) * smoothstep(176, 136, y);
				f[o + ly] = this.a.n3(wx / 84, y / 52, wz / 84) * .62 + this.b.n3(wx / 30, y / 24, wz / 30) * .38 + band * .42 + open - .36;
			}
		}
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const base = (lz << 4 | lx) << 8, wx = ox + lx, wz = oz + lz;
			biomes[lz << 4 | lx] = fbm2(this.nB, wx / 180, wz / 180, 2) > .22 ? BIOME.hollows_crystal : BIOME.hollows;
			for (let y = 0; y <= TOP; y++) blocks[base + y] = y < 3 || y > 177 ? B.bedrock : STONE;
		}
		placeOres(blocks, cx, cz, seed + 1, [
			{
				b: "umbrite_ore",
				n: 9,
				size: 6,
				y0: 8,
				y1: 170
			},
			{
				b: "noctrium_ore",
				n: 5,
				size: 5,
				y0: 6,
				y1: 90
			},
			{
				b: "coal_ore",
				n: 6,
				size: 8,
				y0: 10,
				y1: 170
			},
			{
				b: "mana_ore",
				n: 4,
				size: 4,
				y0: 10,
				y1: 170
			},
			{
				b: "deepstone",
				n: 6,
				size: 24,
				y0: 6,
				y1: 170
			}
		], [STONE]);
		for (let cz4 = 0; cz4 < 4; cz4++) for (let cx4 = 0; cx4 < 4; cx4++) {
			const o00 = (cz4 * 5 + cx4) * LY, o10 = o00 + LY, o01 = o00 + 325, o11 = o01 + LY;
			for (let ly = 0; ly < 45; ly++) for (let dy = 0; dy < 4; dy++) {
				const y = ly * 4 + dy;
				if (y < 4 || y > 176) continue;
				const ty = dy / 4;
				const a00 = f[o00 + ly] + (f[o00 + ly + 1] - f[o00 + ly]) * ty, a10 = f[o10 + ly] + (f[o10 + ly + 1] - f[o10 + ly]) * ty;
				const a01 = f[o01 + ly] + (f[o01 + ly + 1] - f[o01 + ly]) * ty, a11 = f[o11 + ly] + (f[o11 + ly + 1] - f[o11 + ly]) * ty;
				for (let dz = 0; dz < 4; dz++) {
					const tz = dz / 4, a0 = a00 + (a01 - a00) * tz, a1 = a10 + (a11 - a10) * tz;
					for (let dx = 0; dx < 4; dx++) {
						if (a0 + (a1 - a0) * (dx / 4) <= 0) continue;
						blocks[(cz4 * 4 + dz << 4 | cx4 * 4 + dx) << 8 | y] = y <= POOL ? B.water : 0;
					}
				}
			}
		}
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const base = (lz << 4 | lx) << 8, wx = ox + lx, wz = oz + lz, crystal = biomes[lz << 4 | lx] === BIOME.hollows_crystal;
			for (let y = 31; y < 176; y++) {
				if (blocks[base + y] !== 0) continue;
				const below = blocks[base + y - 1], above = blocks[base + y + 1], r = hash01(wx, y, wz, seed + 3);
				if (below === STONE) {
					if (crystal) {
						if (r < .018) {
							const c = r < .009 ? B.crystal_violet : B.crystal_cyan, n = 1 + (r * 280 | 0);
							for (let k = 0; k < n && blocks[base + y + k] === 0; k++) blocks[base + y + k] = c;
						}
					} else if (r > .6 && r < .63) blocks[base + y] = B.lumen_frond;
					if (!crystal) {
						blocks[base + y - 1] = B.mycel;
						if (r < .1) blocks[base + y] = B.lumen_frond;
						else if (r < .14) blocks[base + y] = B.glowshroom;
						else if (r < .16) blocks[base + y] = B.mushroom_brown;
						else if (r < .172 && lx >= 3 && lx <= 12 && lz >= 3 && lz <= 12) {
							let room = 0;
							while (room < 12 && blocks[base + y + room] === 0) room++;
							if (room >= 8) {
								const rnd = mulberry32(hashInt(wx, y, wz, seed)), th = 4 + (rnd() * Math.min(5, room - 6) | 0), cap = rnd() < .5 ? B.gloomcap_teal : B.gloomcap_violet;
								for (let k = 0; k < th; k++) blocks[base + y + k] = B.gloom_stem;
								for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
									const d = dx * dx + dz * dz;
									if (d <= 10) w.soft(wx + dx, y + th, wz + dz, cap);
									if (d <= 4) w.soft(wx + dx, y + th + 1, wz + dz, cap);
									if (d > 5 && d <= 10) w.soft(wx + dx, y + th - 1, wz + dz, cap);
								}
							}
						}
					}
				} else if (above === STONE && r < .012) blocks[base + y] = B.sporelamp;
			}
		}
		stampStructures(w, 1, cx, cz, seed, null, this.gen);
		let hasEmit = false;
		for (let i = 0; i < CVOL; i++) if (T_EMITS[blocks[i]]) {
			hasEmit = true;
			break;
		}
		return {
			blocks,
			biomes,
			hasEmit,
			ents: w.ents
		};
	}
};
var RiftGen = class {
	seed;
	gen;
	sky;
	constructor(seed, gen) {
		this.seed = seed;
		this.gen = gen;
		this.sky = new Sky(seed);
	}
	generate(cx, cz) {
		const blocks = new Uint8Array(CVOL), biomes = /* @__PURE__ */ new Uint8Array(256), ox = cx * 16, oz = cz * 16, seed = this.seed;
		const w = new ChunkWriter(blocks, ox, oz);
		const tops = (/* @__PURE__ */ new Int16Array(256)).fill(-1);
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const wx = ox + lx, wz = oz + lz, base = (lz << 4 | lx) << 8, ci = lz << 4 | lx;
			biomes[ci] = this.sky.shards(wx, wz) ? BIOME.rift_shards : BIOME.rift;
			for (let layer = 0; layer < 2; layer++) {
				const l = this.sky.layer(wx, wz, layer);
				if (!l) continue;
				const [y0, y1] = l;
				for (let y = Math.max(2, y0); y <= y1; y++) blocks[base + y] = y === y1 ? B.skyturf : y >= y1 - 2 ? B.skysoil : B.riftstone;
				if (y1 > tops[ci]) tops[ci] = y1;
			}
			const cl = fbm2(this.sky.d3, wx / 60 + 90, wz / 60, 2);
			if (cl > .42) {
				const cy = 96 + (hash01(wx >> 3, 0, wz >> 3, seed) * 12 | 0);
				for (let k = 0; k < (cl > .52 ? 2 : 1); k++) if (blocks[base + cy + k] === 0) blocks[base + cy + k] = B.cloud;
			}
		}
		placeOres(blocks, cx, cz, seed + 2, [
			{
				b: "aetherium_ore",
				n: 16,
				size: 6,
				y0: 90,
				y1: 180
			},
			{
				b: "prismite_ore",
				n: 9,
				size: 5,
				y0: 90,
				y1: 180
			},
			{
				b: "mana_ore",
				n: 6,
				size: 4,
				y0: 90,
				y1: 180
			}
		], [B.riftstone]);
		for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
			const ci = lz << 4 | lx, top = tops[ci];
			if (top < 0) continue;
			const wx = ox + lx, wz = oz + lz, base = ci << 8, r = hash01(wx, 5, wz, seed), shards = biomes[ci] === BIOME.rift_shards;
			if (blocks[base + top] !== B.skyturf || blocks[base + top + 1] !== 0) continue;
			if (shards) {
				if (r < .03) {
					const n = 2 + (r * 200 | 0);
					for (let k = 1; k <= n; k++) blocks[base + top + k] = B.prism_crystal;
				} else if (r < .1) blocks[base + top + 1] = B.flower_white;
			} else if (r < .022 && lx >= 3 && lx <= 12 && lz >= 3 && lz <= 12) {
				const rnd = mulberry32(hashInt(wx, top, wz, seed)), th = 4 + (rnd() * 4 | 0);
				for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
					const d = (dx * dx + dz * dz) / 8.5 + dy * dy / 4.6;
					if (d <= 1 && !(d > .6 && rnd() < .3)) w.soft(wx + dx, top + th + 1 + dy, wz + dz, B.star_leaves);
				}
				for (let k = 1; k <= th; k++) blocks[base + top + k] = B.star_log;
			} else if (r < .24) blocks[base + top + 1] = r < .2 ? B.tall_grass : r < .22 ? B.flower_blue : B.flower_white;
		}
		stampStructures(w, 2, cx, cz, seed, null, this.gen);
		let hasEmit = false;
		for (let i = 0; i < CVOL; i++) if (T_EMITS[blocks[i]]) {
			hasEmit = true;
			break;
		}
		return {
			blocks,
			biomes,
			hasEmit,
			ents: w.ents
		};
	}
};
function makeDimGen(seed, dim, gen) {
	return dim === 1 ? new HollowsGen(seed, gen) : dim === 2 ? new RiftGen(seed, gen) : new OverworldGen(seed, gen);
}
// src/sim/genjob.ts
var gens = /* @__PURE__ */ new Map();
function gen$1(seed, dim, version) {
	const k = seed + ":" + dim + ":" + version;
	let g = gens.get(k);
	if (!g) {
		g = makeDimGen(seed, dim, version);
		gens.set(k, g);
	}
	return g;
}
/** FNV-1a, 32 bit, unsigned. */
function hashBlocks(a) {
	let h = 2166136261;
	for (let i = 0; i < a.length; i++) {
		h ^= a[i];
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}
/** Generate one chunk for a world of generator version `version` (its record's `gen`). `hash` is of the generated
*  blocks, so two sides can tell whether they generated the same terrain. */
function genChunk(seed, dim, cx, cz, version) {
	const out = gen$1(seed, dim, version).generate(cx, cz);
	return {
		blocks: out.blocks,
		biomes: out.biomes,
		hasEmit: out.hasEmit,
		ents: out.ents,
		hash: hashBlocks(out.blocks)
	};
}
// server/genworker.ts
var port = parentPort;
if (!port) throw new Error("genworker runs only as a worker thread");
var { seed, gen, faults } = workerData;
/** Takes one from cell `i` of the shared fault counters when it is above 0. */
function fault(i) {
	if (!faults) return false;
	for (let n = Atomics.load(faults, i); n > 0; n = Atomics.load(faults, i)) if (Atomics.compareExchange(faults, i, n, n - 1) === n) return true;
	return false;
}
port.on("message", (m) => {
	if (fault(1)) throw new Error("fault injected: worker dies");
	try {
		if (fault(0)) throw new Error("fault injected: job fails");
		const t0 = performance.now(), g = genChunk(seed, m.dim, m.cx, m.cz, gen), ms = performance.now() - t0, b = g.blocks, l = [];
		if (g.hasEmit) {
			for (let i = 0; i < CVOL; i++) if (T_EMITS[b[i]]) l.push(i);
		}
		const emit = Uint16Array.from(l);
		const r = {
			t: "gen",
			id: m.id,
			blocks: b,
			biomes: g.biomes,
			ents: g.ents,
			hash: g.hash,
			emit,
			ms
		};
		port.postMessage(r, [
			b.buffer,
			g.biomes.buffer,
			emit.buffer
		]);
	} catch (e) {
		const r = {
			t: "err",
			id: m.id,
			msg: e instanceof Error ? e.message : String(e)
		};
		port.postMessage(r);
	}
});
port.postMessage({ t: "ready" });
export {};
