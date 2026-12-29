// Four original pen portraits, authored as individual vector contours and hatching.
const fs=require('node:fs'),path=require('node:path');
const out=path.join(__dirname,'../public/games/evon-town-2d');fs.mkdirSync(out,{recursive:true});
const palettes=[['#b55e58','#f1d7bc','#253548','#294b63'],['#38749a','#dec3a5','#332b28','#d8bd79'],['#b39a51','#ab7961','#292522','#ded4b7'],['#3c806e','#ebc4ab','#362c32','#9e6371']];
const hair=[
 'M33 46 Q25 24 40 17 Q54 8 66 18 Q81 19 78 43 L73 48 70 29 Q52 34 43 24 Q37 33 33 46Z',
 'M28 76 Q19 44 30 24 Q41 8 62 14 Q81 16 82 39 L87 78 72 82 70 37 Q58 34 48 24 Q36 35 35 54L39 78Z',
 'M32 43 Q25 25 39 18 Q60 8 74 24 L78 45 73 43 71 28Q52 20 38 31L36 44Z',
 'M27 72 Q20 49 28 27Q31 12 50 11Q73 9 81 30Q88 52 80 74L72 70 73 44Q59 31 48 27Q39 40 33 43L36 71Z',
];
for(let i=0;i<4;i++){
 const [bg,skin,hairColor,coat]=palettes[i];let strokes='';
 const pen=(d,color='#313034',width=.7,fill='none')=>`<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
 for(let n=0;n<24;n++)strokes+=pen(`M${5+n*4} 2L${2+n*4} 104`,'#f4deb7',.22);
 let drawing=`<rect width="108" height="108" fill="${bg}"/>${strokes}<circle cx="54" cy="47" r="37" fill="#f2e2c4" opacity=".13"/>`;
 drawing+=pen('M10 108L14 92Q18 82 40 78L67 78Q88 82 94 92L98 108Z','#26363c',.85,coat);
 if(i===1||i===3)drawing+=pen(hair[i],hairColor,.8,hairColor);
 drawing+=pen('M44 64L43 80Q53 91 65 80L64 64Z','#6e5146',.65,skin);
 drawing+=pen('M32 43Q26 39 29 53L34 57M75 43Q82 39 79 52L74 58','#735448',.6,skin);
 drawing+=pen('M33 36Q34 20 54 19Q74 20 75 37L73 58Q68 75 55 77Q40 75 34 59Z','#624e42',.75,skin);
 if(i===0||i===2)drawing+=pen(hair[i],hairColor,.8,hairColor);
 if(i===1||i===3)drawing+=pen('M33 42Q36 27 48 24Q59 34 74 36L72 27 60 17 40 21Z',hairColor,.65,hairColor);
 drawing+=pen('M37 44Q42 41 47 43M60 43Q66 40 71 44','#493934',.85);
 drawing+=pen('M38 48Q42 46 46 48M61 48Q65 46 69 48','#302c2c',.7);
 drawing+='<circle cx="42.5" cy="48" r="1.15" fill="#263337"/><circle cx="65" cy="48" r="1.15" fill="#263337"/>';
 drawing+=pen('M54 47L51 58Q54 60 58 58M47 66Q54 69 62 65','#875b50',.6);
 drawing+=pen('M47 64Q53 62 60 64M47 70Q54 73 61 69','#ab7761',.35);
 drawing+=pen('M42 79L53 91 39 97 31 83M66 79L54 91 69 96 77 83M54 92L54 108','#f0dfbb',.75);
 for(let j=0;j<10;j++)drawing+=pen(`M${19+j*2} ${91+j%3}l-3 15M${77+j*1.5} ${92+j%3}l3 14`,'#f2dfb8',.25);
 for(let j=0;j<8;j++)drawing+=pen(`M${36+j*1.4} ${24+j%2}q-3 5 -4 13`,i%2?'#b3997e':'#b9b5a6',.3);
 if(i===2)drawing+=pen('M34 47h17v8H35ZM58 47h16v8H58ZM51 49h7','#574e39',.75);
 fs.writeFileSync(path.join(out,`player-${i+1}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">${drawing}</svg>`);
}
console.log('Four authored fine-line portrait SVGs written');
