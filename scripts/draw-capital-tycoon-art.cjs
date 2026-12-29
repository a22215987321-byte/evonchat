/* CAPITAL TYCOON — original layered pen illustrations.
 * Every contour, fill, architectural detail and hatch is authored here.
 * No generated-image fragments, raster patches, external assets or SVG text.
 */
const fs = require('node:fs');
const path = require('node:path');
const output = path.resolve(__dirname, '../public/games/capital-tycoon');
fs.mkdirSync(output, { recursive: true });
const C = { navy:'#0b233b', ink:'#203b50', paper:'#f6f1e4', gold:'#e3bf73', pale:'#fff1c7', darkGold:'#9a7140', red:'#a34c43', blue:'#426e91', green:'#38786c' };
const defs = `<defs>
<linearGradient id="stone" x1="0" y1="0" x2="0.95" y2="1"><stop stop-color="#fff9e7"/><stop offset=".45" stop-color="#e9dfc9"/><stop offset="1" stop-color="#a79b83"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#fff3bf"/><stop offset=".27" stop-color="#d8a748"/><stop offset=".5" stop-color="#f4d88c"/><stop offset=".72" stop-color="#b98638"/><stop offset="1" stop-color="#f1ce74"/></linearGradient>
<linearGradient id="navy" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#234e67"/><stop offset=".5" stop-color="#0b283e"/><stop offset="1" stop-color="#061728"/></linearGradient>
<linearGradient id="blue" x1="0" y1="0" x2="0.7" y2="1"><stop stop-color="#7da6b7"/><stop offset="1" stop-color="#1f506e"/></linearGradient>
<linearGradient id="ruby" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e78865"/><stop offset=".5" stop-color="#a64d42"/><stop offset="1" stop-color="#642f35"/></linearGradient>
<linearGradient id="jade" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#90bca3"/><stop offset=".5" stop-color="#34796b"/><stop offset="1" stop-color="#15473e"/></linearGradient>
<linearGradient id="water" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#7babb3"/><stop offset=".45" stop-color="#35657a"/><stop offset="1" stop-color="#112e4a"/></linearGradient>
<linearGradient id="fire" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="#ffe8a3"/><stop offset=".42" stop-color="#df9b4f"/><stop offset="1" stop-color="#a44835"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#48768b"/><stop offset="1" stop-color="#071c30"/></radialGradient>
</defs>`;
function drawing(width, height, label) {
 const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${defs}`];
 const pen = (d, fill='none', stroke=C.ink, sw=.7, extra='') => parts.push(`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`);
 const rect = (x,y,w,h,fill='none',stroke=C.ink,sw=.7,extra='') => parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`);
 const circle = (x,y,r,fill='none',stroke=C.ink,sw=.7,extra='') => parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`);
 const ellipse = (x,y,rx,ry,fill='none',stroke=C.ink,sw=.7,extra='') => parts.push(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`);
 const line = (x,y,X,Y,stroke=C.ink,sw=.7,extra='') => pen(`M${x} ${y}L${X} ${Y}`,'none',stroke,sw,extra);
 const group = t=>parts.push(`<g transform="${t}">`), end=()=>parts.push('</g>');
 return {parts,pen,rect,circle,ellipse,line,group,end,save:name=>{parts.push('</svg>');fs.writeFileSync(path.join(output,`${name}.svg`),parts.join('\n'))}};
}
function coin(d,x,y,r=15, tilt=0){const{pen,ellipse,line,group,end}=d;group(`translate(${x} ${y}) rotate(${tilt})`);ellipse(0,2,r,r*.91,'#a77b39','#806038',.7);ellipse(0,0,r,r*.91,'url(#gold)','#7e663d',.7);ellipse(0,0,r-2.3,(r-2.3)*.91,'none','#fff0b4',.55);ellipse(0,0,r-3.4,(r-3.4)*.91,'none','#aa803c',.4);for(let i=0;i<24;i++){const a=i*Math.PI/12;line(Math.cos(a)*(r-1.2),Math.sin(a)*(r-1.2)*.91,Math.cos(a)*(r-.25),Math.sin(a)*(r-.25)*.91,'#806038',.4)}pen(`M0 ${-r*.49}L${r*.32} 0 0 ${r*.49} ${-r*.32} 0Z`,'#bb873c','#7f632f',.55);pen(`M0 ${-r*.39}L${r*.23} 0 0 ${r*.39} ${-r*.23} 0Z`,'#f9df8b','#fae8aa',.4);end()}
function coinStack(d,x,y,n=4,r=14){for(let i=0;i<n;i++){d.ellipse(x,y-i*3.7,r,r*.32,'url(#gold)','#896638',.6);d.pen(`M${x-r} ${y-i*3.7}v3.2M${x+r} ${y-i*3.7}v3.2`,'none','#896638',.45)}d.ellipse(x,y-(n-1)*3.7,r-3,r*.21,'none','#8d6833',.55)}
function ground(d){d.ellipse(80,98,66,4.5,'#203b50','none',0,'opacity=".10"');d.line(11,101,149,101,'#b8a482',.5)}
function column(d,x,y,h,w=9){const{rect,line,pen}=d;rect(x,y,w,h,'url(#stone)','#695e4b',.6);rect(x+.9,y+.8,w*.25,h-1.6,'#fff5da','none',0);for(let a=2.7;a<w-1;a+=2.1)line(x+a,y+1,x+a,y+h-1,'#94836a',.4);rect(x-2,y-3,w+4,3,'#eee2c7','#70614c',.6);pen(`M${x-2} ${y-3}q${w/2+2} 5 ${w+4} 0`,'none','#807158',.4);rect(x-1.5,y+h,w+3,3.2,'url(#stone)','#70614c',.6)}
function temple(d,{x=80,y=58,scale=1,accent=C.red,kind='fed'}={}){
 const{pen,rect,line,circle,group,end}=d;group(`translate(${x} ${y}) scale(${scale})`);
 pen('M-61 31H61L68 35H-68Z','#bba889','#77644a',.7);rect(-64,35,128,4,'url(#stone)','#77644a',.6);rect(-59,29,118,5,'#eee3c9','#77644a',.6);
 rect(-52,-5,104,34,'#67747a','#554f45',.7);rect(-48,-1,96,28,'#d5c5a5','none');
 for(let i=-43;i<=43;i+=17.2)column(d,i-4,-2,28,8);
 rect(-54,-12,108,8,'url(#stone)','#77644a',.7);line(-51,-9,51,-9,'#b7a37e',.6);
 pen('M-62-13L0-45 62-13Z','url(#stone)','#665b4a',.9);pen('M-47-17L0-39 47-17Z',accent,'#a89065',.6);pen('M-35-18L0-34 35-18Z','none','#e7d8ad',.45);
 circle(0,-24,4.7,'url(#gold)','#78613e',.5);pen('M-2-24h4M0-26v4','none','#7a5e31',.6);
 rect(-57,-14,114,3,'#f6e9cb','#817152',.45);
 for(let i=-50;i<50;i+=5)rect(i,-6.7,2.2,2.5,'#9c896a','none',0);
 pen('M-12 28V9Q0-1 12 9V28Z','#28434d','#76654b',.6);pen('M-8 28V10Q0 3 8 10V28','none','#eadcb5',.5);
 line(0,8,0,28,'#aa9870',.4);
 if(kind==='fed'){pen('M41-34V-57','none','#685d43',.7);pen('M42-57Q50-61 60-56L58-44Q49-49 42-45Z',accent,'#7c483e',.5);for(let k=0;k<3;k++)pen(`M43 ${-54+k*3}q7-3 15 0`,'none','#e7bea2',.4)}
 end();
}
function capitol(d,x=80,y=57,scale=1){const{pen,rect,line,ellipse,group,end}=d;group(`translate(${x} ${y}) scale(${scale})`);
 rect(-65,34,130,5,'url(#stone)','#77674c',.7);rect(-61,29,122,5,'#e9ddc1','#77674c',.55);
 rect(-55,-1,110,30,'url(#stone)','#77674c',.7);rect(-61,-5,122,4,'#e7d7b7','#77674c',.55);
 for(let i=-52;i<=50;i+=9){if(Math.abs(i)<17)continue;pen(`M${i} 25V5q2.5-5 5 0V25Z`,'#546c7a','#867553',.45);line(i+2.5,4,i+2.5,24,'#d9ceb2',.4)}
 rect(-23,-10,46,40,'#e5d7b7','#73664f',.6);for(let i=-17;i<=17;i+=8.5)column(d,i-3,2,25,6);
 rect(-25,-13,50,5,'url(#stone)','#73664f',.55);rect(-20,-20,40,7,'#b9af94','#73664f',.55);
 pen('M-22-21Q-21-46 0-48Q21-46 22-21Z','url(#blue)','#6a644c',.7);
 for(let i=-16;i<=16;i+=8)pen(`M${i} -22Q${i*.8} -44 0-48`,'none','#c5d3c2',.55);
 ellipse(0,-21,22,3,'#e6d9b9','#75654c',.5);rect(-5,-53,10,6,'url(#stone)','#77674c',.55);pen('M-6-54L0-59 6-54Z','url(#gold)','#77674c',.5);line(0,-59,0,-64,'#b9934e',.6);
 pen('M-10 30V14Q0 5 10 14V30Z','#21435b','#73664f',.6);line(0,12,0,29,'#c1af82',.45);end()}
