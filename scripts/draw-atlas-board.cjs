/* Original EVONCHAT cartographic board. Each contour is authored below as a pen path;
   no raster assets, text, generated-image fragments, or external resources. */
const fs=require('node:fs'),path=require('node:path');
const output=path.resolve(__dirname,'../public/games/evon-town-2d/atlas-map.svg');
const a=[];
const C={navy:'#102E40',deep:'#0A2232',ink:'#294D53',cream:'#F4F1DE',sage:'#E4EDDE',gold:'#D8BC78',muted:'#62858A',water:'#214B5B',jade:'#308772',blue:'#35749A',red:'#B75F4D',yellow:'#D4AF55'};
const pen=(d,color=C.gold,w=1,fill='none',extra='')=>a.push(`<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`);
const line=(x,y,X,Y,c=C.gold,w=1)=>pen(`M${x} ${y}L${X} ${Y}`,c,w);
const rect=(x,y,w,h,fill,stroke=C.gold,sw=1,extra='')=>a.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`);
const circle=(x,y,r,fill='none',stroke=C.gold,w=1)=>a.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`);
const group=t=>a.push(`<g transform="${t}">`),end=()=>a.push('</g>');

// Letterpress-style paper, midnight enamel and very fine ruled edging.
a.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" role="img" aria-label="幼線城市金融棋盤">');
rect(0,0,1200,1200,C.deep,'none',0);
rect(10,10,1180,1180,C.cream,C.gold,1.2);
rect(16,16,1168,1168,'none',C.ink,.65);
rect(160,160,880,880,C.navy,C.gold,1.2);
rect(171,171,858,858,'none',C.gold,.75);
rect(178,178,844,844,'none',C.muted,.65);

