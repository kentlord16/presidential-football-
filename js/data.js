// ============================================================
//  OVAL OFFICE FOOTBALL — game data
//  Presidents, power plays, playbooks, team options, fields, campaign.
// ============================================================
'use strict';

// Stats are 1–10.  spd=Speed  arm=Passing  hnd=Catching  agl=Elusiveness  str=Strength/Blocking  tkl=Tackling
// look: drawing hints for the sprite artist (art.js)
const PRESIDENTS = [
  { id:'washington', name:'George Washington', short:'Washington', num:1, nick:'The Founding Father',
    s:{spd:6,arm:7,hnd:6,agl:5,str:9,tkl:8},
    look:{skin:'#f2d0b5',hair:'wig',hairC:'#f4f1ea',hat:'tricorn',body:1.1},
    power:'delaware', bio:'Six-foot-two in an age of short guys. Built like a linebacker, leads like a quarterback.',
    quotes:['I cannot tell a lie — that was a TOUCHDOWN!','Crossing the end zone like the Delaware!','First in war, first in peace, first in the end zone!'] },
  { id:'jefferson', name:'Thomas Jefferson', short:'Jefferson', num:3, nick:'The Penman',
    s:{spd:6,arm:8,hnd:6,agl:6,str:5,tkl:4},
    look:{skin:'#f2d0b5',hair:'wig',hairC:'#e0a46a',body:1.0},
    power:'louisiana', bio:'Wrote the playbook on independence. Throws a beautiful spiral with a quill hand.',
    quotes:['We hold these truths to be self-evident!','Life, liberty, and the pursuit of touchdowns!','A little rebellion now and then is a good thing!'] },
  { id:'madison', name:'James Madison', short:'Madison', num:4, nick:'Little Jemmy',
    s:{spd:9,arm:4,hnd:7,agl:10,str:2,tkl:3},
    look:{skin:'#f2d0b5',hair:'wig',hairC:'#d9d6cf',body:0.82},
    power:'jemmy', bio:'Five-foot-four and about 100 pounds. Impossible to find in traffic. Ask any linebacker.',
    quotes:['Big plays come in small packages!','Checks and balances — I checked him and kept my balance!','Father of the Constitution, and that juke!'] },
  { id:'jackson', name:'Andrew Jackson', short:'Jackson', num:7, nick:'Old Hickory',
    s:{spd:6,arm:4,hnd:4,agl:5,str:8,tkl:10},
    look:{skin:'#f0cdb0',hair:'swoop',hairC:'#e8e6e0',body:1.0},
    power:'hickory', bio:'Survived duels. Hits like a hickory branch. Will hold a grudge about that last play.',
    quotes:['One man with courage makes a majority!','Tough as hickory!','I was born for the storm!'] },
  { id:'lincoln', name:'Abraham Lincoln', short:'Lincoln', num:16, nick:'Honest Abe',
    s:{spd:6,arm:7,hnd:8,agl:5,str:9,tkl:7},
    look:{skin:'#e8c3a0',hair:'short',hairC:'#2a1d14',beard:'chin',hat:'tophat',body:1.15},
    power:'tophat', bio:'Six-foot-four, champion wrestler, longest reach on the field. Keeps the playbook in his hat.',
    quotes:['Four score and seven yards ago…','A house divided cannot stop the run!','Whatever you are, be a good one!'] },
  { id:'grant', name:'Ulysses S. Grant', short:'Grant', num:18, nick:'Unconditional Surrender',
    s:{spd:6,arm:5,hnd:5,agl:4,str:8,tkl:9},
    look:{skin:'#e8c3a0',hair:'short',hairC:'#5a3b22',beard:'full',beardC:'#5a3b22',body:1.0},
    power:'surrender', bio:'Best horseman at West Point. Never retreats, never punts.',
    quotes:['Unconditional surrender!','I propose to fight it out on this line!','Let us have peace… after this sack.'] },
  { id:'troosevelt', name:'Theodore Roosevelt', short:'T. Roosevelt', num:26, nick:'The Rough Rider',
    s:{spd:7,arm:5,hnd:6,agl:6,str:9,tkl:9},
    look:{skin:'#f0c8a8',hair:'short',hairC:'#6b4a2d',stache:'walrus',glasses:'pince',body:1.05},
    power:'bigstick', bio:'Boxer, rancher, explorer, and the man who saved football in 1905. Bully!',
    quotes:['BULLY!','Speak softly and carry a big stick!','Get action! Do things!'] },
  { id:'taft', name:'William Howard Taft', short:'Taft', num:27, nick:'Big Bill',
    s:{spd:3,arm:4,hnd:4,agl:2,str:10,tkl:8},
    look:{skin:'#f2cfb2',hair:'short',hairC:'#9a8a78',stache:'handlebar',body:1.45},
    power:'bathtub', bio:'The biggest lineman in presidential history. Nobody moves Big Bill.',
    quotes:['Somebody pass me the bathtub!','Immovable object, meet unstoppable force!','I will not be moved!'] },
  { id:'coolidge', name:'Calvin Coolidge', short:'Coolidge', num:30, nick:'Silent Cal',
    s:{spd:6,arm:6,hnd:7,agl:7,str:4,tkl:5},
    look:{skin:'#f3d4bb',hair:'part',hairC:'#b8875a',body:0.95},
    power:'silent', bio:'Says nothing. Snaps the ball before you even notice he is there.',
    quotes:['…','(Silent Cal nods once.)','You lose.'] },
  { id:'fdr', name:'Franklin D. Roosevelt', short:'FDR', num:32, nick:'The Fireside Chatter',
    s:{spd:5,arm:9,hnd:6,agl:5,str:5,tkl:5},
    look:{skin:'#f2d0b5',hair:'slick',hairC:'#8b8b8b',glasses:'pince',body:1.0},
    power:'fireside', bio:'Elected four times. Reads a defense like a fireside chat — calm, then devastating.',
    quotes:['The only thing we have to fear is fear itself!','A date which will live in infamy… for their defense!','Happy days are here again!'] },
  { id:'truman', name:'Harry S. Truman', short:'Truman', num:33, nick:'Give ’Em Hell Harry',
    s:{spd:5,arm:6,hnd:5,agl:4,str:7,tkl:9},
    look:{skin:'#f2d0b5',hair:'part',hairC:'#9c9c9c',glasses:'round',body:0.98},
    power:'buck', bio:'Plain-talking Missourian. The buck — and the ball carrier — stops with him.',
    quotes:['The buck stops here!','If you can’t stand the heat, get out of the kitchen!','Give ’em hell!'] },
  { id:'eisenhower', name:'Dwight D. Eisenhower', short:'Eisenhower', num:34, nick:'Ike',
    s:{spd:7,arm:7,hnd:6,agl:6,str:7,tkl:7},
    look:{skin:'#f3cfb3',hair:'bald',hairC:'#d6c2a3',grin:true,body:1.0},
    power:'interstate', bio:'Played halfback at West Point and tackled Jim Thorpe. Five-star general of the ground game.',
    quotes:['I like Ike — and I like that play!','Plans are worthless, but planning is everything!','Operation End Zone: complete!'] },
  { id:'jfk', name:'John F. Kennedy', short:'JFK', num:35, nick:'Touch Football Jack',
    s:{spd:7,arm:9,hnd:7,agl:7,str:5,tkl:5},
    look:{skin:'#f3cfae',hair:'coif',hairC:'#b5712e',grin:true,body:1.0},
    power:'moonshot', bio:'Grew up playing touch football on the family lawn in Hyannis. A gunslinger with a grin.',
    quotes:['Ask not what your team can do for you!','We choose to go to the end zone!','Ich bin ein Touchdowner!'] },
  { id:'lbj', name:'Lyndon B. Johnson', short:'LBJ', num:36, nick:'The Treatment',
    s:{spd:5,arm:5,hnd:5,agl:4,str:9,tkl:8},
    look:{skin:'#f0c9a8',hair:'slick',hairC:'#6d6d6d',ears:true,hat:'stetson',body:1.15},
    power:'treatment', bio:'Six-foot-four Texan who leaned on people until they agreed with him. Linemen included.',
    quotes:['All the way with LBJ!','Come now, let us reason together… on the turf!','Y’all just got the Treatment!'] },
  { id:'nixon', name:'Richard Nixon', short:'Nixon', num:37, nick:'Tricky Dick',
    s:{spd:5,arm:6,hnd:5,agl:7,str:5,tkl:7},
    look:{skin:'#f0c9a8',hair:'slick',hairC:'#3e3226',jowls:true,body:1.0},
    power:'wiretap', bio:'Actually played on the Whittier College team. Mostly from the bench, but he studied every play.',
    quotes:['I am not a crook!','(Double victory signs!)','Let me make this perfectly clear: touchdown!'] },
  { id:'ford', name:'Gerald Ford', short:'Ford', num:38, nick:'Wolverine Jerry',
    s:{spd:6,arm:5,hnd:6,agl:5,str:10,tkl:8},
    look:{skin:'#f3d1b6',hair:'bald',hairC:'#c7a77d',body:1.1},
    power:'wolverine', bio:'Two-time national champion center at Michigan. Turned down the Packers AND the Lions. The real deal.',
    quotes:['Our long national nightmare is over!','Go Blue!','Center of attention, center of the line!'] },
  { id:'carter', name:'Jimmy Carter', short:'Carter', num:39, nick:'The Peanut Farmer',
    s:{spd:7,arm:6,hnd:7,agl:7,str:5,tkl:6},
    look:{skin:'#f3d2b6',hair:'part',hairC:'#c29665',grin:true,body:0.95},
    power:'peanut', bio:'Navy officer, peanut farmer, house builder. Outworks everybody, especially late in games.',
    quotes:['Why not the best?','Peanuts for everybody!','Built that drive like a Habitat house!'] },
  { id:'reagan', name:'Ronald Reagan', short:'Reagan', num:40, nick:'The Gipper',
    s:{spd:7,arm:7,hnd:7,agl:6,str:7,tkl:6},
    look:{skin:'#f3c8a4',hair:'pomp',hairC:'#4a2c1a',grin:true,body:1.05},
    power:'wall', bio:'Played guard at Eureka College and starred as George Gipp on the big screen.',
    quotes:['Win one for the Gipper!','There you go again!','Mr. Linebacker, TEAR DOWN THIS WALL!'] },
  { id:'bush41', name:'George H. W. Bush', short:'Bush 41', num:41, nick:'Poppy',
    s:{spd:6,arm:6,hnd:8,agl:6,str:5,tkl:6},
    look:{skin:'#f3d4bb',hair:'part',hairC:'#b9b2a6',glasses:'square',body:1.05},
    power:'points', bio:'Yale baseball captain with soft hands. Skydived on his 90th birthday. Fearless.',
    quotes:['Read my lips: TOUCHDOWN!','A thousand points of light!','Not gonna do it… not gonna fumble!'] },
  { id:'clinton', name:'Bill Clinton', short:'Clinton', num:42, nick:'The Comeback Kid',
    s:{spd:6,arm:8,hnd:6,agl:8,str:5,tkl:4},
    look:{skin:'#f6c9b4',hair:'short',hairC:'#d5d2cc',nose:true,body:1.05},
    power:'sax', bio:'Talks his way out of any tackle. Plays a mean saxophone at halftime.',
    quotes:['I feel your pain, defense!','The Comeback Kid strikes again!','It depends on what the meaning of TOUCHDOWN is!'] },
  { id:'bush43', name:'George W. Bush', short:'Bush 43', num:43, nick:'Dubya',
    s:{spd:7,arm:6,hnd:6,agl:6,str:6,tkl:7},
    look:{skin:'#f3cfb3',hair:'short',hairC:'#9c9893',hat:'stetson',grin:true,body:1.0},
    power:'strategery', bio:'Former cheerleader and baseball owner. Brings the energy and the strategery.',
    quotes:['Bring it on!','That’s some fine strategery!','They misunderestimated me!'] },
  { id:'obama', name:'Barack Obama', short:'Obama', num:44, nick:'No Drama',
    s:{spd:8,arm:7,hnd:9,agl:8,str:5,tkl:5},
    look:{skin:'#8d5a3b',hair:'buzz',hairC:'#2b2b2b',ears:true,grin:true,body:1.05},
    power:'yeswecan', bio:'Smooth lefty, pickup-basketball hands, never rattled in the fourth quarter.',
    quotes:['Yes we can!','Let me be clear: that was a touchdown!','Change you can believe in!'] },
  { id:'trump', name:'Donald Trump', short:'Trump', num:45, nick:'The Teflon Don',
    s:{spd:5,arm:7,hnd:6,agl:5,str:8,tkl:6},
    look:{skin:'#f0b98a',hair:'swoosh',hairC:'#f1c35b',tie:'#d62828',body:1.15},
    power:'teflon', bio:'Owned a pro football team. Tackles just slide right off. Numbers 45 and 47 both.',
    quotes:['Tremendous! Nobody’s ever seen a play like this!','Defense? YOU’RE FIRED!','We’re gonna win so much!'] },
  { id:'biden', name:'Joe Biden', short:'Biden', num:46, nick:'Scranton Joe',
    s:{spd:6,arm:6,hnd:7,agl:6,str:6,tkl:6},
    look:{skin:'#f3d1bb',hair:'short',hairC:'#ece9e2',glasses:'aviator',grin:true,body:1.0},
    power:'icecream', bio:'Played wide receiver at Archmere Academy. Aviators on, ice cream in hand.',
    quotes:['No malarkey!','Come on, man!','Here’s the deal: touchdown!'] },
];
const PRES_BY_ID = Object.fromEntries(PRESIDENTS.map(p => [p.id, p]));