function exchange(d,x=80,y=59,scale=1){const{pen,rect,line,group,end}=d;group(`translate(${x} ${y}) scale(${scale})`);
 pen('M-55 35H55L60 40H-60Z','url(#stone)','#80704e',.7);
 pen('M-47 34V-12H-35V-23H-22V-36H22V-23H35V-12H47V34Z','url(#stone)','#75654d',.8);
 rect(-18,-31,36,64,'url(#jade)','#716248',.6);rect(-11,-25,22,8,'#b5cbb1','#716248',.4);
 for(let xx=-40;xx<=40;xx+=10){if(Math.abs(xx)<20)continue;for(let yy=-5;yy<=25;yy+=9){rect(xx-2.8,yy,5.6,6.5,'#325b59','#827352',.4);line(xx-2,yy+1,xx+2,yy+1,'#bbd3ba',.35)}}
 for(let yy=-11;yy<=23;yy+=8){rect(-11,yy,22,4,'#a5c4b3','#294e4c',.35);line(-10,yy+3,10,yy+3,'#e4dda9',.35)}
 pen('M-7 35V23H7V35Z','#182f3b','#81704a',.5);for(let k=0;k<5;k++){line(-45,-9+k*9,-45,31,'#f4e7c3',.45);line(45,-9+k*9,45,31,'#9f8a60',.35)}
 pen('M-22-37H22M-35-24H35M-47-13H47','none','#fff0c8',.75);end()}