function hatch(x,y,w,h,gap=4,color=C.ink){for(let k=0;k<=w+h;k+=gap){let sx=x+Math.max(0,k-h),sy=y+Math.min(k,h),ex=x+Math.min(k,w),ey=y+Math.max(0,k-w);line(sx,sy,ex,ey,color,.48)}}
function bank(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);pen('M-35 17H35L31 22H-31Z',C.ink,.9,C.cream);pen('M-34-12L0-31L34-12ZM-29-11H29V-6H-29Z',C.ink,1,C.cream);pen('M-25-14L0-26L25-14Z',C.ink,.65);for(let i=-25;i<=25;i+=10){rect(i,-5,5,22,C.cream,C.ink,.75);line(i+1.8,-4,i+1.8,16,C.ink,.5);line(i+3.5,-4,i+3.5,16,C.ink,.45);line(i-1,-6,i+6,-6,C.ink,.7);line(i-1,17,i+6,17,C.ink,.7)}line(-31,24,31,24,C.ink,.6);line(-27,27,27,27,C.ink,.6);circle(0,-18,3,'none',C.ink,.6);end()}
function dome(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);pen('M-34 23H34V17H29V-1H17V-7H12C12-22-12-22-12-7H-17V-1H-29V17H-34Z',C.ink,1,C.cream);pen('M-11-8Q-11-19 0-23Q11-19 11-8M-6-8Q-7-19 0-23Q7-19 6-8M0-8V-24M-13-7H13M-9-3H9M-18 17H18',C.ink,.7);pen('M-2-24V-29H2V-24M0-29V-33',C.ink,.7);for(let i=-25;i<=25;i+=6){if(Math.abs(i)<10)continue;rect(i,3,3,11,'none',C.ink,.55)}for(let i=-9;i<=9;i+=6){pen(`M${i} 17V7Q${i+2} 3 ${i+4} 7V17`,C.ink,.65)}line(-30,26,30,26,C.ink,.7);end()}
function tower(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);pen('M-20 28H20V23H12V-8H9V-18H7L0-31L-7-18H-9V-8H-12V23H-20Z',C.ink,1,C.cream);pen('M-12-7H12M-9-18H9M-7-20H7M-8 4H8M-8 19H8M-15 25H15',C.ink,.65);circle(0,-2,6,'none',C.ink,.75);pen('M0-6V-2L3 0',C.ink,.7);for(let i=-7;i<=7;i+=7){rect(i-1,9,2,6,'none',C.ink,.6)}for(let y=-14;y<=20;y+=4){line(-11,y,-8,y,C.ink,.4);line(8,y,11,y,C.ink,.4)}end()}
function bond(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);rect(-31,-22,62,43,C.cream,C.ink,.9);rect(-27,-18,54,35,'none',C.ink,.55);for(const sx of [-1,1])for(const sy of [-1,1]){pen(`M${sx*27} ${sy*9}Q${sx*18} ${sy*9} ${sx*18} ${sy*18}`,C.ink,.65)}for(let y=-10;y<7;y+=4)line(-14,y,15,y,C.ink,.6);circle(0,9,4,'none',C.ink,.6);pen('M-3 12L-5 20L0 17L5 20L3 12',C.ink,.7);end()}
function coins(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);for(let j=0;j<3;j++){let X=-20+j*19,Y=15-j*9;for(let k=0;k<3+j;k++){a.push(`<ellipse cx="${X}" cy="${Y-k*3}" rx="11" ry="4.5" fill="${C.cream}" stroke="${C.ink}" stroke-width=".65"/>`)}a.push(`<ellipse cx="${X}" cy="${Y-(2+j)*3}" rx="8" ry="2.4" fill="none" stroke="${C.ink}" stroke-width=".45"/>`)}pen('M-33 25H33',C.ink,.65);end()}
function harbour(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);pen('M-32 8H32L22 20H-22ZM-4 8V-28M-3-25L23 5H-3ZM-7-20L-27 5H-7Z',C.ink,.9,C.cream);for(let y=24;y<=30;y+=4){pen(`M-34 ${y}Q-26 ${y-4}-18 ${y}T-2 ${y}T14 ${y}T30 ${y}`,C.ink,.65)}line(-19,12,19,12,C.ink,.55);end()}
function exchange(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);pen('M-31 25V-9L-22-9V-18L-13-18V-24H13V-18H22V-9H31V25Z',C.ink,.95,C.cream);for(let X=-24;X<=24;X+=8){for(let Y=-3;Y<=16;Y+=7)rect(X-1,Y,3,4,'none',C.ink,.5)}pen('M-6 25V13H6V25M-11-18H11M-9-14H9M-34 28H34',C.ink,.65);end()}
function bridge(x,y,s=1){group(`translate(${x} ${y}) scale(${s})`);pen('M-34 17H34M-30 17V-17H-24V17M24 17V-17H30V17M-27-17Q0 10 27-17M-34-11Q-31-9-27-17M27-17Q31-9 34-11',C.ink,.9);for(let X=-21;X<=21;X+=6){let Y=-17+27*(1-(X/27)**2);line(X,Y,X,17,C.ink,.65)}for(let Y=23;Y<=29;Y+=4)pen(`M-34 ${Y}Q-25 ${Y-4}-16 ${Y}T2 ${Y}T20 ${Y}T34 ${Y}`,C.ink,.55);end()}
const motifs=[bank,dome,bond,exchange,coins,harbour,bridge,tower];
const strips=[C.red,C.blue,C.yellow,C.jade];
// All four rails are viewed from the centre. Small engraved chevrons establish rhythm.
for(let side=0;side<4;side++){group(`translate(600 600) rotate(${side*90}) translate(-600 -600)`);for(let i=0;i<8;i++){let x=160+i*110;rect(x,10,110,150,i%2?C.cream:C.sage,C.ink,.85);rect(x,143,110,17,strips[(Math.floor(i/2)+side)%4],C.ink,.65);rect(x+6,17,98,119,'none',C.ink,.45);motifs[(i+side*2)%8](x+55,74,.96);line(x+24,116,x+86,116,C.ink,.5);pen(`M${x+47} 123L${x+55} 119L${x+63} 123L${x+55} 127Z`,C.ink,.5);for(let k=0;k<3;k++)line(x+20+k*4,25,x+20+k*4,31,C.ink,.45)}end()}
// The four portraits have square, colour-coded seats, deliberately without labels.
for(const [x,y,col]of[[10,10,C.red],[1040,10,C.blue],[1040,1040,C.jade],[10,1040,C.yellow]]){rect(x,y,150,150,col,C.ink,1);rect(x+7,y+7,136,136,'none',C.cream,.65);rect(x+12,y+12,126,126,'none',C.cream,.45);for(const [sx,sy]of[[1,1],[-1,1],[1,-1],[-1,-1]]){const X=x+75+sx*64,Y=y+75+sy*64;pen(`M${X-sx*16} ${Y}H${X}V${Y-sy*16}`,C.cream,.8)}}

// Art-deco clipped-corner cartouche — architecture, not a UI card.
pen('M228 194H972L1006 228V972L972 1006H228L194 972V228Z',C.gold,1.1);
pen('M237 203H963L997 237V963L963 997H237L203 963V237Z',C.gold,.5);
for(let side=0;side<4;side++){group(`translate(600 600) rotate(${side*90}) translate(-600 -600)`);pen('M442 194L458 184H742L758 194M478 190H722M520 184L532 178H668L680 184',C.gold,.7);for(let x=470;x<=730;x+=13)line(x,185,x+4,190,C.muted,.45);end()}