// ------------------------------------------------------------
// POWER PLAYS — each president's signature move.
// side: 'O' offense / 'D' defense.  dur: seconds the effect lasts.
// ------------------------------------------------------------
const POWERS = {
  delaware:   { name:'Crossing the Delaware', side:'O', icon:'boat',   type:'run', dur:5,
                desc:'Washington hops in a rowboat and plows through the defense on a run. Defenders get bowled over.' },
  louisiana:  { name:'Louisiana Purchase', side:'O', icon:'map', type:'instant',
                desc:'Jefferson buys 15 yards of real estate. Instantly. No questions asked.' },
  jemmy:      { name:'Little Jemmy', side:'O', icon:'shrink', type:'run', dur:6,
                desc:'Madison shrinks to pocket size. Super speed, and tacklers grab nothing but air.' },
  hickory:    { name:'Old Hickory', side:'D', icon:'club', dur:8,
                desc:'Jackson’s defense hits like hickory. The first tackle knocks the ball loose — guaranteed fumble.' },
  tophat:     { name:'Top Hat Toss', side:'O', icon:'tophat', type:'instant',
                desc:'Lincoln flings his stovepipe hat down the field for a magic first down.' },
  surrender:  { name:'Unconditional Surrender', side:'D', icon:'horse', dur:6,
                desc:'Grant gallops in on horseback straight at the ball. Sack city.' },
  bigstick:   { name:'Big Stick', side:'D', icon:'stick', dur:8,
                desc:'Speak softly… your defenders all carry big sticks. Huge tackle range and a speed boost.' },
  bathtub:    { name:'The Bathtub', side:'D', icon:'tub', dur:8,
                desc:'Taft grows enormous and parks his bathtub at the line. Nothing gets through the middle.' },
  silent:     { name:'Silent Count', side:'O', icon:'shh', type:'any', dur:2,
                desc:'Coolidge snaps it without a word. The defense stands frozen for two full seconds.' },
  fireside:   { name:'Fireside Chat', side:'O', icon:'radio', type:'pass', dur:3,
                desc:'FDR turns on the radio. Defenders sit down to listen while your receivers run free.' },
  buck:       { name:'The Buck Stops Here', side:'D', icon:'sign', dur:8,
                desc:'Truman’s defense never misses a tackle, and every tackle drives the runner back.' },
  interstate: { name:'Interstate Highway', side:'O', icon:'road', type:'run', dur:5,
                desc:'Ike paves a four-lane highway through the defense. Ball carrier hits top gear.' },
  moonshot:   { name:'Moonshot', side:'O', icon:'rocket', type:'pass', dur:6,
                desc:'JFK launches a rocket-powered bomb. Your deep receiver catches anything.' },
  treatment:  { name:'The Treatment', side:'D', icon:'loom', dur:7,
                desc:'LBJ looms over the quarterback. Passes wobble everywhere and the QB slows to a crawl.' },
  wiretap:    { name:'Wiretap', side:'D', icon:'tape', dur:8,
                desc:'Nixon already knows the play. Every receiver is blanketed, and passes get picked.' },
  wolverine:  { name:'Wolverine Wall', side:'O', icon:'shield', type:'pass', dur:6,
                desc:'Ford — the actual Michigan center — anchors a perfect pocket. Nobody touches the QB.' },
  peanut:     { name:'Peanut Gallery', side:'D', icon:'peanut', dur:8,
                desc:'Carter spills peanuts all over the field. The offense slips and slides like it’s on ice.' },
  wall:       { name:'Tear Down This Wall', side:'O', icon:'hammer', type:'run', dur:5,
                desc:'Reagan’s blockers knock the entire defensive line flat at the snap.' },
  points:     { name:'Thousand Points of Light', side:'O', icon:'sparkle', type:'any', dur:3,
                desc:'A dazzling light show blinds the defense. They wander around in a daze.' },
  sax:        { name:'Sax Solo', side:'D', icon:'sax', dur:4,
                desc:'Clinton busts out the saxophone. The offensive line can’t help but dance instead of block.' },
  strategery: { name:'Strategery', side:'D', icon:'brain', dur:8,
                desc:'Dubya draws it up on a napkin. Every defender lands in perfect position.' },
  yeswecan:   { name:'Yes We Can', side:'O', icon:'star', type:'any', dur:7,
                desc:'Obama fires up the whole team. Every player gets a massive boost to every stat.' },
  teflon:     { name:'Teflon Don', side:'O', icon:'teflon', type:'any', dur:6,
                desc:'The ball carrier turns to Teflon. Tackles slide right off. Can’t be brought down.' },
  icecream:   { name:'Ice Cream Truck', side:'O', icon:'cone', type:'any', dur:4,
                desc:'Biden calls in the ice cream truck. Half the defense chases it across the field.' },
};

