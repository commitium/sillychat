export const PALETTE = [
  '#ff5a4e',
  '#ffd24a',
  '#7dffb3',
  '#7ee0ff',
  '#e0a6ff',
  '#ff9a3c',
  '#ff7ab6',
  '#d6ff4a',
]

export const NICKS = [
  'Bone Jovi',
  'Skelly Claus',
  'Ribcage Rudolph',
  'Femur Fumble',
  'Marrow Marley',
  'Tibia Tim',
  'Jingle Bones',
  'Cryptid Claus',
  'Holly Humerus',
  'Noel Necrosis',
  'Candy Carpal',
  'Yule Skull',
  'Reindeer Ribs',
  'Elf Bonesley',
  'Krampus Knuckle',
  'Sleigh Spine',
  'Frosty Femur',
  'Carol Clavicle',
  'Nutcracker Neck',
  'Garland Gristle',
  'Snowbone Sally',
  'Tinsel Tarsal',
  'Wreath Wrist',
  'Bauble Bones',
  'Pudding Pelvis',
  'Eggnog Elbow',
  'Scarf Scapula',
  'Coal Clavicle',
  'Dasher Dusty',
  'Blitzen Buddy',
  'Spare Rib Claus',
  'Figgy Phalange',
  'Noggin Noel',
  'Skullcracker',
  'Rattles McBones',
  'Bone Appetit',
  'Humbug Humerus',
  'Silent Night Skull',
  'Peppermint Patella',
  'Gingerdead',
  'Fruitcake Fibula',
  'Starlight Sternum',
  'Cocoa Coccyx',
  'Icicle Ilium',
  'Mistletoe Maxilla',
  'Stocking Steve',
  'Jingle Jacque',
  'Candy Cane Casey',
  'Skull Kris',
  'Pinecone Pelvis',
]

export function colorFor(id) {
  const text = String(id || '')
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = (hash * 33 + text.charCodeAt(i)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

export function pickNick(rng = Math.random) {
  const index = Math.floor(rng() * NICKS.length) % NICKS.length
  return NICKS[index]
}