// A hand-plotted canal curves through the city; contour lines suggest copperplate waves.
const canal='M214 309C361 333 310 437 382 480C424 505 456 492 463 538C471 589 411 628 431 677C457 743 556 719 577 787C596 848 534 916 590 994';
pen(canal,C.water,68);pen(canal,C.gold,69);pen(canal,C.water,66);
for(let offset=-24;offset<=24;offset+=8){group(`translate(${offset*.45} ${offset*.4})`);pen(canal,C.muted,.5);end()}
// Double-ruled avenues delineate the eight districts without imitating a chart.
const streets=[['M253 274H943V930H673',4],['M253 918V407',4],['M307 248V306M307 372V932',2],['M388 236V452M388 532V931',2],['M485 239V474M485 597V699M485 769V949',2],['M597 234V510M597 690V955',3],['M709 235V951',2],['M827 235V947',2],['M245 362H292M359 362H951',3],['M243 455H346M429 455H949',2],['M243 748H441M503 748H948',2],['M241 846H530M610 846H946',3],['M650 570H947M650 641H947',2]];
for(const[d,w]of streets){pen(d,C.deep,w+5);pen(d,C.gold,.75);}

// Roof plans: individually ruled outlines, central courts, narrow hatching and skylights.
function block(x,y,w,h,style=0){const ink=style%3===0?'#90A795':C.gold;rect(x,y,w,h,C.deep,ink,.75);rect(x+4,y+4,w-8,h-8,'none',ink,.45);if(style%4===0){rect(x+w*.3,y+h*.28,w*.4,h*.44,C.navy,ink,.6);line(x+5,y+5,x+w*.3,y+h*.28,ink,.5);line(x+w-5,y+5,x+w*.7,y+h*.28,ink,.5);line(x+5,y+h-5,x+w*.3,y+h*.72,ink,.5);line(x+w-5,y+h-5,x+w*.7,y+h*.72,ink,.5)}else if(style%4===1){for(let X=x+9;X<x+w-7;X+=6)line(X,y+7,X,y+h-7,ink,.42)}else if(style%4===2){for(let Y=y+9;Y<y+h-7;Y+=7)line(x+7,Y,x+w-7,Y,ink,.42);rect(x+w*.4,y+h*.25,w*.2,h*.5,C.deep,ink,.5)}else{line(x+w/2,y+4,x+w/2,y+h-4,ink,.55);for(let Y=y+10;Y<y+h-5;Y+=8){line(x+4,Y,x+w/2,Y-5,ink,.4);line(x+w-4,Y,x+w/2,Y-5,ink,.4)}}}
const plots=[
 [321,285,52,60,0],[404,286,65,28,1],[404,323,65,22,2],[503,287,76,58,0],[615,285,76,26,1],[615,320,76,25,2],[726,287,83,58,0],[843,287,82,23,3],[843,320,82,25,1],
 [323,386,49,43,2],[406,382,62,27,0],[406,417,62,22,1],[503,381,76,57,3],[617,382,74,23,2],[617,414,74,25,1],[728,380,80,58,0],[846,381,76,25,2],[846,414,76,25,3],
 [253,476,36,62,1],[253,550,36,53,2],[253,618,36,51,3],[253,680,36,50,0],[322,478,46,35,0],[322,527,46,58,1],[322,597,46,58,2],[322,667,46,63,0],
 [739,475,68,32,1],[739,519,68,32,2],[845,477,77,30,0],[845,518,77,33,1],[730,585,78,39,0],[844,584,79,40,1],[730,659,78,70,3],[844,659,78,31,0],[844,701,78,28,2],
 [270,768,22,61,1],[321,765,52,27,0],[321,803,52,26,1],[406,766,42,25,1],[406,803,42,26,2],[616,767,74,61,0],[728,768,80,28,1],[728,807,80,21,2],[845,767,78,61,0],
 [270,864,21,45,2],[322,865,51,45,3],[404,866,65,44,0],[501,868,31,24,1],[501,901,30,29,2],[619,865,72,44,1],[727,865,81,44,0],[844,865,80,44,3],
 [323,938,49,24,1],[406,936,62,26,2],[619,938,72,24,1],[728,938,80,24,2],[844,938,79,24,0],
 [322,237,52,22,2],[406,237,63,22,1],[503,237,76,22,2],[618,237,73,22,1],[728,237,80,22,3],[845,237,78,22,2]
];for(const b of plots)block(...b);