// How power plays get EARNED, Backyard-style.  When a trigger fires, the team unlocks a power
// belonging to one of its presidents that it hasn't already got.
const POWER_TRIGGERS = {
  bigRun:     { label:'a 15+ yard run' },
  bigPass:    { label:'a 20+ yard catch' },
  sack:       { label:'a sack' },
  pick:       { label:'an interception' },
  fumbleRec:  { label:'a fumble recovery' },
  touchdown:  { label:'a touchdown' },
  threeFirst: { label:'three straight first downs' },
  stop:       { label:'a three-and-out stop' },
  tfl:        { label:'a tackle for loss' },
  bigReturn:  { label:'a big return' },
  goalStand:  { label:'a goal-line stand' },
};

// ------------------------------------------------------------
// PLAYBOOK.  Coordinates are yards relative to the line of scrimmage (x forward, y across;
// negative y = top of screen).  Routes are lists of waypoints relative to the player's start.
// ------------------------------------------------------------
const OFF_FORMATION = {
  QB:[-3,0], RB:[-6.5,0], WR1:[-0.8,-9], WR2:[-0.8,9.5], TE:[-1,4.4], OL1:[-0.9,-1.7], OL2:[-0.9,1.7]
};
const DEF_FORMATION = {
  DL1:[1.1,-1.7], DL2:[1.1,1.7], LB1:[5,-4.2], LB2:[5,4.2], CB1:[4,-9], CB2:[4,9.5], S:[11,0]
};
const OFF_POS = ['QB','RB','WR1','WR2','TE','OL1','OL2'];
const DEF_POS = ['DL1','DL2','LB1','LB2','CB1','CB2','S'];
const POS_LABEL = {QB:'QB',RB:'RB',WR1:'WR',WR2:'WR',TE:'TE',OL1:'OL',OL2:'OL',DL1:'DL',DL2:'DL',LB1:'LB',LB2:'LB',CB1:'CB',CB2:'CB',S:'S'};