function certificate(d,x=80,y=53,scale=1,policy=false){const{pen,rect,line,circle,group,end}=d;group(`translate(${x} ${y}) rotate(-7) scale(${scale})`);
 pen('M-46-36H45V32H-46Z','#c1b6a0','none',0,'opacity=".25"');rect(-50,-40,94,69,'url(#stone)','#8e7953',.8);rect(-45,-35,84,59,'#faf5e7',policy?'#315f7c':'#9b8048',.7);rect(-42,-32,78,53,'none',policy?'#79a0af':'#cebd8d',.4);
 for(const sx of [-1,1])for(const sy of [-1,1]){const X=sx<0?-42:36,Y=sy<0?-32:21;pen(`M${X} ${Y-sy*9}q${-sx*9} 0 ${-sx*9} ${sy*9}M${X-sx*4} ${Y}q0 ${-sy*5} ${sx*4} ${-sy*5}`,'none',policy?'#517b92':'#a18c58',.45)}
 pen('M-25-18H20M-29-9H24M-30-2H25M-30 5H7','none',policy?'#557c90':'#807655',.7);
 for(let j=0;j<3;j++)line(-30,10+j*3,-7,10+j*3,'#b6aa89',.4);
 if(policy){circle(-3,-26,4,'url(#blue)','#425f70',.45);pen('M-5-26l2 2 3-4','none','#e6dda9',.6)}
 pen('M18 17L10 41 23 34 29 44 34 17Z',policy?'#5d88a0':'#a94c43','#704435',.6);
 circle(24,16,11,'url(#gold)','#8d6c39',.6);circle(24,16,8,'none','#fff1bd',.6);circle(24,16,6.2,'none','#a7833c',.4);pen('M24 11l2 3 3 1-3 2v4l-3-2-3 1 1-4-2-2 4-1Z','#ba8b3e','#9d7534',.35);end()}
