/* Mechanics: Battle Rules, the turn order (user, 2027-01-01: "list all the rules / then make tables for each test with columns that are Entity, SPD (exact), AV in exact
   arithmetic, AV in what we concluded gam uses for determining turn order …, and finally the rules that determine that entity's position", and on 2027-01-02 "use A").
   Rules and tests are written by hand, they come from the user's tests in 4.8. SPD and both AVs are worked out here, nothing of that is typed in */
import {h} from './dom.js';
import {folded} from './ability.js';

const RULES=[
  ['Which Action Value (AV) is lower',[
    ['The lowest AV acts first.'],
    ['A full turn is 10,000 / SPD, rounded to the nearest 10 / 2³² (about 0.0000000023 AV).','Shown by tests 2, 12 and 13'],
    ['Numbers with decimals, such as SPD%, the SPD of enemies or a delay of 50%, are stored in steps of 1 / 2³². With one or two decimals they come out slightly too high.','Shown by tests 4, 6, 7 and 21, and read in the files of the game'],
    ['AV stops at 0. The rest of an advance is lost.','Shown by tests 14 and 15']]],
  ['Equal AV',[
    ['At the start of a fight, in the order of joining: characters by slot (1 to 4), then the countdown, then enemies from left to right. Summoned enemies go in front of all others with the same AV, and those summoned together act in the order in which they were summoned.','Shown by tests 8, 9, 11, 14, 16 and 30 to 32, for summoned enemies by tests 22, 28, 29 and 33 to 37, where all with the same AV were enemies. Which one is summoned first is read in the files. That “First” and “BeforeCaster” there are the left side is tested with the summons of Sublime, Radiant, Avatar of the Sky and Cocolia, Mother of Deception, whose first turns differ in length. That the countdown comes between characters and enemies is only read in the files'],
    ['After its own turn, a unit goes behind all others with the same AV.','Shown by tests 1, 5, 11, 14, 22 and 33'],
    ['After an advance or a delay, a unit goes in front of all others with the same AV, even if it was at 0 already. So whoever was advanced or delayed last acts first.','Shown by tests 14, 15, 17, 18, 20 and 23 to 27. That it also works at 0 is known from playing']]],
  ['Several units or effects at once',[
    ['One effect that advances several allies keeps their order on the action bar.','Shown by tests 14 and 15, and for Robin’s Ultimate known from playing'],
    ['“Dance! Dance! Dance!” (DDD) counts before 4 pieces of “Eagle of Twilight Line” if the same Ultimate triggers both.','Shown by tests 14 and 15'],
    ['An attack breaks enemies one after the other, so the one broken last acts first. If the attack has no order of its own, it goes through them in the order in which they joined the fight: enemies of a wave from left to right, then summoned ones. A Blast hits its target first, then the neighbours, the left one before the right one.','Shown by tests 20 and 23 to 27. In test 23 the place on the field doesn’t give this result, in tests 23, 25 and 27 the order on the action bar doesn’t. Blasts are only tested with enemies that were there from the start of the wave'],
    ['Some attacks go through the enemies in random order, at least with some of their hits: the attack that starts the fight, Bounces, and for example Cyrene’s enhanced Basic ATK, Jing Yuan’s Skill and March 7th’s Ultimate (Preservation).','Shown by test 19 for the attack that starts the fight, the others are read in the files of the game']]]];
const ruleText=RULES.flatMap(([,l])=>l.map(r=>r[0]));

/* ----- numbers: BigInt, in steps of 2^-32 ----- */
const ONE=1n<<32n,near=(a,b)=>(2n*a+b)/(2n*b),big=n=>n.toLocaleString('en-US');
/* a decimal as the game stores it: digit by digit, each rounded to whole steps */
const stored=s=>{const [a,b='']=String(s).split('.');return [...b].reduce((n,d,i)=>n+BigInt(d)*near(ONE,10n**BigInt(i+1)),BigInt(a)*ONE)};
const fixed=(n,d)=>{const u=10n**10n,v=near(n*u,d);return n%d===0n?big(n/d):big(v/u)+'.'+String(v%u).padStart(10,'0')};
/* the n-th turn, `late` turns later: [SPD, AV without rounding, AV as the game counts it], all three from the numbers as stored (user, 2027-01-01: "your scneenshot is wrong,
   we already concluded sw999 did not have 160 spd exact bc of the % increases not being exactly 0.18 and 0.06"). `spd`: a whole number as text, or steps */