// kind: 'run' | 'pass' ; carrier: who gets the handoff on runs ; routes per position ; block: positions that block
const OFF_PLAYS = [
  { id:'dive', name:'Up the Gut', kind:'run', carrier:'RB', tag:'Run',
    routes:{ RB:[[3,0],[12,0]], WR1:[[6,2]], WR2:[[6,-2]], QB:[[-1,-1]] }, block:['OL1','OL2','TE','WR1','WR2'] },
  { id:'sweep', name:'Campaign Trail', kind:'run', carrier:'RB', tag:'Run',
    routes:{ RB:[[1,6],[4,11],[14,12]], WR1:[[5,3]], QB:[[-1,-1]] }, block:['OL1','OL2','TE','WR2','WR1'] },
  { id:'sneak', name:'Executive Sneak', kind:'run', carrier:'QB', tag:'Run',
    routes:{ QB:[[3,0],[10,0]], RB:[[3,-1]] }, block:['OL1','OL2','TE','RB','WR1','WR2'] },
  { id:'reverse', name:'Flip-Flop', kind:'run', carrier:'WR2', tag:'Trick',
    routes:{ WR2:[[-3,-6],[-3,-14],[6,-17],[16,-17]], RB:[[2,4]], QB:[[-1,0]] }, block:['OL1','OL2','TE','RB','WR1'] },
  { id:'slants', name:'Quick Slants', kind:'pass', tag:'Short',
    routes:{ WR1:[[2,0],[7,5]], WR2:[[2,0],[7,-5]], TE:[[5,0],[5,-3]], RB:[[1,-5],[3,-8]] }, block:['OL1','OL2'], drop:2 },
  { id:'curl', name:'Filibuster Hooks', kind:'pass', tag:'Medium',
    routes:{ WR1:[[9,0],[7,1]], WR2:[[9,0],[7,-1]], TE:[[6,0],[11,-3]], RB:[[1,5],[3,9]] }, block:['OL1','OL2'], drop:3 },
  { id:'post', name:'Electoral Post', kind:'pass', tag:'Deep',
    routes:{ WR1:[[9,0],[22,7]], WR2:[[5,0],[5,-6]], TE:[[8,0],[16,0]] }, block:['OL1','OL2','RB'], drop:4 },
  { id:'bomb', name:'Hail to the Chief', kind:'pass', tag:'Bomb',
    routes:{ WR1:[[28,0]], WR2:[[28,0]], TE:[[20,-2]], RB:[[2,6],[6,10]] }, block:['OL1','OL2'], drop:5 },
  { id:'screen', name:'Smoke Screen', kind:'pass', tag:'Short',
    routes:{ RB:[[-2,-5],[0,-8],[8,-10]], WR1:[[4,1]], WR2:[[10,0],[14,-4]], TE:[[6,0]] }, block:['OL1','OL2'], drop:2 },
  { id:'cross', name:'Bipartisan Cross', kind:'pass', tag:'Medium',
    routes:{ WR1:[[5,0],[8,18]], WR2:[[3,0],[6,-18]], TE:[[12,0],[16,4]], RB:[[1,-4],[4,-6]] }, block:['OL1','OL2'], drop:3 },
  { id:'pa', name:'Play-Action Fakeout', kind:'pass', tag:'Trick',
    routes:{ RB:[[2,0],[2,1]], WR1:[[14,0],[24,-5]], WR2:[[10,0],[18,6]], TE:[[3,0],[4,-6]] }, block:['OL1','OL2','RB'], drop:4, fake:true },
  { id:'flea', name:'Lame Duck Flicker', kind:'pass', tag:'Trick', flicker:true,
    routes:{ RB:[[3,0],[2,0]], WR1:[[18,0],[30,2]], WR2:[[12,0],[22,-4]], TE:[[6,0],[10,3]] }, block:['OL1','OL2'], drop:3 },
];