function swan(d,x=80,y=56,scale=1){const{pen,ellipse,group,end}=d;group(`translate(${x} ${y}) scale(${scale})`);
 for(let k=0;k<4;k++)ellipse(0,33+k*3,49+k*5,6+k*2,'none',k%2?'#9a8653':'#d3b56d',.55);
 pen('M-52 28Q-30 13-10 14Q5 11 11 5Q19-3 14-14Q12-21 4-20Q-3-20-4-13Q-8-11-13-15Q-15-33 3-37Q24-40 31-24Q43-1 18 15Q39 16 49 27Q18 39-8 37Q-35 35-52 28Z','#0a1c2b','#6c7b75',.75);
 pen('M-46 28Q-19 3 14 22Q-3 12-19 24Q-6 17 11 27Q-15 19-32 30Z','#253f49','#a4b0a0',.55);
 pen('M-40 28Q-20 15-3 22M-31 30Q-15 21 6 27M-10 32Q3 28 19 29','none','#68858a',.5);
 pen('M-12-17L-22-15-13-11Z','url(#gold)','#8e7542',.45);ellipse(-6,-19,1.5,1.8,'#f6df9b','none',0);pen('M15-29Q31-20 23-4','none','#6b8790',.55);end()}

// Eleven property/institution illustrations, intentionally readable at small scale.
for(const name of ['fed','govt','exchange','broker','stamp','bond','ipo','margin','bank','swan','policy']){
 const d=drawing(160,110,name);ground(d);
 if(name==='fed')temple(d,{scale:.91});
 if(name==='bank')temple(d,{scale:.91,accent:'#426c67',kind:'bank'});
 if(name==='govt')capitol(d,80,61,.9);
 if(name==='exchange')exchange(d,80,57,.96);
 if(name==='bond'||name==='policy')certificate(d,79,54,.96,name==='policy');
 if(name==='swan')swan(d,80,52,.91);
 if(name==='broker'){
  d.group('translate(0 0)');d.rect(24,18,85,63,'url(#stone)','#7f7259',.75);d.rect(29,23,75,53,'#f8f3e6','#aa9670',.4);
  for(let y=31;y<=66;y+=9)d.line(34,y,99,y,'#c8c2aa',.35);for(let x=36;x<=96;x+=12)d.line(x,28,x,71,'#d5ceb8',.3);
  d.pen('M35 61L48 52 57 57 69 40 79 45 95 29','none','#487a69',2);d.pen('M85 29H95V39','none','#487a69',1.5);d.end();
  coinStack(d,110,92,5,17);coin(d,131,74,15,-15);d.pen('M38 85H77L82 91H32Z','url(#stone)','#8c7851',.65);d.rect(51,81,14,5,'#b29f78','#8c7851',.5);
 }
 if(name==='stamp'){
  certificate(d,68,51,.82,false);d.group('translate(108 60) rotate(13)');d.pen('M-13 19H17L22 27H-19Z','url(#ruby)','#6c4134',.75);d.rect(-16,14,34,7,'url(#gold)','#7d5d38',.6);
  d.pen('M-9 14Q-12 4-5-4Q0-9-3-18Q-6-28 3-30Q13-31 15-22Q18-13 8-5Q5 5 11 14Z','url(#ruby)','#6b3933',.8);d.pen('M1-25Q9-27 10-21M-3 11H9','none','#edb29c',.7);d.end();
 }
 if(name==='ipo'){
  d.pen('M24 86V35M24 86H138','none','#8e9b94',.65);for(let y=43;y<=75;y+=16)d.line(24,y,133,y,'#c6c9b6',.4);
  coinStack(d,44,91,3,17);coinStack(d,83,91,7,17);coinStack(d,122,91,11,17);
  d.pen('M25 54L60 34 81 39 121 14','none','#2e6e60',5);d.pen('M106 15L125 11 121 30Z','url(#jade)','#34634c',.65);d.pen('M26 52L59 32 81 37 119 13','none','#a0c8a4',.65);
 }
 if(name==='margin'){
  certificate(d,57,65,.56,false);d.rect(72,90,63,6,'url(#stone)','#89724f',.65);d.pen('M83 89L92 81H116L124 89Z','url(#gold)','#89724f',.6);
  d.pen('M101 81V23M74 35Q103 22 133 35','none','#8d6d36',3);d.pen('M101 81V23M74 34Q103 21 133 34','none','#f0d690',.7);d.circle(102,22,5,'url(#gold)','#80613b',.6);
  d.pen('M75 34L63 66H87ZM129 34L116 65H142Z','none','#947644',.7);d.pen('M60 66Q75 81 90 66ZM113 65Q129 80 145 65Z','url(#gold)','#7d603c',.65);coinStack(d,128,62,3,8);
 }
 d.save(name);
}

