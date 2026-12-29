// The words for the Poinsett trip. Map lines and miles come from poinsett.map.js.
RIDES.trips.push({
  key: 'poinsett',
  name: 'Poinsett State Park',
  town: 'Wedgefield',
  title: 'Poinsett: the Knot Splice quest',
  lede: 'One loop, seven knots. Leave Charleston at 9, ride before lunch, picnic by the lake and be home before supper.',
  drive: 'About 1 h 35 min, 90 miles',
  relief: 'img/poinsett-relief.jpg',
  gpx: { main: 'poinsett-knot-splice-quest', short: 'poinsett-short-way-home', laurel: 'poinsett-splice-laurel', scout: 'poinsett-scout', lake: 'poinsett-lake-lap-walk' },
  labels: [
    { t: 'Old Levi Mill Lake', x: 545, y: 1466, c: 'wet' },
    { t: 'Car park and office', x: 480, y: 1262 },
    { t: 'Campground', x: 1075, y: 925 },
    { t: 'Park road', x: 985, y: 1300 }
  ],

  story: 'A mill once stood beside this lake. The story goes that its great rope came apart in the hills, and the wheel stopped. Every rider carries one piece of rope. Follow the numbered posts, solve each clue, tie each knot, then join all the pieces into one ring. Bring the ring home and you are Keepers of the Mill Rope.',
  stops: [
    { post: 1, knot: 'Overhand knot', clue: 'Start where a wall holds back the water.', tie: 'Make a loop, tuck the end through, pull. Most other knots begin here.', side: 'The old bathhouse by the dam is built of coquina, a stone full of seashells. Find a shell in the wall and leave it there.', ride: 'Next: the first climb, about 95 feet up from the dam.' },
    { post: 4, knot: 'Square knot', clue: 'My number is the sides of a square.', tie: 'Right over left, then left over right. Lopsided? Undo it and swap the second half.', side: 'Mountain laurel and Spanish moss rarely share a hillside. Spot both. Laurel has leathery leaves that stay green all winter.', ride: 'Next: level riding on Hi Knot, with a ravine beside the trail. Keep younger riders in the middle of the line.' },
    { post: 8, knot: 'Figure eight', clue: 'Draw my number and you have drawn the knot.', tie: 'Make a loop, take the end once round the back, then down through the front.', side: 'You just met the Palmetto Trail, which crosses South Carolina from the mountains to the coast near Awendaw. Point which way home is.', ride: 'Watch out: a steep dip and short climb come just before this post. Next: more Hi Knot, with a quick drop at the end.' },
    { post: 10, knot: 'Bowline', clue: 'Count the fingers on both hands. The trail beside me is named for the knot.', tie: 'The rabbit comes out of the hole, round the tree and back down the hole.', side: 'Halfway feast. Main snack stop, ten minutes or more.', ride: 'Decide here. Tired riders take the Bowline Trail and are back in about a mile. Walk the short steep drop at the start, then it is mostly flat.' },
    { post: 11, knot: 'Two half hitches', clue: 'Two straight posts side by side. Two hitches side by side.', tie: 'Go round a branch, then loop over and through. Do the same again.', side: 'One silent minute. Count every sound that is not a person.', ride: 'Next: the longest downhill of the day, steepest near the creek. Brakes covered, big gaps.' },
    { post: 14, knot: 'Slip knot', clue: 'When you reach me, everybody stops.', tie: 'Make a loop, then pull a second loop through it. Tug the end and it vanishes.', side: 'Whoever makes theirs vanish first leads the next stretch.', ride: 'Road crossing. Everyone off, cross together, tie the knot on the far side.', warn: true },
    { post: 22, knot: 'Sheet bend', clue: 'A pair of twos. Ropes can pair up too.', tie: 'Fold one rope into a loop. Bring the other up through it, round the back and under itself.', side: 'Join everyone’s ropes, end to end, into one big ring.', ride: 'Next: a short steep climb, then one more road to cross before the finish.' }
  ],
  finish: 'Back at the car park, everyone holds the ring for the photo. The rope is whole, and the riders choose the afternoon loop.',

  // minutes after leaving home
  day: [
    { at: 0, t: 'Leave Charleston', d: 'I-26 west, I-95 north to exit 119 (Manning), then Highway 261 toward Pinewood and Wedgefield.' },
    { at: 65, t: 'Last stop: exit 119', d: 'Gas, restrooms and any missing snacks. Campers report no stores or gas between I-95 and the park.' },
    { at: 110, t: 'Arrive and unload', d: 'Follow Poinsett Park Road to its end. Restrooms are by the car park.', office: true },
    { at: 140, t: 'Start the quest', d: 'Counterclockwise: over the dam first, home along Splice.' },
    { at: 205, t: 'Halfway feast at post 10', d: 'Main snack stop, and the place to choose the short way home.' },
    { at: 275, t: 'Finish, then picnic by the lake', d: 'The park has picnic shelters. Lunch stays in the cooler until now.' },
    { at: 325, t: 'Optional loop, or the lake', d: 'Pick one below, or skip it and stay by the water.' },
    { at: 390, t: 'Pack up and head out', d: 'Allow plenty of daylight. The park closes at dark.' },
    { at: 420, t: 'Ice cream in Manning', d: 'Porter Jacks Grill, 505 S Mill St, near I-95. Listed open Tuesday to Saturday. On a Sunday or Monday try Dairy Queen, 500 Buff Blvd, Summerton.' },
    { at: 520, t: 'Home', d: '' }
  ],

  after: [
    { k: 'laurel', t: 'Splice and Laurel', d: 'The gentlest ride. Out on Splice, back beside the creek and the lake. Crosses the park road twice.' },
    { k: 'scout', t: 'Scout loop', d: 'A real climb to the campground ridge, then a steep run back down. For legs that still want more.' },
    { k: 'lake', t: 'Lake lap, on foot', d: 'Leave the bikes. Part of the Coquina Trail is mapped as no bikes, so this one is a walk.' }
  ],
  lake: 'Not riding? The park lists pedal boats, paddleboards and jon boats at $10 an hour, though it may have only one pedal boat. Swimming runs Memorial Day to Labor Day weekend. Fishing needs a state license.',
  pack: ['Six feet of soft rope for each rider', 'Trail snacks for post 4 and post 10', 'Picnic lunch in a cooler', 'Two water bottles each', 'Pump, spare tubes and multi-tool', 'First aid kit', 'Dry shoes and a warm layer', 'Quest card and GPX saved before you leave'],
  know: [
    { t: 'Call the park first: 803-494-8177', d: 'Ask about trail closures, race days and boats. The Knot mountain bike race has been held here in early March.' },
    { t: 'Office hours are short', d: 'Listed as 11 to noon and 4 to 5. The park itself is open 9 to dark. The office has printed trail maps.' },
    { t: 'Admission', d: '$3 adults, $1 ages 6 to 15, free for 5 and under, $1.50 South Carolina seniors.' },
    { t: 'How hard is it?', d: 'AllTrails calls it moderate. Expect short climbs, a few steep dips and other people on the trail. New riders should walk anything they do not like.' },
    { t: 'Trust the signs over the map', d: 'Trail lines and post numbers come from OpenStreetMap, not from the park, and this track has not been checked on the ground.' },
    { t: 'Ropes in pockets', d: 'Never tied to a bike or a rider while moving.' }
  ],
  sources: [
    ['Park page', 'https://southcarolinaparks.com/poinsett'], ['Things to do', 'https://southcarolinaparks.com/poinsett/things-to-do'],
    ['AllTrails: Knot Splice Loop', 'https://www.alltrails.com/trail/us/south-carolina/the-knot-splice-loop'],
    ['MTB Project: race course', 'https://www.mtbproject.com/trail/5975645/poinsett-state-park-race-course'],
    ['Trailforks: Poinsett', 'https://www.trailforks.com/region/poinsett-state-park/'], ['The Dyrt: campground', 'https://thedyrt.com/camping/south-carolina/south-carolina-poinsett-state-park'],
    ['Porter Jacks Grill', 'https://www.tripadvisor.com/Restaurant_Review-g54333-d12829788-Reviews-Porter_Jacks_Grill-Manning_South_Carolina.html']
  ]
});