// Defensive plays: assignment per position.
//  rush = go for QB/ball ; man:<offPos> = cover ; zone:[x,y] = drop to spot ; spy = shadow QB
const DEF_PLAYS = [
  { id:'man', name:'Man Up', tag:'Balanced',
    a:{ DL1:'rush', DL2:'rush', LB1:'man:RB', LB2:'man:TE', CB1:'man:WR1', CB2:'man:WR2', S:'deep' } },
  { id:'zone', name:'Cover the Cabinet', tag:'Zone',
    a:{ DL1:'rush', DL2:'rush', LB1:'zone:6,-5', LB2:'zone:6,5', CB1:'zone:9,-10', CB2:'zone:9,10', S:'zone:17,0' } },
  { id:'blitz', name:'Midnight Blitz', tag:'Pressure',
    a:{ DL1:'rush', DL2:'rush', LB1:'rush', LB2:'rush', CB1:'man:WR1', CB2:'man:WR2', S:'man:TE' } },
  { id:'safety', name:'Secret Service', tag:'Safe',
    a:{ DL1:'rush', DL2:'rush', LB1:'spy', LB2:'zone:8,0', CB1:'zone:14,-9', CB2:'zone:14,9', S:'zone:24,0' } },
  { id:'goal', name:'Goal-Line Stand', tag:'Run-stop',
    a:{ DL1:'rush', DL2:'rush', LB1:'run', LB2:'run', CB1:'man:WR1', CB2:'man:WR2', S:'run' } },
  { id:'contain', name:'Spin Room', tag:'Contain',
    a:{ DL1:'rush', DL2:'contain', LB1:'man:RB', LB2:'contain', CB1:'man:WR1', CB2:'man:WR2', S:'deep' } },
  { id:'safetyblitz', name:'Swing-State Blitz', tag:'All-out',
    a:{ DL1:'rush', DL2:'rush', LB1:'rush', LB2:'man:RB', CB1:'man:WR1', CB2:'man:WR2', S:'rush' } },
];