function backdrop(d,scheme='navy'){
 const{rect,pen,line,circle}=d;rect(0,0,600,340,scheme==='warm'?'#392d31':'url(#glow)','none');
 for(let i=0;i<25;i++){const x=17+i*24;line(x,20,x-30,320,scheme==='warm'?'#8c6451':'#456778',.45,'opacity=".25"')}
 rect(16,16,568,308,'none','#c8aa67',.7);rect(21,21,558,298,'none','#6e7a70',.35);
 for(const [x,y,sx,sy]of[[16,16,1,1],[584,16,-1,1],[16,324,1,-1],[584,324,-1,-1]]){pen(`M${x} ${y+sy*25}V${y}H${x+sx*25}M${x+sx*5} ${y+sy*17}V${y+sy*5}H${x+sx*17}`,'none','#e3c780',1);circle(x+sx*10,y+sy*10,2,'#b59a5c','none')}
}
function skyline(d,{y=210,opacity=.5}={}){
 d.parts.push(`<g opacity="${opacity}">`);
 const buildings=[[28,31,78],[63,25,111],[92,34,91],[131,23,146],[159,39,102],[203,28,128],[236,23,82],[265,33,112],[305,22,146],[331,37,103],[373,22,87],[400,34,131],[439,26,104],[470,37,83],[512,24,123],[542,30,93]];
 for(const[x,w,h]of buildings){d.rect(x,y-h,w,h,'#112b3c','#738777',.6);d.line(x+4,y-h+3,x+w-4,y-h+3,'#acb894',.4);for(let xx=x+6;xx<x+w-4;xx+=7)for(let yy=y-h+10;yy<y-5;yy+=10)d.rect(xx,yy,2.5,4,'#91a68c','none',0,'opacity=".4"')}
 d.parts.push('</g>');
}
// A wave engulfs the financial district, with lightning and fine curling crests.
{
 const d=drawing(600,340,'金融海嘯插畫');backdrop(d);skyline(d,{y:226,opacity:.45});
 d.pen('M44 93Q114 47 187 84T334 64T557 93','none','#5a7a89',.8);
 d.pen('M162 38L139 86 158 82 130 130 145 96 127 101Z','#d3c291','#e6d9ae',.6);
 d.pen('M443 36L423 76 443 71 414 119 428 83 411 88Z','#a7bec0','#d6dfd4',.55);
 d.group('translate(150 87) scale(2.1)');temple(d,{x:0,y:40,scale:1,accent:'#416776',kind:'bank'});d.end();
 d.pen('M-10 287Q66 229 156 253Q215 267 264 236Q328 195 342 147Q361 100 416 111Q453 118 451 154Q442 178 419 164Q440 164 434 144Q426 126 404 142Q389 158 406 186Q426 211 469 208Q543 199 610 253V351H-10Z','url(#water)','#9ab7b8',1);
 d.pen('M-10 296Q72 241 158 267Q233 288 289 239Q340 195 353 149Q369 116 404 118Q440 119 441 148Q432 128 410 132Q378 140 393 176Q413 223 475 223Q549 216 610 266','none','#d8dfce',1.3);
 for(let j=0;j<12;j++){let y=247+j*6;d.pen(`M${-30+j*3} ${y+20}Q68 ${y-13} 136 ${y+7}T274 ${y-4}Q351 ${y-60} 406 ${y-13}T610 ${y+3}`,'none',j%3===0?'#adc6c3':'#6e9da9',.55)}
 for(let j=0;j<18;j++){const x=329+j*5,y=142-Math.sin(j/5)*18;d.pen(`M${x} ${y}q-4-10 3-13`,'none','#d0ded3',.65)}
 coin(d,502,280,23,-15);coin(d,547,294,18,30);d.pen('M62 284l14-5M78 290l7-4M443 238l8 2M455 246l13-2','none','#d6dabd',1);
 d.save('crash');
}
// A blaze around ascending coin stacks: prices rising while paper value burns.
{
 const d=drawing(600,340,'惡性通脹插畫');backdrop(d,'warm');skyline(d,{y:239,opacity:.22});
 d.circle(301,159,123,'#a46942','none',0,'opacity=".12"');d.circle(301,159,99,'#cb9450','none',0,'opacity=".07"');
 const flames=[['M136 298Q90 250 130 203Q113 245 157 224Q132 184 179 153Q154 206 200 224Q215 197 209 175Q257 222 233 291Z',.7],['M250 290Q204 225 251 170Q226 206 271 189Q254 132 304 89Q294 142 329 163Q355 132 339 104Q398 143 367 214Q401 209 412 176Q440 237 385 299Z',1],['M401 300Q372 260 403 227Q403 252 430 249Q416 206 460 177Q438 226 473 245Q497 222 491 201Q534 253 498 300Z',.65]];
 for(const[p,o]of flames)d.pen(p,'url(#fire)','#d4a462',.8,`opacity="${o}"`);
 d.pen('M263 288Q241 248 281 212Q268 240 298 236Q304 195 324 180Q324 227 345 246Q370 225 368 210Q389 262 353 291Z','#f2d791','#f6e4b5',.7);
 d.group('translate(0 0)');certificate(d,132,269,.88,false);d.end();
 coinStack(d,251,298,7,38);coinStack(d,327,298,12,40);coinStack(d,405,298,16,38);
 coin(d,223,293,30,-20);coin(d,454,292,32,12);coin(d,495,312,21,-35);
 d.pen('M102 169L184 141 228 155 310 95 363 112 467 47','none','#ffe5a1',4);d.pen('M443 44L476 41 466 74Z','url(#gold)','#e9ca7f',.7);d.pen('M102 174L184 146 228 160 310 100 363 117 468 52','none','#a37b4a',.7);
 for(let j=0;j<18;j++){const x=154+(j*73)%331,y=73+(j*37)%142;d.pen(`M${x} ${y}q-3-5 2-9q6 4-2 9Z`,'#e6bd73','none',0,'opacity=".75"')}
 d.save('inflation');
}
// The exchange goes dark: severed gold network lines and an unlit trading hall.
{
 const d=drawing(600,340,'交易所宕機插畫');backdrop(d);skyline(d,{y:246,opacity:.22});
 for(let j=0;j<11;j++){const y=62+j*20;d.line(50,y,550,y,'#34556b',.4,'opacity=".55"')}
 d.group('translate(300 163) scale(2.6)');exchange(d,0,0,1);d.end();
 d.pen('M173 271H427L449 291H151Z','#081a29','#778d89',.8);d.pen('M157 291H444V299H157Z','#163346','#778d89',.7);
 // Half the trading windows have no light; tiny lit modules remain around the cut.
 for(let x=238;x<=362;x+=24){for(let y=115;y<=225;y+=22){d.rect(x,y,14,9,'#071a29','#436473',.55);if((x+y)%4===0)d.line(x+2,y+7,x+12,y+7,'#567984',.4)}}
 const nodes=[[73,79],[126,152],[66,234],[490,68],[538,147],[487,259]];
 for(let i=0;i<nodes.length;i++){const[x,y]=nodes[i],tx=i<3?192:408,ty=105+i%3*63;const mid=(x+tx)/2;d.pen(`M${x} ${y}H${mid-8}L${mid-2} ${y+6}M${mid+9} ${y+3}H${tx-10}V${ty}`,'none',i===4?'#b87764':'#bda56b',1.1);d.circle(x,y,11,'#143347','#b9a16b',.8);d.rect(x-4,y-4,8,8,'#31596c','#8caca9',.6);d.pen(`M${mid-5} ${y-5}l5-6M${mid+3} ${y-3}l6-2M${mid+2} ${y+10}l5 5`,'none','#e0b975',.75)}
 d.pen('M290 58L306 91 290 87 311 126 301 102 318 106Z','#d6ac70','#eed2a1',.7);
 d.circle(301,258,21,'#152b3a','#c4a66d',.9);d.pen('M301 241V258M289 246A17 17 0 1 0 313 246','none','#e0bc79',2.2);
 d.pen('M38 307H562','none','#c5ad77',.65);for(let j=0;j<19;j++)d.line(58+j*26,311,67+j*26,311,'#6d8c91',.5);
 d.save('outage');
}
console.log(JSON.stringify({files:fs.readdirSync(output).filter(n=>n.endsWith('.svg')),output}));