function av(spd,turns,late='0'){
  const s=typeof spd==='bigint'?spd:stored(spd),l=stored(late),t=near(1000n*ONE*ONE,s);
  return [fixed(s,ONE),fixed(10000n*(BigInt(turns)*ONE+l),s),fixed((BigInt(turns)*t+(t*l>>32n))*10n,ONE)];
}
const foe=(base,x)=>BigInt(base)*stored(x),SHADE=foe(100,'1.2');
/* Silver Wolf LV.999: 110 base SPD, 9 from traces, 18% + 6% + 6%, four times 2.0 */
const WOLF=119n*ONE+(110n*(stored('0.18')+2n*stored('0.06')))+8n*ONE;
const aa=at=>av('100',(at-200)/100,'2'),moc=at=>av('100',(at-50)/100,'0.5'),broken=()=>av(SHADE,1,'0.25'),first=()=>av(SHADE,1),again=()=>av(SHADE,2,'0.5'),kid=()=>av(foe(120,'1.2'),0,'0.25');
/* AV left at Welt's 2nd turn -> 0 after the Ultimate */
const left=(spd,turns)=>{const s=BigInt(spd),w=near(1000n*ONE,102n)*2n,t=near(1000n*ONE,s);return [spd,fixed(10000n*(BigInt(turns)*102n-2n*s),s*102n)+' → 0',fixed((BigInt(turns)*t-w)*10n,ONE)+' → 0']};
const shown=(spd,n)=>[spd,n+' → 0',n+' → 0'];