// ------------------------------------------------------------
// TEAM CUSTOMIZATION
// ------------------------------------------------------------
const TEAM_NAMES = [
  'Filibusters','Gerrymanders','Lame Ducks','Swing Staters','Landslides','Bald Eagles','Veto Vipers',
  'Executive Orders','Spin Doctors','Cabinet Crushers','Rushmore Rockheads','Pork Barrels','Stump Speakers',
  'Electors','Recount Raccoons','Kitchen Cabinet','Bull Moosers','Dark Horses','Whistle Stoppers','Oval Ovals',
  'Federalists','Rough Riders','Mugwumps','Sound Bites','Photo Ops','Front Runners'
];
const TEAM_TOWNS = [
  'Capitol Hill','Pennsylvania Ave','Foggy Bottom','Camp David','Mount Vernon','Monticello','Hyannis Port',
  'Plains','Crawford','Hope','Scranton','Mar-a-Lago','Springfield','Hyde Park','Independence','Yorba Linda'
];
const COLOR_SETS = [
  { name:'Old Glory',   a:'#1f3a93', b:'#d7263d', c:'#ffffff' },
  { name:'Redcoat',     a:'#c0392b', b:'#f1c40f', c:'#ffffff' },
  { name:'Potomac',     a:'#117a8b', b:'#f3a712', c:'#ffffff' },
  { name:'Rose Garden', a:'#d63b7a', b:'#2e8b57', c:'#fff6e6' },
  { name:'Liberty',     a:'#2e9e8a', b:'#e9d8a6', c:'#0b3d36' },
  { name:'Ballot Box',  a:'#5b2a86', b:'#f2b134', c:'#ffffff' },
  { name:'Peanut',      a:'#c8873a', b:'#2a5d34', c:'#fff4dc' },
  { name:'Cherry Tree', a:'#9b1c31', b:'#f4c2c2', c:'#ffffff' },
  { name:'Aviator',     a:'#22313f', b:'#f39c12', c:'#ffffff' },
  { name:'Gold Rush',   a:'#e2b100', b:'#111111', c:'#111111' },
  { name:'Lime Light',  a:'#69b400', b:'#173f5f', c:'#ffffff' },
  { name:'Tangerine',   a:'#ff7a1a', b:'#183a63', c:'#ffffff' },
  { name:'Midnight',    a:'#0d1b2a', b:'#4cc9f0', c:'#ffffff' },
  { name:'Bubblegum',   a:'#ff8fc7', b:'#5a189a', c:'#ffffff' },
];
const LOGOS = ['eagle','star','bell','dome','rocket','tophat','tricorn','quill','gavel','rushmore','moose','peanut'];
const LOGO_NAMES = { eagle:'Eagle', star:'Star', bell:'Liberty Bell', dome:'Capitol Dome', rocket:'Moonshot',
  tophat:'Stovepipe', tricorn:'Tricorn', quill:'Quill', gavel:'Gavel', rushmore:'Rushmore', moose:'Bull Moose', peanut:'Peanut' };

