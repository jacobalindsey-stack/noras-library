// Christmas Dash: the inside of every house on Santa's list. Rooms sit side
// by side; each room type lays out its own furniture, and these entries say
// what's special: where the tree is, who's asleep where, which pets are up,
// and which traps the kids have set to catch Santa.
//
// room types: living (fireplace and tree), kitchen, hall, playroom, dining
// kid:   'door' (asleep behind a bedroom door in that room) or 'sofa' (fell asleep waiting for Santa)
// pets:  dog: 'golden' | 'small' | 'husky' | 'spotty'    cat: 'orange' | 'gray' | 'black' | 'tabby' | 'hat'
// traps: bells (string across a doorway), flour (patch on the floor), box (box on a stick over a cookie),
//        camera (motion camera), marbles (rolling marbles), pots (a tower of pots)
// treats: which room has the milk and cookies; carrots: which room has the reindeer carrots
export const HOUSES = {
  // ---------------------------------------------------------------- Town 1
  c1: { time: 150, seed: 1, rooms: [{ t: 'living', w: 9.5, tree: 'R', kid: 'door', treats: true, carrots: 'hearth', clock: true }] },
  c2: { time: 180, seed: 2, rooms: [{ t: 'living', w: 9, tree: 'L', kid: 'door', carrots: 'hearth' }, { t: 'kitchen', w: 7.5, treats: true, cat: 'hat', traps: ['bells'] }] },
  c3: { time: 190, seed: 3, rooms: [{ t: 'hall', w: 6.5, kid: 'door', carrots: 'bench' }, { t: 'living', w: 9.5, tree: 'R', treats: true, dog: 'golden', traps: ['flour'] }] },
  c4: { time: 230, seed: 4, rooms: [{ t: 'kitchen', w: 7.5, carrots: 'counter', cat: 'orange' }, { t: 'living', w: 9.5, tree: 'L', kid: 'sofa', treats: true, traps: ['camera'] }, { t: 'playroom', w: 7, dog: 'small', traps: ['marbles'] }] },
  c5: { time: 240, seed: 5, rooms: [{ t: 'hall', w: 6.5, kid: 'door', traps: ['pots'] }, { t: 'living', w: 9.5, tree: 'R', carrots: 'hearth', cat: 'tabby', traps: ['bells'] }, { t: 'dining', w: 8, treats: true, traps: ['box'] }] },
  // ---------------------------------------------------------------- Town 2
  m1: { time: 180, seed: 11, rooms: [{ t: 'living', w: 9.5, tree: 'L', kid: 'door', carrots: 'hearth', dog: 'husky', traps: ['camera'] }, { t: 'kitchen', w: 7.5, treats: true }] },
  m2: { time: 190, seed: 12, rooms: [{ t: 'kitchen', w: 7.5, treats: true, cat: 'black', traps: ['flour'] }, { t: 'living', w: 9.5, tree: 'R', kid: 'door', carrots: 'hearth', cat: 'gray', traps: ['bells'] }] },
  m3: { time: 230, seed: 13, rooms: [{ t: 'playroom', w: 7, traps: ['marbles'], carrots: 'chest' }, { t: 'living', w: 9.5, tree: 'L', kid: 'sofa', dog: 'golden', traps: ['bells'] }, { t: 'kitchen', w: 7.5, treats: true, traps: ['box'] }] },
  m4: { time: 240, seed: 14, rooms: [{ t: 'dining', w: 8, treats: true, cat: 'orange', traps: ['pots'] }, { t: 'living', w: 9.5, tree: 'R', carrots: 'hearth', traps: ['camera'] }, { t: 'hall', w: 6.5, kid: 'door', dog: 'small', traps: ['flour'] }] },
  m5: { time: 250, seed: 15, rooms: [{ t: 'hall', w: 6.5, kid: 'door', dog: 'spotty', traps: ['bells'] }, { t: 'living', w: 9.5, tree: 'L', carrots: 'hearth', cat: 'hat', traps: ['camera', 'flour'] }, { t: 'kitchen', w: 7.5, treats: true, dog: 'small', traps: ['marbles'] }] },
  // ---------------------------------------------------------------- Town 3
  k1: { time: 190, seed: 21, rooms: [{ t: 'living', w: 9.5, tree: 'R', kid: 'door', carrots: 'hearth', cat: 'tabby', traps: ['flour'] }, { t: 'dining', w: 8, treats: true, traps: ['bells'] }] },
  k2: { time: 200, seed: 22, rooms: [{ t: 'kitchen', w: 7.5, treats: true, carrots: 'counter', traps: ['box'] }, { t: 'living', w: 9.5, tree: 'L', kid: 'door', dog: 'golden', traps: ['camera'] }] },
  k3: { time: 240, seed: 23, rooms: [{ t: 'hall', w: 6.5, kid: 'door', cat: 'gray', traps: ['bells'] }, { t: 'living', w: 9.5, tree: 'R', carrots: 'hearth', dog: 'husky', traps: ['pots'] }, { t: 'playroom', w: 7, treats: true, traps: ['marbles'] }] },
  k4: { time: 250, seed: 24, rooms: [{ t: 'kitchen', w: 7.5, treats: true, cat: 'black', traps: ['flour'] }, { t: 'living', w: 9.5, tree: 'L', kid: 'sofa', carrots: 'hearth', cat: 'orange', traps: ['camera'] }, { t: 'dining', w: 8, dog: 'spotty', traps: ['bells', 'box'] }] },
  k5: { time: 260, seed: 25, rooms: [{ t: 'dining', w: 8, treats: true, traps: ['box', 'pots'] }, { t: 'living', w: 9.5, tree: 'R', carrots: 'hearth', dog: 'golden', cat: 'hat', traps: ['camera', 'bells'] }, { t: 'hall', w: 6.5, kid: 'door', traps: ['flour', 'marbles'] }] },
  // ---------------------------------------------------------------- the Georgia Buns' burrow
  buns: { time: 210, seed: 31, buns: true, rooms: [{ t: 'living', w: 10, tree: 'L', kid: 'bun', carrots: 'hearth', stone: true }, { t: 'kitchen', w: 8, treats: true, island: true }] },
};