const AA='Anomaly Arbitration',MOC='Memory of Chaos',SHADES=['Left Shadewalker','Right Shadewalker'],C='Countdown',CITADEL='Forgotten Hall, The Last Vestiges of Towering Citadel,',FISH='Stagnant Shadow: Shape of Puppetry. Aurumaton Gatekeeper summons two Illumination Dragonfish, the left one first.';
const TESTS=[
  ['Lynx and the countdown at 300 AV',AA+'. The countdown has been at 300 since the start of the fight, Lynx gets there after the turn at 200.',[[C,aa(300),[6]],['Lynx',av('100',3),[6]]]],
  ['Lynx and the countdown at 500 AV',AA+', seen twice.',[['Lynx',av('120',6),[1,2]],[C,aa(500),[1]]]],
  ['Lynx and the countdown at 250 AV',MOC+'. Its countdown starts with a delay of 50% of a turn.',[['Lynx',av('120',3),[1,2]],[C,moc(250),[1,3]]]],
  ['Silver Wolf LV.999 and the countdown at 500 AV',AA+'. On paper 160 SPD: 110 + 9 from traces + 8 from relics + 30% of 110 (18% + 6% + 6%).',[['Silver Wolf LV.999',av(WOLF,8),[1,3]],[C,aa(500),[1]]]],
  ['Hanya and the countdown at 400 AV',AA+'. The countdown gets to 400 after its turn at 300, Hanya after the one at 320.',[[C,aa(400),[6]],['Hanya',av('125',5),[6]]]],
  ['Misha, Serval and the countdown at 1,250 AV',MOC+'. Team: Gallagher, Misha, Serval, Gepard.',[['Misha',av('96',12),[1,2]],['Serval',av('104',13),[1,2]],[C,moc(1250),[1,3]]]],
  ['Serval, Misha and the countdown at 1,250 AV',MOC+'. Team: Gallagher, Serval, Misha, Gepard.',[['Misha',av('96',12),[1,2]],['Serval',av('104',13),[1,2]],[C,moc(1250),[1,3]]]],
  ['Herta in slot 2, Lynx in slot 3, first turn','Team: Gallagher, Herta, Lynx, Gepard.',[['Herta',av('100',1),[5]],['Lynx',av('100',1),[5]]]],
  ['Lynx in slot 2, Herta in slot 3, first turn','Team: Gallagher, Lynx, Herta, Gepard.',[['Lynx',av('100',1),[5]],['Herta',av('100',1),[5]]]],
  ['God-Devourer Offspring and Misha at 520.83 AV',MOC+' 12. The enemy has 158.4 SPD on paper (120 × 1.32) and has had 7 turns and one Weakness Break (a delay of 25%). The break is concluded: without it, none of its turns is near this AV.',[['God-Devourer Offspring',av(foe(120,'1.32'),8,'0.25'),[1,2,3]],['Misha',av('96',5),[1,2]]]],
  ['The countdown and three characters at 400 AV',AA+'. Team: Herta, Hanya, Lynx, Gepard. The countdown, Herta and Lynx get to 400 after their turns at 300, Hanya after the turn at 320.',[[C,aa(400),[6]],['Herta',av('100',4),[5,6]],['Lynx',av('100',4),[5,6]],['Hanya',av('125',5),[6]]]],
  ['Lynx and Misha at 416.67 AV','Team: Misha, Gallagher, Lynx, Gepard.',[['Lynx',av('120',5),[1,2]],['Misha',av('96',4),[1,2]]]],
  ['Hanya and Welt at 588.24 AV','Without SPD from relics.',[['Hanya',av('119',7),[1,2]],['Welt',av('102',6),[1,2]]]],
  ['Bronya’s Ultimate with DDD and Eagle: Herta and Lynx','Team: Herta, Bronya, Lynx, Welt. AV left before and after the Ultimate; 26 is what the bar showed.',[['Bronya',shown('135.1 to 135.7',26),[4,7,9]],['Herta',left('100',2),[4,5,6,8]],['Lynx',left('100',2),[4,5,6,8]]]],
  ['Bronya’s Ultimate with DDD and Eagle: Rappa and Misha','Team: Misha, Bronya, Rappa, Welt. AV left before and after the Ultimate; 26 and 7 are what the bar showed.',[['Bronya',shown('135.1 to 135.7',26),[4,7,9]],['Rappa',shown('147.7 to 148',7),[1,4,8]],['Misha',left('96',2),[1,4,8]]]],
  ['Three enemies with the same SPD, first turn',MOC+' 7, first half. On paper 120 SPD (100 × 1.2).',[[SHADES[0],first(),[5]],['Tomorrow in Harmonious Chords',first(),[5]],[SHADES[1],first(),[5]]]],
  ['Right Shadewalker broken, then the left one',MOC+' 7, first half.',[[SHADES[0],broken(),[7]],[SHADES[1],broken(),[7]]]],
  ['Left Shadewalker broken, then the right one',MOC+' 7, first half.',[[SHADES[1],broken(),[7]],[SHADES[0],broken(),[7]]]],
  ['Both Shadewalkers broken by the attack that starts the fight',MOC+' 7, first half, with Firefly’s technique. Several tries: either of them can be first.',[[SHADES[0],broken(),[7,11]],[SHADES[1],broken(),[7,11]]]],
  ['Both Shadewalkers broken by one AoE attack',MOC+' 7, first half, with Mortenax Blade’s Skill. Several tries: the order is always the same.',[[SHADES[1],broken(),[7,10]],[SHADES[0],broken(),[7,10]]]],
  ['Lynx and three enemies, first turn',MOC+' 7, first half. The enemies have 120 SPD on paper (100 × 1.2).',[[SHADES[0],first(),[1,3,5]],['Tomorrow in Harmonious Chords',first(),[1,3,5]],[SHADES[1],first(),[1,3,5]],['Lynx',av('120',1),[1]]]],
  ['Two summoned Dragonfish and the two from the start',FISH+' The old ones have just attacked, the left one first. AV left.',[['New, far left',first(),[5]],['New, far right',first(),[5]],['Old, left',first(),[5,6]],['Old, right',first(),[5,6]]]],
  ['Four Dragonfish broken by one AoE attack',FISH+' Before the break: new left, new right, old left, old right, all with the same AV. AV left, if the break came right after the summon.',[['New, far right',broken(),[7,10]],['New, far left',broken(),[7,10]],['Old, right',broken(),[7,10]],['Old, left',broken(),[7,10]]]],
  ['Both Shadewalkers broken by a Blast',MOC+' 7, first half, with Himeko’s Skill on the enemy in the middle. Before the break: left, right.',[[SHADES[1],broken(),[7,10]],[SHADES[0],broken(),[7,10]]]],
  ['Both Shadewalkers broken by a Blast a second time',MOC+' 7, first half, with Himeko’s Skill on the enemy in the middle. Before the second break: right, left. They were broken once before their first and once before their second turn.',[[SHADES[1],again(),[7,10]],[SHADES[0],again(),[7,10]]]],
  ['Both Shadewalkers broken by an AoE Ultimate',MOC+' 7, first half, with Gallagher’s Ultimate. Before the break: left, right.',[[SHADES[1],broken(),[7,10]],[SHADES[0],broken(),[7,10]]]],
  ['Both Shadewalkers broken by an AoE Ultimate a second time',MOC+' 7, first half, with Gallagher’s Ultimate. Before the second break: right, left. They were broken once before their first and once before their second turn.',[[SHADES[1],again(),[7,10]],[SHADES[0],again(),[7,10]]]],
  ['Two summoned Mirage Fizzle Kids',MOC+' 7, second half. Cyclonic Swarm Mother summons two Mirage Fizzle Kids, the right one first. Their first turn is only 25% of a turn away. AV left.',[['Right',kid(),[5]],['Left',kid(),[5]]]],
  ['Two more Mirage Fizzle Kids',MOC+' 7, second half. Cyclonic Swarm Mother summons two Mirage Fizzle Kids in its turn and, broken at the same AV, two more, the right one first each time. AV left.',[['New, right',kid(),[5]],['New, left',kid(),[5]],['Old, right',kid(),[5]],['Old, left',kid(),[5]]]],
  ['Herta and three enemies with 100 SPD, first turn',CITADEL+' floor 6, first fight.',[['Herta',av('100',1),[5]],['Incineration Shadewalker, left',av('100',1),[5]],['Searing Prowler',av('100',1),[5]],['Incineration Shadewalker, right',av('100',1),[5]]]],
  ['Herta and three Automaton Beetles, first turn',CITADEL+' floor 14, second half.',[['Herta',av('100',1),[5]],['Automaton Beetle, left',av('100',1),[5]],['Automaton Beetle, middle',av('100',1),[5]],['Automaton Beetle, right',av('100',1),[5]]]],
  ['Herta and three Everwinter Shadewalkers, first turn',CITADEL+' floor 15, second half.',[['Herta',av('100',1),[5]],['Everwinter Shadewalker, left',av('100',1),[5]],['Everwinter Shadewalker, middle',av('100',1),[5]],['Everwinter Shadewalker, right',av('100',1),[5]]]],
  ['Dragonfish summoned twice','Stagnant Shadow: Shape of Puppetry. The two from the start are dead. Aurumaton Gatekeeper summons two Illumination Dragonfish (the left one is first on the action bar) and, right after their attacks, two more. AV left, at the highest difficulty.',[['New, left',first(),[5]],['New, right',first(),[5]],['Old, left',first(),[5,6]],['Old, right',first(),[5,6]]]],
  ['Two summoned Servants of Tides','Stagnant Shadow: Shape of Siren. Lady of Crashing Waves summons two Servants of Tides right next to herself, the left one first. Their first turn is only 25% of a turn away. AV left, at the highest difficulty.',[['Left',av(foe(144,'1.2'),0,'0.25'),[5]],['Right',av(foe(144,'1.2'),0,'0.25'),[5]]]],
  ['Two Security Personnel, left and right','Stagnant Shadow: Shape of Duty. The left enemy is dead. Senior Staff: Team Leader summons Grunt: Security Personnel on the left, Grunt: Field Personnel on the far left and a second Security Personnel on the right, in this order. The first turn of Security Personnel is only 50% of a turn away. AV left, at the highest difficulty.',[['Left',av(foe(100,'1.2'),0,'0.5'),[5]],['Right',av(foe(100,'1.2'),0,'0.5'),[5]]]],
  ['Two Field Personnel, right and left','Stagnant Shadow: Shape of Duty. Both other enemies are dead. Senior Staff: Team Leader summons Grunt: Security Personnel on the left, Grunt: Field Personnel on the right and a second Field Personnel on the far left, in this order. Several tries: the order is always the same. AV left, at the highest difficulty.',[['Right',av(foe(118,'1.2'),1),[5]],['Far left',av(foe(118,'1.2'),1),[5]]]],
  ['Two Security Personnel, left and far left','Stagnant Shadow: Shape of Duty. Both other enemies are dead. Senior Staff: Team Leader summons Grunt: Security Personnel on the left, Grunt: Field Personnel on the right and a second Security Personnel on the far left, in this order. The first turn of Security Personnel is only 50% of a turn away. Several tries: the order is always the same. AV left, at the highest difficulty.',[['Left',av(foe(100,'1.2'),0,'0.5'),[5]],['Far left',av(foe(100,'1.2'),0,'0.5'),[5]]]],
  ['The right Daythunder Raven and Avatar of the Sky','Echo of War: Glance of Twilight. The boss starts with half a turn and is at its second turn, the right Raven starts with 125% of a turn. Both are at the same AV on paper, and the bar showed 0 AV for the boss while the Raven acted. AV at the highest difficulty.',[['Right Raven',av(foe(120,'1.2'),0,'1.25'),[1,3]],['Avatar of the Sky',av(foe(144,'1.2'),1,'0.5'),[1,3]]]]];