// ------------------------------------------------------------
// FIELDS (backyard-style locations).  obstacles: [x(yd from left goal), y, r, kind]
// ------------------------------------------------------------
const FIELDS = [
  { id:'lawn', name:'South Lawn', grass:['#5fae3e','#56a237'], edge:'#3f7f28', sky:'#bfe3ff', deco:'whitehouse', unlock:0,
    blurb:'Fresh-cut grass right outside the Oval Office. Mind the Rose Garden.' },
  { id:'vernon', name:'Mount Vernon Meadow', grass:['#7bb24a','#70a542'], edge:'#5a8a34', sky:'#d8ecff', deco:'barn', unlock:1,
    blurb:'Washington’s farm. Rolling meadow and a sheep or two.', obstacles:[[44,7,1.2,'haybale']] },
  { id:'rushmore', name:'Rushmore Ridge', grass:['#88a95a','#7d9e50'], edge:'#5f7b3a', sky:'#cfe0f2', deco:'rushmore', unlock:2,
    blurb:'Four famous faces watching from the mountain. No pressure.', obstacles:[[22,20,1.3,'rock'],[48,5,1.1,'rock']] },
  { id:'camp', name:'Camp David Woods', grass:['#4f9a43','#46903b'], edge:'#2f6b2a', sky:'#cde8d4', deco:'pines', unlock:3,
    blurb:'A secret field deep in the woods. There’s a tree right in the middle.', obstacles:[[30,13,1.4,'tree']] },
  { id:'mall', name:'The National Mall', grass:['#6bb34c','#61a843'], edge:'#477d33', sky:'#d4e9ff', deco:'monument', unlock:4,
    blurb:'Between the Lincoln Memorial and the Capitol. Tourists everywhere.' },
  { id:'snow', name:'Valley Forge Snowfield', grass:['#e8f1f5','#dde9ef'], edge:'#b8cdd8', sky:'#c9d6df', deco:'cabins', unlock:6,
    blurb:'Winter at Valley Forge. Slippery footing, frozen fingers.', slick:true },
];

// ------------------------------------------------------------
// CAMPAIGN — "Road to the White House"
// ------------------------------------------------------------
const CAMPAIGN_TEAMS = [
  { name:'Founders',       town:'Philadelphia', colors:{a:'#2b4c7e',b:'#e0c27a',c:'#ffffff'}, logo:'quill',
    prefer:['washington','jefferson','madison','jackson','lincoln','grant','taft'], rating:0.82 },
  { name:'Rough Riders',   town:'Oyster Bay', colors:{a:'#7a4b2a',b:'#e3b04b',c:'#ffffff'}, logo:'moose',
    prefer:['troosevelt','taft','coolidge','grant','eisenhower','lbj','truman'], rating:0.88 },
  { name:'New Dealers',    town:'Hyde Park', colors:{a:'#14532d',b:'#facc15',c:'#ffffff'}, logo:'bell',
    prefer:['fdr','truman','eisenhower','lbj','jfk','carter','ford'], rating:0.92 },
  { name:'Moonshots',      town:'Cape Canaveral', colors:{a:'#0f172a',b:'#38bdf8',c:'#ffffff'}, logo:'rocket',
    prefer:['jfk','lbj','nixon','eisenhower','obama','reagan','bush41'], rating:0.96 },
  { name:'Gippers',        town:'Hollywood', colors:{a:'#b91c1c',b:'#fde68a',c:'#ffffff'}, logo:'star',
    prefer:['reagan','bush41','ford','nixon','bush43','trump','eisenhower'], rating:1.0 },
  { name:'Comeback Kids',  town:'Little Rock', colors:{a:'#1d4ed8',b:'#f472b6',c:'#ffffff'}, logo:'gavel',
    prefer:['clinton','obama','biden','carter','jfk','fdr','madison'], rating:1.04 },
  { name:'Commanders-in-Chief', town:'Pennsylvania Ave', colors:{a:'#111827',b:'#d4af37',c:'#ffffff'}, logo:'eagle',
    prefer:['lincoln','washington','obama','trump','eisenhower','troosevelt','ford'], rating:1.1 },
];
const CAMPAIGN_STOPS = [
  { name:'Iowa Caucus', field:'vernon' }, { name:'New Hampshire Primary', field:'snow' }, { name:'South Carolina Showdown', field:'lawn' },
  { name:'Super Tuesday', field:'rushmore' }, { name:'Swing State Sweep', field:'camp' }, { name:'Debate Night', field:'mall' },
];
const PLAYOFF_STOPS = [ { name:'Convention Semifinal', field:'mall' }, { name:'Electoral Bowl', field:'lawn' } ];

