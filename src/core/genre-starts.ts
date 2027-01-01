import type { Mechanic } from './genremix.ts';
import type { Idea } from './types.ts';
import { fill } from './words.ts';

// Each opening gives the Action one objective in the Genre's loop, with room for the rolled rules.
const STARTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  idler: {
    stack: 'Build a short stack. Make it earn income between runs in proportion to its height, then spend that income on a slower, easier-to-time dropper.',
    merge: 'Merge two matching pieces to unlock one passive producer. Show its income between runs and let the player spend it on a dropper upgrade.',
    sort: 'Sort a short belt of objects to restock one producer. Let it earn income between runs and use that income to unlock a second bin slot.',
  },
  shop: {
    reel: 'Place one counter beside the fishing spot. A customer orders one of the {critters}. Reel it in, put it on the counter and collect the payment.',
    trade: 'Put one good on the counter. Buy that stock from one supplier, set its price and sell one unit to a customer.',
    cook: 'Take one order at a counter, combine two ingredients and sell the finished item to the customer who ordered it.',
  },
  bullet: {
    dash: 'Two short barriers leave a gap between them. Dash through it as the {foes} bunch up and let the weapon fire automatically down the lane. Stopping three foes improves fire rate once.',
    shoot: 'Circle the outer edge of the arena to draw the {foes} between two posts. The weapon fires automatically at the nearest foe. Stopping the lead foe earns a fire rate upgrade.',
  },
  deck: {
    draw: 'Give the player two cards, a straight ramp and a curved ramp. Play a card to draw that kind of ramp, then guide one rolling object to the goal. Let the player pick one new ramp card on success.',
  },
  action: {
    dash: 'Put the exit just beyond a patrol lane. Dash past the {foes} to reach it and earn a shorter dash recovery for the next encounter.',
    shoot: 'Put a low divider between the player and one of the {foes}. Find a clear angle and land one shot to open the exit. Increase the shot’s range for the next encounter.',
    dig: 'Dig onto a buried shelf above a roaming foe. Follow that shelf to the exit at the far end and earn a faster dig for the next encounter.',
    parry: 'Parry a lunge so the attacker slides back onto the plate that opens the exit. Success widens the parry window for the next encounter.',
    swap: 'Swap a foe onto a pulsing trap to clear one room. After the encounter, increase the orb’s range for the next room.',
    grow: 'Eat two smaller pieces on opposite sides of a divider while one foe circles it. Grow heavy enough to press the exit plate and start the next encounter a little bigger.',
    sneak: 'Slip behind a patrol as it turns a corner and step onto the cache it guards. Taking the pass in the cache makes your steps quieter in the next encounter.',
    slice: 'Slice a flying parcel as it crosses above a floor switch. Its contents drop onto the switch to open the exit, earning a wider slash for the next encounter.',
  },
  survival: {
    dig: 'Dig into a clay seam and carry one lump to a mold on the shelf below. The molded step drops into a gap and gives you a path to the shelter.',
    grow: 'Eat the food from a shell beside the camp. The empty shell settles into a trough that collects smaller edible pieces away from the {foes}.',
    sneak: 'Slip past a patrol and recover one scrap of canvas from the crate it guards. At the shelter the canvas becomes a curtain that breaks the patrol’s line of sight.',
    reel: 'One of the {critters} is tangled in a length of cord. Reel the catch to the bank, where the recovered cord extends your line far enough to reach a floating supply crate.',
    deliver: 'Carry a filter from the supply pile to a barrel of cloudy water. On delivery the filter seats in the barrel and fills the waiting cup with drinkable water.',
  },
  colony: {
    herd: 'Use the pen as the colony’s food source. Herd a small flock of {critters} into it, then have one settler collect food for another.',
    connect: 'Draw one route between the settlers and a resource. Watch one settler bring a load back to meet a shared need.',
    enclose: 'Claim a loop of safe ground so two settlers can gather materials inside it. Show whether their one shared need is met.',
  },
  city: {
    connect: 'Connect a home stop to a work stop. Run one rider along the route and show when the home gets service.',
    enclose: 'Claim a small block of tiles by completing a loop. Place one home and one service building inside it. Give the home service when its street connects to the other building.',
    deliver: 'A warehouse and a home share a short street. Carry one of the {objects} from the street corner into the warehouse. Once stocked, the warehouse dispatches it to the home along the street.',
  },
  factory: {
    connect: 'Draw a route from a source to one machine and on to a drop-off. Once connected, let carriers move parts through both legs automatically.',
    dig: 'Dig out a raw material and open a path to a processor. Let the processor automatically turn any material delivered through that path into one product.',
    draw: 'Draw a ramp that carries raw materials from a hopper to a processor. Once it is set up, run one piece through to the output automatically.',
    merge: 'Merge two raw pieces into one product. Route the product through a simple feeder that supplies the next matching piece automatically.',
    push: 'Push one input crate onto the marked intake tile. Let a machine process it automatically and deliver the result to the output.',
    sort: 'Send an incoming object to the right machine. Watch it process the object and send the product to the finished bin.',
  },
  farming: {
    herd: 'Herd a small flock into one pen. Claim one product when the flock settles, then use it to expand the pen.',
    deliver: 'Carry water to one crop plot. Pick up its harvest when ready and deliver it to the farm shed.',
  },
  cooking: {
    cook: 'Show one order, combine two ingredients at a station and serve that dish to the waiting customer.',
  },
  life: {
    trade: 'A neighbor needs one item for their daily routine. Buy it from a supplier, then sell it to the neighbor. Show the neighbor becoming more willing to trade with you after getting what they need.',
    deliver: 'Deliver one item to a neighbor who needs it that day. Show their routine change when the item arrives.',
    cook: 'A neighbor waits at their table with an empty bowl. Combine the two ingredients pictured on their place setting and serve them. The neighbor sits down for the meal and makes room beside them.',
    reel: 'A neighbor has given up fishing for the day. Reel in one of the {critters} from their favorite spot and watch the neighbor unpack their rod and join you.',
  },
  boomer: {
    shoot: 'Build one short first-person corridor with a side alcove. Fire from the alcove as one of the {foes} passes, then collect the key it was guarding and run through the exit.',
  },
  souls: {
    parry: 'Give a lone opponent a shoulder feint and a real windup where it plants both feet. Parry the strike after the true tell to send the blow back while its guard is open.',
  },
  metroidvania: {
    jump: 'Show a high ledge above the start. Pick up spring soles in a nearby alcove to extend the held jump, then return to the original ledge and jump up to it.',
    grapple: 'Put one ledge beyond the starter rope’s reach. Find a longer rope in a nearby alcove, then use it to swing to the original ledge.',
    sneak: 'Put a watched gate near the start. Creep under a low screen in the adjoining alcove to find the guard’s blind side. Follow that route back to slip through the original gate.',
    possess: 'Show a grille blocking the exit. Take over a small foe in the side chamber, then return to the grille. Its body fits through a gap at the base.',
  },
  collector: {
    catch: 'Catch a falling object to rescue the creature inside it. Give the rescued creature one trait that helps with the next catch.',
    herd: 'Herd one creature into a holding pen to catch it. Let that creature help guide the next one in.',
    possess: 'Possess one creature to learn its ability. Use that ability to reach a second creature, then let the player add it to their collection.',
  },
  tactics: {
    push: 'Take turns on a small grid. Let the player shove one crate onto a marked tile to block an opposing unit’s route, then let the unit respond.',
  },
  novel: {
    sneak: 'Have one character ask for an object from a patrolled room. Let the player accept or refuse, then give the conversation a different ending if they return unseen.',
    trade: 'A customer asks for a particular item. Let the player decide which merchant to risk approaching, then branch the conversation based on what they bring back.',
  },
  td: {
    defend: 'Give the path a hairpin with one build pad inside the bend and one outside. Place one defense where it can reach both legs and keep the gate intact as the first group of {foes} approaches.',
  },
  precision: {
    dash: 'Build a short crossing with two narrow platforms. Dash across the gap between them while a foe crosses the route. Put the retry point on the first platform.',
    sling: 'Sling through a narrow slot and stick to the tiny anchor just beyond it. Put the retry point on the starting anchor.',
    jump: 'Cross a short gap under a low beam. A brief jump lands on the narrow ledge beneath it, with a retry point on the near side.',
    grapple: 'Swing under the hook and release as the rope passes vertical to skim onto a narrow ledge. Retry from the launch ledge.',
    orbit: 'Put the next anchor’s small ring beyond a gap between two platforms. Only a narrow launch angle clears both corners. Retry from the starting orbit.',
    balance: 'Carry the {objects} across a short seesaw bridge. Correct the lean as the bridge tips and reach the shelf at the far end with the pile intact. Retry beside the hinge.',
    glide: 'Glide under a low lip, then flap once as you clear it to reach a narrow landing. Put the retry point on the near ledge.',
  },
  platformer: {
    dash: 'Put a foe between two low platforms. Let the player dash across the gap to land safely on the second platform.',
    sling: 'Put a high anchor at the edge of a wide ledge. Sling to the anchor from the pit below and settle at the edge of the landing.',
    jump: 'Put a broad ledge just beyond the end of a low deck. A held jump from the deck reaches it with room to land.',
    grapple: 'Hang one hook over a pit between two broad platforms. Swing past its center and release to carry your momentum onto the far platform.',
    orbit: 'Set an anchor at either end of a break in the platforms. Launch uphill from the lower orbit and reach the broad catch ring above the far ledge.',
    balance: 'Take the pile of {objects} up a long ramp to a level shelf. Correct its lean at the crest and walk onto the shelf with the pile intact.',
    glide: 'Flap to enter a broad updraft beside a short ledge. Ride it over the lip and glide down onto the far platform.',
  },
  puzzle: {
    stack: 'Drop the swinging pieces onto a small seesaw. The gate opens when the stack touches the latch above its hinge with both ends of the seesaw still off the floor.',
    sling: 'A light gate rests across the direct route. Sling into its broad end to swing it aside, with enough momentum left to reach the anchor behind it.',
    draw: 'Two chutes drop the {objects} from different heights above one tray. Draw a single continuous ramp that catches both objects and rolls them into the tray.',
    merge: 'Start with a small piece on a shelf and a larger one beneath it. Drop a match onto the shelf so the resulting piece tips off it and merges again in the catch tray.',
    orbit: 'A small ring sits between the starting orbit and the exit ring. A direct launch gets caught by the small ring. Pick a tangent that passes beside it and reaches the exit in one flight.',
    swap: 'Put a counterweight beyond a grate that the orb can pass through. Stand on the empty scale and swap places with the weight to lift the gate.',
    push: 'Two marked tiles sit beyond a shared turn. Send the first of the {objects} to the far tile while leaving room to get behind the second.',
    enclose: 'Put two posts in neutral territory beside one fixed obstacle. Make a loop back to your own ground that claims both posts and leaves the obstacle outside.',
    sort: 'Give the belt a short visible queue of light and heavy pieces. Send the pieces into two bowls so their weights balance when the last piece lands.',
    lob: 'Bank the ball off a slanted wall so it drops into a cup tucked beneath a shelf.',
    balance: 'Lean the stack just far enough to pass beneath a low arch. Straighten it on the far side so the top fits into the receiving cradle.',
    connect: 'Put two riders and their destinations on alternating corners. Send both riders through a shared transfer stop so each arrives at the right corner.',
    juggle: 'Place a hanging bell over each of two falling pieces. Stagger the bounces to ring both bells together before either piece reaches the floor.',
    possess: 'Two bodies stand at the edge of a break in the floor. Take over the crawler with hooked feet so it can walk beneath the rail across the gap and drop onto the exit.',
  },
  racing: {
    steer: 'Put the finish just beyond a long bend around the {objects}. Turn in early so the vehicle takes the inside line without brushing the wall.',
    deliver: 'Put the delivery spot beyond a hairpin and leave one of the {objects} just off the inside line. Scoop it up as you round the bend and cross the finish carrying it.',
    glide: 'Meet a low updraft before the ridge and ride it to the crest. Flap once over the lip and carry the rest of your speed through the finish arch.',
  },
  pointclick: {
    trade: 'Let a customer hint at what item they need. Check the supplier’s stock, pick the item and sell it to the customer to get a new clue.',
    swap: 'A wide object blocks a doorway. Select where to stand and swap places with the object. From its former spot, see the mark the object was hiding.',
    possess: 'A sealed box sits beside a foe that can see through its lid. Possess that foe to reveal the object inside and the mark it leaves on the lid.',
  },
  rhythm: {
    catch: 'Send three falling pieces into alternating lanes so each reaches the catcher on its note. Shift the catcher between lanes to complete the phrase.',
    sort: 'Queue three pieces whose symbols match the two bins. Sort one piece per beat in a left, left, right phrase.',
    juggle: 'Give the two pieces different fall heights. Bounce the lower piece on the first beat and its partner on the next, then let their returns repeat the pattern.',
    slice: 'Send a pair arcing past a fixed marker. One crosses on the first beat and the other on the next. Let the final pair cross together so one stroke completes the phrase.',
  },
  twinstick: {
    shoot: 'One of the {foes} blocks the exit while another closes from behind. Keep moving past the pursuer while aiming independently at the one at the exit. A clear shot opens the way.',
  },
  walking: {
    deliver: 'Carry an object to its marked destination. Let picking it up and delivering it reveal two short details about who lives here.',
    sneak: 'Walk past one patrol to reach an object that explains why it is guarded. Let the place and that clue tell the story.',
  },
};

export function genreStart(idea: Idea, mechanic: Mechanic): { text: string; includesAction: boolean } {
  if (mechanic.id === 'bullet' && (idea.spice?.id === 'no_killing' || idea.twist.id === 'pacifist') &&
      (idea.verb.id === 'shoot' || idea.verb.id === 'dash')) {
    const text = idea.verb.id === 'dash'
      ? 'Let the automatic decoys draw two patrols down the same alley. Dash through the gap as they meet. Escaping twice upgrades the decoy range.'
      : 'Move between two posts as the weapon automatically fires decoys. Draw the {foes} away from the gate to earn a faster firing rate.';
    return { text: fill(text, idea.verb, idea.world), includesAction: true };
  }
  const starts = Object.hasOwn(STARTS, mechanic.id) ? STARTS[mechanic.id] : undefined;
  const start = starts && Object.hasOwn(starts, idea.verb.id) ? starts[idea.verb.id] : undefined;
  return start === undefined
    ? { text: mechanic.slice, includesAction: false }
    : { text: fill(start, idea.verb, idea.world), includesAction: true };
}