const HEAD=['Entity','SPD, exact','AV, exact','AV in the game','Rules'];
const ruleNos=l=>l.map((n,i)=>[i?', ':'',h('span',{title:n+'. '+ruleText[n-1]},String(n))]);
const cells=([who,[spd,a,b],rules])=>h('tr',null,h('td',null,who),h('td',{class:'num'},spd),h('td',{class:'num'},a),h('td',{class:'num'},b),h('td',null,ruleNos(rules)));
const head=()=>h('tr',{class:'aphead'},HEAD.map(t=>h('th',null,t)));
function tests(){
  return h('div',{class:'testgrid'},TESTS.map(([t,note,rows],i)=>h('div',{class:'testbox'},h('b',null,(i+1)+'. '+t),h('div',{class:'small mute'},note),h('table',{class:'ordertests'},head(),rows.map(cells)))));
}
function turnOrder(){
  let n=0;
  return h('section',{class:'turnorder'},h('h3',null,'Turn order'),RULES.map(([title,l])=>[h('div',{class:'cap'},title),h('ol',{class:'orderrules',start:String(n+1)},l.map(([t,from])=>{n++;return h('li',null,t,from?h('span',{class:'small mute'},' '+from+'.'):null)}))]),
    folded('br-tests','Tests: SPD, AV and rules of everyone involved ('+TESTS.length+')',()=>h('div',null,h('p',{class:'small mute'},'Tested in 4.8. Rows are in the order in which they acted or stood on the action bar. AV is counted from the start of the fight, unless the test says AV left. The game doesn’t show these decimals, they are worked out from the numbers as it stores them (rule 3), so enemies and characters with SPD% can have slightly more SPD than on paper. “AV, exact” is the result without rounding, “AV in the game” the one with the rounding of rule 2. How the game rounds part of a turn, such as a delay of 25%, is not known: here it is cut off, which can be up to 0.0000000047 AV too low and changes no order in these tests.'),tests())));
}
export {turnOrder};