// Garden quadrangles with clipped hedges, stepped pools and individually drawn trees.
function tree(x,y,r=4){circle(x,y,r,'none','#8DA895',.55);pen(`M${x-r*.65} ${y+1}Q${x-2} ${y-r} ${x+r*.6} ${y-1}M${x} ${y-r+1}V${y+r-1}`,C.muted,.4)}
for(let X=246;X<958;X+=17){tree(X,222,3);tree(X,978,3)}
for(let Y=250;Y<960;Y+=18){if(Y<298||Y>354)tree(220,Y,3);tree(978,Y,3)}
for(let Y=485;Y<730;Y+=18){tree(408,Y,3.3)}
for(let Y=480;Y<730;Y+=17)tree(697,Y,3);
for(let X=620;X<690;X+=14){tree(X,470,3);tree(X,736,3)}

// Central civic plaza: a plan-drawn octagon, fine stonework and domed financial hall.
const oct=(x,y,r)=>{const q=.41421356*r;return`M${x-q} ${y-r}H${x+q}L${x+r} ${y-q}V${y+q}L${x+q} ${y+r}H${x-q}L${x-r} ${y+q}V${y-q}Z`};
pen(oct(587,600,101),C.gold,1,C.deep);pen(oct(587,600,91),C.gold,.65);pen(oct(587,600,82),C.muted,.55);
for(let i=0;i<32;i++){let t=i*Math.PI/16;let X=587+96*Math.cos(t),Y=600+96*Math.sin(t);let xx=587+89*Math.cos(t),yy=600+89*Math.sin(t);if(Math.abs(Math.cos(t))+.414*Math.abs(Math.sin(t))<1.2)line(X,Y,xx,yy,C.gold,.5)}
rect(534,552,106,96,C.navy,C.gold,.8);rect(541,559,92,82,'none',C.gold,.55);rect(548,567,78,66,C.deep,C.gold,.55);circle(587,600,29,C.navy,C.gold,.9);circle(587,600,23,'none',C.gold,.6);circle(587,600,12,'none',C.gold,.5);
for(let i=0;i<16;i++){let t=i*Math.PI/8;line(587+13*Math.cos(t),600+13*Math.sin(t),587+27*Math.cos(t),600+27*Math.sin(t),C.gold,.45)}
for(let X=551;X<626;X+=9){rect(X,550,4,8,C.deep,C.gold,.5);rect(X,642,4,8,C.deep,C.gold,.5)}for(let Y=569;Y<634;Y+=10){rect(532,Y,8,4,C.deep,C.gold,.5);rect(634,Y,8,4,C.deep,C.gold,.5)}
for(let d=0;d<4;d++){group(`translate(587 600) rotate(${d*90}) translate(-587 -600)`);pen('M574 515H600M571 520H603M568 525H606M564 531H610M561 537H613',C.gold,.5);end()}

// Three stone crossings, drawn as decks, balustrades and small abutments.
for(const[x,y,rot]of[[351,410,-25],[458,624,21],[556,846,-15]]){group(`translate(${x} ${y}) rotate(${rot})`);rect(-43,-9,86,18,C.cream,C.ink,.8);for(let X=-39;X<=39;X+=6){line(X,-9,X,-5,C.ink,.55);line(X,5,X,9,C.ink,.55)}line(-42,-4,42,-4,C.ink,.5);line(-42,4,42,4,C.ink,.5);for(const X of[-45,39]){rect(X,-13,6,26,C.gold,C.ink,.65)}end()}

// Small mooring quays and boats keep the water a real map rather than an abstract shape.
for(const[x,y,rot]of[[355,474,-30],[438,688,20],[568,901,-10]]){group(`translate(${x} ${y}) rotate(${rot})`);pen('M-6-13Q7-8 7 0Q7 10-6 15Q-12 1-6-13Z',C.gold,.6,C.water);line(-5,-8,-5,9,C.gold,.45);line(-9,0,4,0,C.gold,.45);end()}
// Dotted masonry along streets, carved corner sunbursts and measured hatch shading.
for(let X=252;X<948;X+=12){line(X,270,X+3,270,C.muted,.5);line(X,934,X+3,934,C.muted,.5)}
for(let s=0;s<4;s++){group(`translate(600 600) rotate(${s*90}) translate(-600 -600)`);for(let j=0;j<9;j++){let t=j*Math.PI/16;line(213,213,213+29*Math.cos(t),213+29*Math.sin(t),C.gold,.6)}circle(213,213,5,C.navy,C.gold,.7);pen('M247 197H282M197 247V282',C.gold,.55);end()}
a.push('</svg>');
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,a.join('\n'));
console.log(JSON.stringify({output,bytes:fs.statSync(output).size,penPaths:a.filter(x=>x.startsWith('<path')).length,rectangles:a.filter(x=>x.startsWith('<rect')).length,circles:a.filter(x=>x.startsWith('<circle')).length}));