// ------------------------------------------------------------
// ANNOUNCERS — "Sunny Ballot" (play-by-play) and "Chuck Filibuster" (color)
// ------------------------------------------------------------
const ANN = {
  kickoff: ['And we’re underway on {field}!','Here comes the kick! The voters are on their feet!','Kickoff! Let’s get this campaign started!'],
  tdOff: ['TOUCHDOWN! {name} takes it to the house!','He’s GONE! {name} — all the way!','Six points for the {team}! What a play by {name}!','Landslide! {name} is in the end zone!'],
  bigRun: ['{name} breaks loose! Look at him go!','Daylight for {name}! The polls are moving!','{name} is running like it’s election night!'],
  bigCatch: ['What a grab by {name}!','{name} hauls it in! That’s a mandate!','Spectacular catch! {name} wins that district!'],
  sack: ['SACKED! {name} brings him down!','{name} with the sack! Recount THAT!','Down goes the quarterback! {name} was unblockable!'],
  pick: ['INTERCEPTED! {name} picks it off!','{name} reads it like a teleprompter — interception!','Turnover! {name} steals the ballot!'],
  fumble: ['FUMBLE! The ball is loose!','He coughed it up! Scramble for the ball!','Fumble! It’s a free-for-all in the backyard!'],
  incomplete: ['Incomplete. That one’s going to committee.','Pass falls incomplete.','No good — vetoed!','Overthrown! The ball sails into the Rose Garden.'],
  broken: ['{name} shakes off the tackle!','Broke the tackle! {name} keeps churning!','{name} filibustering through defenders!'],
  firstDown: ['First down, {team}!','Moving the chains!','That’s a first down — the motion carries!'],
  stuffed: ['Stuffed at the line!','Nowhere to go! Great defense!','Stopped cold — gridlock in the middle!'],
  fourthStop: ['Turnover on downs! The defense holds!','They didn’t get it! Ball goes the other way!'],
  safety: ['SAFETY! Two points for the defense!'],
  fg: ['The kick is UP… and it’s GOOD!','Field goal is good! Three points!'],
  fgMiss: ['No good! Wide right — like a bad poll!','The kick is NO good!'],
  punt: ['Punt away!','A booming punt!','They’ll punt it away.'],
  power: ['POWER PLAY! {power}!','Here it comes — {power}!','Oh my, they’re calling {power}!'],
  earned: ['The {team} just earned {power}!','Whoa! That unlocks {power} for the {team}!'],
  quarter: ['That’s the end of the quarter!','Quarter’s over. Grab a hot dog!'],
  half: ['HALFTIME! Time for a quick commercial from our sponsors.','We’re at the half! Clinton is warming up the saxophone.'],
  twoMin: ['Two minutes left — it’s crunch time!'],
  chuck: ['You know, Sunny, that reminds me of the 1800 election. Very close. Very messy.',
          'I’ve seen better tackling at a town hall meeting.',
          'Defense wins elections, Sunny. Always has.',
          'If you can’t run, Sunny, you can’t govern.',
          'That’s what I call a swing state, Sunny. It swung right past him!',
          'These kids — er, presidents — sure can play!',
          'Somebody check the Constitution, I don’t think that move is allowed!',
          'You can’t teach that kind of speed. Unless you’re Madison. Then you just ARE that small.',
          'He’s got more moves than a campaign bus.',
          'That play had bipartisan support from the whole crowd!'],
};

const TRASH_TALK = ['Hut! Hut!', 'Bring it!', 'You\u2019re going down!', 'Watch this!', 'Over here!', 'Blue 42!', 'Set\u2026 HIKE!', 'Easy money!', 'Nobody can stop us!', 'Not on my watch!', 'Let\u2019s roll!', 'Here we go!'];

const FUN_TIPS = [
  'Tap a receiver (or press 1–4) to throw to him.',
  'Juke right before contact — elusive players break more tackles.',
  'Power plays are earned with big plays. Watch for the gold card in your playbook!',
  'Big strong linemen block longer. Taft is basically a wall.',
  'Fast players outrun angles. Madison is pocket-sized lightning.',
  'On defense, you control the glowing defender. Tap SWITCH to grab the one closest to the ball.',
  'Dive at the end of a run to steal an extra yard or two.',
  'Flip a play to run it to the other side.',
  'A team of seven: every president plays offense AND defense.',
];

if (typeof module !== 'undefined') module.exports = { PRESIDENTS, PRES_BY_ID, POWERS, POWER_TRIGGERS, OFF_FORMATION, DEF_FORMATION, OFF_POS, DEF_POS, POS_LABEL, OFF_PLAYS, DEF_PLAYS, TEAM_NAMES, TEAM_TOWNS, COLOR_SETS, LOGOS, LOGO_NAMES, FIELDS, CAMPAIGN_TEAMS, CAMPAIGN_STOPS, PLAYOFF_STOPS, ANN, FUN_TIPS, TRASH_TALK };
