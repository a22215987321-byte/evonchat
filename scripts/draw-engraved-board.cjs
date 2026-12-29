/* Original, deterministic pen drawing for EVONCHAT. Every contour below is
 * authored as a path or a short stroke; there are no raster/generated parts. */
const fs = require('node:fs');
const path = require('node:path');
const out = [];
const C = { navy:'#102b3c', ink:'#30433c', gold:'#c9ad73', light:'#e2cf9f', cream:'#f5f0db', pale:'#e8eee0', red:'#a44c48', blue:'#477589', yellow:'#c6a258', green:'#54836b', water:'#244954', block:'#183949' };
const n=x=>Number(x.toFixed(3));
function tag(name,a,body=''){out.push(`<${name} ${Object.entries(a).map(([k,v])=>`${k}="${v}"`).join(' ')}>${body}</${name}>`)}
function p(d,stroke=C.gold,w=.85,fill='none',extra={}){tag('path',{d,fill,stroke,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round',...extra})}
function l(x1,y1,x2,y2,s=C.gold,w=.8){tag('line',{x1:n(x1),y1:n(y1),x2:n(x2),y2:n(y2),stroke:s,'stroke-width':w,'stroke-linecap':'round'})}
function r(x,y,w,h,fill='none',stroke=C.gold,sw=.9,rad=0){tag('rect',{x,y,width:w,height:h,rx:rad,fill,stroke,'stroke-width':sw})}
function c(x,y,radius,fill='none',stroke=C.gold,w=.8){tag('circle',{cx:n(x),cy:n(y),r:radius,fill,stroke,'stroke-width':w})}
function g(transform,fn,extra={}){out.push(`<g transform="${transform}" ${Object.entries(extra).map(([k,v])=>`${k}="${v}"`).join(' ')}>`);fn();out.push('</g>')}
function leaf(x,y,angle,size=1,s=C.gold){g(`translate(${x} ${y}) rotate(${angle}) scale(${size})`,()=>{p('M0 0C-8-8-8-18 0-27C8-18 8-8 0 0',s,.7);l(0,-1,0,-24,s,.65);for(let k=0;k<3;k++){l(0,-7-k*5,-4.7+k*.5,-11-k*4,s,.55);l(0,-9-k*4,4-k*.3,-13-k*4,s,.55)}})}
function rosette(x,y,rad=9,s=C.gold){for(let a=0;a<360;a+=45)g(`translate(${x} ${y}) rotate(${a})`,()=>p(`M0 0Q${rad} ${-rad*.2} 0 ${-rad}Q${-rad} ${-rad*.2} 0 0`,s,.65));c(x,y,rad*.2,'none',s,.7)}
function bank(x,y,variant=0){g(`translate(${x} ${y})`,()=>{
 const s=C.ink; p('M-38 27H38M-35 23H35M-32 19H32',s,1.15);
 p('M-34-13L0-32L34-13Z',s,1.1,C.cream);p('M-27-15L0-27L27-15Z',s,.7);l(-36,-10,36,-10,s,1.1);l(-36,-7,36,-7,s,.7);l(-32,17,32,17,s,.8);
 for(let i=-25;i<=25;i+=10){r(i-2.5,-5,5,21,C.cream,s,.7);l(i-1,-3,i-1,14,s,.45);l(i+1,-3,i+1,14,s,.45);l(i-4,-6,i+4,-6,s,.7);l(i-4,17,i+4,17,s,.7)}
 c(0,-20,3.2,'none',s,.65);l(-29,28,29,28,s,.5);
 for(let i=-30;i<32;i+=3)l(i,24,i-2,26,s,.45);
 if(variant){for(let k=-1;k<=1;k++)c(k*14,34,1.8,'none',s,.6)}
})}
function dome(x,y){g(`translate(${x} ${y})`,()=>{const s=C.ink;
 p('M-39 30H39M-35 26H35M-33 23V-1H-15M15-1H33V23',s,1.1);p('M-18 0V-7H18V0M-16-8C-15-24 15-24 16-8M0-25V-30M-4-25H4',s,1.1);p('M-7-8Q-7-21 0-23Q7-21 7-8',s,.7);l(-18,-3,18,-3,s,.7);r(-16,0,32,23,'none',s,.85);for(let i=-11;i<=12;i+=7)r(i-1.4,4,2.8,16,'none',s,.65);for(let side of[-1,1])for(let row=0;row<3;row++)for(let col=0;col<2;col++)r(side*(21+col*7)-1.5,4+row*6,3,3,'none',s,.55);for(let i=-30;i<33;i+=3)l(i,27,i-2,29,s,.45);l(-21,31,21,31,s,.5)
})}
function certificate(x,y){g(`translate(${x} ${y}) rotate(-5)`,()=>{const s=C.ink;r(-32,-25,64,51,C.cream,s,1.1,1);r(-28,-21,56,43,'none',s,.6);p('M-26-15Q-21-15-21-19M26-15Q21-15 21-19M-26 12Q-20 12-20 17M26 12Q20 12 20 17',s,.65);for(let k=0;k<4;k++){l(-18,-11+k*4,18-(k%2)*7,-11+k*4,s,.55)}l(-18,6,-1,6,s,.55);l(-18,10,-7,10,s,.55);c(14,13,6,C.red,C.red,.8);for(let a=0;a<360;a+=30){const t=a*Math.PI/180;l(14+6*Math.cos(t),13+6*Math.sin(t),14+8*Math.cos(t),13+8*Math.sin(t),C.red,.6)}p('M11 19L8 29L14 26L17 29L17 19',C.red,.7,C.red);rosette(14,13,3.6,C.cream)})}
function swan(x,y){g(`translate(${x} ${y})`,()=>{const s=C.ink;p('M-34 17Q-24-2-6 4Q8 10 12-6Q15-21 4-22Q-4-21-1-13Q4-8 3-3Q-8-6-10-17Q-13-30 1-33Q18-38 25-22Q31-7 18 9Q35 12 39 23Q17 33-12 28Q-26 27-34 17Z',s,.9,'#38534a');p('M-28 17Q-16 5 6 16M-21 21Q-9 10 12 18M-11 25Q5 14 18 19',C.pale,.65);c(11,-25,1.2,C.pale,C.pale,.4);p('M17-27L24-24L18-22',C.yellow,.7,C.yellow);for(let i=0;i<3;i++)p(`M${-37+i*6} ${33+i*4}Q0 ${35+i*4} ${35-i*7} ${32+i*4}`,s,.6)})}
function coin(x,y){g(`translate(${x} ${y})`,()=>{const s=C.ink;for(let j=0;j<3;j++){let cy=18-j*5;p(`M-31 ${cy-5}V${cy}C-31 ${cy+7} 15 ${cy+7} 15 ${cy}V${cy-5}`,s,.85,C.cream);tag('ellipse',{cx:-8,cy:cy-5,rx:23,ry:7,fill:C.cream,stroke:s,'stroke-width':.7});for(let i=-27;i<12;i+=4)l(i,cy,i,cy+3,s,.45)}g('rotate(20 12 -9)',()=>{tag('ellipse',{cx:12,cy:-9,rx:22,ry:26,fill:C.cream,stroke:s,'stroke-width':1});tag('ellipse',{cx:12,cy:-9,rx:18.5,ry:22.5,fill:'none',stroke:s,'stroke-width':.65});rosette(12,-9,12,s);for(let a=0;a<360;a+=12){let t=a*Math.PI/180;l(12+19.7*Math.cos(t),-9+23.6*Math.sin(t),12+21*Math.cos(t),-9+25*Math.sin(t),s,.45)}})})}
function exchange(x,y){g(`translate(${x} ${y})`,()=>{const s=C.ink;
 p('M-37 29H37M-34 25H34M-31 21V-8H31V21M-34-8H34M-29-13H29M-25-16L0-30L25-16Z',s,1.05);for(let k=-24;k<=24;k+=8){r(k-2,-3,4,23,'none',s,.65);l(k,-1,k,18,s,.4)}c(0,-21,2.8,'none',s,.6);for(let side of[-1,1]){p(`M${side*36} 21V5H${side*44}V21`,s,.8);r(side*40-1,8,2,6,'none',s,.6)}for(let k=-27;k<30;k+=3)l(k,26,k-2,28,s,.45)
})}
function townhouse(x,y){g(`translate(${x} ${y})`,()=>{const s=C.ink;
 p('M-36 28H36M-32 25V-9H-11V25M-11 25V-25H12V25M12 25V-4H33V25',s,1);p('M-36-9L-22-21L-8-9M-15-25L0-35L16-25M9-4L23-16L36-4',s,.9);for(let q of[[-26,-3],[-19,-3],[-26,7],[-19,7],[-6,-18],[3,-18],[-6,-7],[3,-7],[-6,4],[3,4],[18,2],[26,2],[18,12],[26,12]]){r(q[0],q[1],4,6,'none',s,.65);l(q[0]+2,q[1],q[0]+2,q[1]+6,s,.4)}p('M-3 25V15Q0 11 4 15V25',s,.7);for(let i=-29;i<33;i+=3)l(i,26,i-1,28,s,.4)
})}
function globe(x,y){g(`translate(${x} ${y})`,()=>{const s=C.ink;c(0,-5,26,'none',s,1);tag('ellipse',{cx:0,cy:-5,rx:12,ry:26,fill:'none',stroke:s,'stroke-width':.7});p('M-24-15Q0-6 24-15M-26-5H26M-24 6Q0-3 24 6M0-31V21',s,.65);p('M-28-24Q-44 6-10 25L-2 28V34H-19M-17 37H19M2 28V34H19',s,.9);p('M-17-22L-9-24L-4-18L-9-9L-3-5L-7 7L-12 10L-17-2L-22-7M9-17L18-19L22-11L17-4L20 1L11 6L7 16L2 10L4 0L1-7Z',s,.7,C.pale)})}
function cornerOrnament(x,y,rot){g(`translate(${x} ${y}) rotate(${rot})`,()=>{p('M0 0H94M0 0V94M7 7H66M7 7V66',C.gold,.9);p('M13 72C42 73 60 57 51 37C45 23 25 23 23 37C22 47 34 52 40 46C45 41 39 35 34 38M72 13C73 42 57 60 37 51',C.gold,1.05);p('M12 56C22 56 31 50 31 42M56 12C56 22 50 31 42 31',C.light,.7);leaf(18,61,-30,.65);leaf(61,18,120,.65);leaf(11,33,-15,.6);leaf(33,11,105,.6);rosette(18,18,7,C.gold);p('M12 85Q63 89 79 50M85 12Q89 63 50 79',C.gold,.65)})}
function point(rad,a){return[n(600+rad*Math.cos(a*Math.PI/180)),n(600+rad*Math.sin(a*Math.PI/180))]}
function annular(a,b,inner,outer,fill=C.block,stroke=C.gold,sw=.7){const A=point(inner,a),B=point(outer,a),D=point(inner,b),E=point(outer,b);p(`M${A}L${B}A${outer} ${outer} 0 0 1 ${E}L${D}A${inner} ${inner} 0 0 0 ${A}Z`,stroke,sw,fill)}
function tree(x,y,scale=1){g(`translate(${x} ${y}) scale(${scale})`,()=>{p('M0-5C-6-7-10-2-7 3C-6 8 1 9 4 5C9 4 10-2 5-5C4-9 0-8 0-5Z',C.gold,.55,'#234647');p('M-3 2L2-3M0 5V-4',C.gold,.45)})}
out.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" fill="none" role="img"><title>古典金線大富翁地圖</title><desc>原創幼線繪製：四角玩家位置、環形地產格及中央古典城市街道。</desc>');
r(0,0,1200,1200,C.navy,C.navy,0);
r(7,7,1186,1186,'none',C.light,1.2,3);r(11,11,1178,1178,'none',C.gold,.65,2);
// Thirty-two separate copperplate-style property panels, each with its own icon.
const motifs=[bank,certificate,coin,globe,dome,swan,exchange,townhouse];
const bands=[C.red,C.blue,C.green,C.yellow];
for(let side=0;side<4;side++)g(`rotate(${side*90} 600 600)`,()=>{
 for(let i=0;i<8;i++){const x=160+110*i;r(x,10,110,150,i%2?C.pale:C.cream,C.ink,.8);r(x+1,139,108,20,bands[side],bands[side],0);l(x+8,134,x+102,134,C.gold,.55);l(x+8,23,x+102,23,C.gold,.55);motifs[(i+side*2)%8](x+55,80);rosette(x+55,119,3.3,C.ink);for(let q=0;q<3;q++){l(x+10+q*4,28,x+10+q*4,32,C.gold,.5);l(x+100-q*4,28,x+100-q*4,32,C.gold,.5)}}
});
// Four player positions. Portraits are intentionally supplied by the host.
for(const [x,y,col]of[[10,10,C.red],[1040,10,C.blue],[1040,1040,C.green],[10,1040,C.yellow]]){r(x,y,150,150,col,C.light,1);r(x+6,y+6,138,138,'none',C.light,.7,1);r(x+10,y+10,130,130,'none',C.light,.45);for(let j=0;j<4;j++)g(`translate(${x+75} ${y+75}) rotate(${j*90})`,()=>p('M-57-44V-57H-44',C.light,1))}
// The inner square uses double ruled pen lines rather than a graphic UI panel.
r(160,160,880,880,C.navy,C.gold,1.15);r(170,170,860,860,'none',C.gold,.8);r(178,178,844,844,'none',C.gold,.55);
cornerOrnament(184,184,0);cornerOrnament(1016,184,90);cornerOrnament(1016,1016,180);cornerOrnament(184,1016,270);
// Subtle hand-ruled map texture, confined to the inner city rather than a flat fill.
for(let i=0;i<73;i++){let y=239+i*10;p(`M239 ${y}Q416 ${y-1.7} 600 ${y}T961 ${y}`,C.gold,.23,'none',{opacity:.09})}
// Oval gardens around the four gates, each outlined with fine leaf strokes.
for(let rot=0;rot<360;rot+=90)g(`rotate(${rot} 600 600)`,()=>{
 p('M554 239Q600 204 646 239L632 255Q600 238 568 255Z',C.gold,.7,'#254447');
 p('M560 238Q600 214 640 238M568 244Q600 226 632 244',C.gold,.45);
 for(let i=0;i<7;i++)leaf(570+i*10,242-Math.sin(i/6*Math.PI)*12,0,.29,C.gold);
 p('M573 264L573 302M627 264L627 302M585 251V298M615 251V298',C.gold,.65);
});
// Complete circular city plan. Wide streets remain dark navy, buildings carry
// paired roof edges, tiny windows and fine diagonal hatch marks.
c(600,600,330,'none',C.gold,.7);c(600,600,326,'none',C.gold,.5);c(600,600,241,'none',C.gold,.65);c(600,600,236,'none',C.gold,.5);
c(600,600,145,'none',C.gold,.65);c(600,600,139,'none',C.gold,.5);
for(let i=0;i<32;i++){
 const a=i*11.25+1.6,b=(i+1)*11.25-1.6;
 annular(a,b,252,316,i%4===0?'#294746':C.block,C.gold,.8);
 annular(a+.6,b-.6,258,309,'none',C.gold,.42);
 const mid=(a+b)/2;
 const m1=point(257,mid),m2=point(310,mid);l(...m1,...m2,C.gold,.55);
 for(let k=0;k<7;k++){let aa=a+1+k*(b-a-2)/6;let z=point(313,aa),w=point(317,aa);l(...z,...w,C.light,.55);}
 for(let k=0;k<5;k++){let rad=261+k*9;let z=point(rad,a+.6),w=point(rad+5,a+2.3);l(...z,...w,C.gold,.35)}
}
for(let i=0;i<16;i++){
 const a=i*22.5+2.7,b=(i+1)*22.5-2.7;
 annular(a,b,157,226,i%3===0?'#244746':C.block,C.gold,.85);
 annular(a+1.1,b-1.1,165,218,'none',C.gold,.45);
 for(let k=0;k<8;k++){let aa=a+2+k*(b-a-4)/7;let z=point(221,aa),w=point(226,aa);l(...z,...w,C.light,.55);}
 const m=(a+b)/2;const z=point(165,m),w=point(217,m);l(...z,...w,C.gold,.55);
 for(let k=0;k<5;k++){const z=point(170+k*9,a+1.5),w=point(175+k*9,a+4);l(...z,...w,C.gold,.35)}
}
// Four arterial avenues radiate from the plaza, bordered by individually drawn trees.
for(let rot=0;rot<360;rot+=90)g(`rotate(${rot} 600 600)`,()=>{
 p('M587 489L579 282M613 489L621 282',C.light,.9);p('M592 484L586 284M608 484L614 284',C.gold,.4);
 for(let i=0;i<11;i++){tree(568-i*.7,471-i*16,.66);tree(632+i*.7,471-i*16,.66)}
 p('M578 301H622M578 297H622M580 288H620M580 283H620',C.gold,.7);
 for(let x=582;x<619;x+=5)l(x,289,x,296,C.gold,.5);
});
// Inner formal garden beds: leafy arabesques, not empty card slots.
for(let rot=0;rot<360;rot+=90)g(`rotate(${rot} 600 600)`,()=>{
 p('M626 485Q671 495 705 532L675 561Q654 541 626 537Z',C.gold,.8,'#274b46');
 p('M634 495Q669 506 692 532L675 548Q655 533 634 530Z',C.gold,.45);
 p('M637 510Q671 516 680 535M649 517Q644 499 638 502Q633 509 649 517M659 522Q654 506 650 510Q646 518 659 522M670 529Q678 518 681 523Q684 531 670 529',C.light,.7);
 for(let i=0;i<5;i++){const a=(i*8+17)*Math.PI/180;tree(600+125*Math.cos(a),600-125*Math.sin(a),.55)}
});
// Central civic square, engraved fountain and sixteen-spoke compass.
r(539,539,122,122,'#193e49',C.gold,.9,3);r(547,547,106,106,'none',C.gold,.5,2);
for(let a=0;a<360;a+=15){const z=point(50,a),w=point(54,a);l(...z,...w,C.gold,.65)}
c(600,600,46,C.water,C.gold,.9);c(600,600,39,'none',C.gold,.6);c(600,600,29,'none',C.gold,.6);
for(let a=0;a<360;a+=45)g(`rotate(${a} 600 600)`,()=>{p('M600 553L607 594L600 600L593 594Z',C.gold,.7,'#365862');p('M600 553V600',C.light,.7);p('M600 647L605 606L600 600L595 606Z',C.gold,.65)});
c(600,600,10,C.navy,C.gold,.8);rosette(600,600,7,C.light);
// Outer neighbourhoods: elegant separately ruled rectangular courts and gardens.
for(let rot=0;rot<360;rot+=90)g(`rotate(${rot} 600 600)`,()=>{
 const courts=[{x:276,y:297,w:79,h:61},{x:367,y:260,w:63,h:61},{x:257,y:374,w:68,h:64}];
 for(const b of courts){r(b.x,b.y,b.w,b.h,C.block,C.gold,.75,1);r(b.x+5,b.y+5,b.w-10,b.h-10,'none',C.gold,.45);r(b.x+18,b.y+15,b.w-36,b.h-30,'#244746',C.gold,.5);for(let x=b.x+9;x<b.x+b.w-7;x+=7){l(x,b.y,x,b.y+5,C.gold,.5);l(x,b.y+b.h-5,x,b.y+b.h,C.gold,.5)}for(let y=b.y+9;y<b.y+b.h-6;y+=7){l(b.x,y,b.x+5,y,C.gold,.5);l(b.x+b.w-5,y,b.x+b.w,y,C.gold,.5)}}
 p('M290 464C251 431 232 381 242 331C252 282 290 254 338 241C377 231 423 234 462 258',C.gold,.7);
 p('M283 467C244 430 225 381 236 329C246 278 286 249 336 235C377 224 424 228 465 252',C.gold,.45);
 for(let i=0;i<8;i++){tree(273+i*16,271-(i/7)*16,.7)}
 for(let i=0;i<7;i++){tree(259-i*1.5,300+i*18,.6)}
});
// Four symmetrical engraved cartographic flourishes and small compass roses.
for(let rot=0;rot<360;rot+=90)g(`rotate(${rot} 600 600)`,()=>{
 p('M426 208C467 188 513 196 531 216C507 214 504 229 485 232C468 234 458 223 464 216C468 211 477 215 476 220',C.gold,.85);
 p('M774 208C733 188 687 196 669 216C693 214 696 229 715 232C732 234 742 223 736 216C732 211 723 215 724 220',C.gold,.85);
 p('M431 212Q478 202 506 215M769 212Q722 202 694 215',C.light,.5);
 leaf(443,211,-45,.6);leaf(757,211,45,.6);
 rosette(600,204,11,C.gold);
});
r(4,4,1192,1192,'none',C.ink,1.2,4);
out.push('</svg>');
const file=path.join(__dirname,'../public/games/evon-town-2d/engraved-map.svg');
fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,out.join('\n')+'\n');
console.log(JSON.stringify({file,bytes:fs.statSync(file).size,paths:out.filter(s=>s.startsWith('<path ')).length,strokes:out.filter(s=>/^<(path|line|circle|rect|ellipse) /.test(s)).length}));
