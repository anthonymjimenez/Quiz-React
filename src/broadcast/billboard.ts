import { openingSponsor as ad } from "../content/sponsor";
import { actor, gold, headline, ink, label, orange, paper, rays, still, stripe } from "./graphics";
import { drawContestant } from "./contestants";
import { drawPimm } from "./host";
import { clamp, type Ctx, easeInOut, easeOut, light, rr, type Scene, settle } from "./paint";

export const CLOSE_AT_MS = 10500;
export const BILLBOARD_MS = 14200;
const cuts = [0, 2200, 4700, 8000, CLOSE_AT_MS];

function brand(ctx: Ctx, w: number, h: number, t: number, end: boolean) {
  const tall = h > w;
  still(ctx,w,h,end ? "home-dusk.jpg" : "mars-wide.jpg",.52 + .025*t,1.17 - .032*t);
  const shade = ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,"#160e29eb"); shade.addColorStop(.65,"#34153370"); shade.addColorStop(1,"#2d102870");
  ctx.fillStyle = shade; ctx.fillRect(0,0,w,h);
  const unit = Math.min(w,h);
  const x = w*(tall || !end ? .5 : .38);
  const width = w*(tall || !end ? .84 : .62);
  const size = Math.min(h*.133,width*.145);
  const y = h*(tall ? .29 : .315);
  label(ctx,end ? "A R E S    S T A T I O N    •    0 6 : 0 0" : ad.intro,w/2,h*.11,w*.8,h*.043,gold);
  for (const [i,line] of ad.name.entries()) {
    ctx.save();
    ctx.translate(x, y + size*1.03*i + h*.14*(1-easeOut((t-.11*i)/.42)));
    ctx.rotate(-.055);
    for (let k=6;k>=0;k--) label(ctx,line,0,k*unit*.0025,width,size,k ? "#772433" : i ? gold : paper,"title");
    ctx.restore();
  }
  if (!end) {
    (["crew-jo.png","crew-sana.png","wick.png","you.png","pim-idle.png","crew-marcus.png","crew-okafor.png"] as const).forEach((file,i)=>{
      const factor = 1-Math.abs(i-3)*.11;
      const height = Math.min(w*.41,h*.43)*factor;
      const pop = easeOut((t-.33-Math.abs(i-3)*.1)/.44);
      actor(ctx,file,w*(.5+(i-3)*.126),h*(.973+.4*(1-pop)),height);
    });
    stripe(ctx,w,h*.946,h*.019);
    return;
  }
  label(ctx,ad.pitch.close,x,y+size*2.08,width,h*.049,paper);
  const turn = settle((t-.38)/.44);
  if (turn>0) {
    ctx.save();
    ctx.translate(x,y+size*2.08+h*.14);
    ctx.scale(turn,turn);
    const bw = width*.91, bh = Math.min(unit*.15,h*.12);
    ctx.fillStyle="#7b251b"; rr(ctx,-bw/2,-bh/2+5,bw,bh,bh/2); ctx.fill();
    ctx.fillStyle=gold; rr(ctx,-bw/2,-bh/2,bw,bh,bh/2); ctx.fill();
    label(ctx,ad.tagline.toUpperCase()+"  ↗",0,0,bw*.87,bh*.45,ink);
    ctx.restore();
  }
  drawPimm(ctx,tall ? w*.5 : w*.83,h*1.035,Math.min(h*.51,w*.48),"wave",t,t,false);
}

function promotion(ctx: Ctx,w: number,h: number,t: number) {
  const tall = h>w, unit=Math.min(w,h);
  still(ctx,w,h,"office.jpg",.46+t*.032,1.22);
  ctx.fillStyle="#23183799";ctx.fillRect(0,0,w,h);
  const bw = Math.min(w*.81,h*.89), bh = bw*.57;
  ctx.save();
  ctx.translate(w*.5,h*.445-h*.8*(1-easeOut(t/.34)));
  ctx.rotate(-.09+.04*t);
  ctx.fillStyle="#20142786"; rr(ctx,-bw/2+6,-bh/2+10,bw,bh,12);ctx.fill();
  ctx.fillStyle=paper; rr(ctx,-bw/2,-bh/2,bw,bh,12);ctx.fill();
  ctx.fillStyle=ink;rr(ctx,-bw*.46,-bh*.41,bw*.32,bh*.82,8);ctx.fill();
  actor(ctx,"you.png",-bw*.3,bh*.39,bh*.76);
  label(ctx,"ARES   /   PERSONNEL",bw*.18,-bh*.29,bw*.49,bh*.085,ink,"mono");
  label(ctx,"INTERN",bw*.18,-bh*.04,bw*.48,bh*.2,ink);
  if (t>.97) {
    const land=settle((t-.97)/.34);
    ctx.save(); ctx.translate(bw*.165,bh*.15); ctx.rotate(-.2);
    ctx.scale(1+(1-land)*.65,1+(1-land)*.65);
    ctx.fillStyle="#bf3425";rr(ctx,-bw*.27,-bh*.145,bw*.54,bh*.29,4);ctx.fill();
    label(ctx,"PROMOTED",0,0,bw*.49,bh*.19,paper);
    ctx.restore();
  }
  ctx.restore();
  label(ctx,"S O L   0 1    /    0 5 : 5 9",w/2,h*.115,w*.75,unit*.055,gold);
  headline(ctx,ad.pitch.promotion,w*.5,h*.824,w*.83,tall?h*.078:h*.073);
}

function argument(ctx: Ctx,w: number,h: number,t: number) {
  const split = w*(.56-.12*easeInOut((t-1.25)/.45));
  const jo = t<1.49;
  ctx.fillStyle="#ab3223";ctx.fillRect(0,0,w,h);
  rays(ctx,w*.23,h*.5,w+h,t*.08,"#eb5e2e");
  ctx.save();ctx.beginPath();ctx.moveTo(split+w*.07,0);ctx.lineTo(w,0);ctx.lineTo(w,h);ctx.lineTo(split-w*.07,h);ctx.closePath();ctx.clip();
  ctx.fillStyle="#15434c"; ctx.fillRect(0,0,w,h);
  rays(ctx,w*.77,h*.5,w+h,-t*.08,"#246570");
  ctx.restore();
  const scale = Math.min(w*.68,h*.63);
  actor(ctx,"crew-jo.png",w*.245,h*.72,scale*(jo?1:.85));
  actor(ctx,"crew-marcus.png",w*.755,h*.72,scale*(jo?.85:1));
  ctx.fillStyle=ink;ctx.fillRect(0,h*.649,w,h*.36);
  stripe(ctx,w,h*.65,h*.009);
  label(ctx,jo ? "JO   /   NIGHT SHIFT" : "MARCUS   /   SUPPLIES",w*.5,h*.733,w*.74,h*.044,gold);
  headline(ctx,jo ? ad.pitch.jo : ad.pitch.marcus,w*.5,h*.853,w*.835,h*.076);
}

function evidence(ctx: Ctx,w: number,h: number,t: number) {
  still(ctx,w,h,"kitchen.jpg",.51,1.1+t*.05);
  ctx.fillStyle="#17132bb5";ctx.fillRect(0,0,w,h);
  const unit = Math.min(w,h);
  const x = w*(.35+.28*easeOut(t/2));
  light(ctx,x,h*.3,unit*.31,"#ffc764",.57);
  drawContestant(ctx,"wick.png",w*.23,h*.735,unit*.43,"watch",t,t,1);
  if(t>.5) drawPimm(ctx,w*.77,h*.735,unit*.33*easeOut((t-.5)/.55),"lean",t,t,false);
  const bw=Math.min(w*.7,h*.63), bh=unit*.315;
  ctx.fillStyle=paper;rr(ctx,(w-bw)/2,h*.126,bw,bh,5);ctx.fill();
  label(ctx,"KITCHEN    /    06:00",w*.5,h*.126+bh*.2,bw*.86,bh*.135,ink,"mono");
  label(ctx,"CREW ON SHIFT    08",w*.5,h*.126+bh*.49,bw*.86,bh*.157,ink,"mono");
  label(ctx,"PLATES SERVED    09",w*.5,h*.126+bh*.77,bw*.86,bh*.157,"#ba3021","mono");
  ctx.fillStyle=ink;ctx.fillRect(0,h*.713,w,h*.3);
  headline(ctx,ad.pitch.mystery,w*.5,h*.83,w*.8,h*.085,gold);
}

export function billboardScene(start: number): Scene {
  return {
    id:`billboard-${start}`,
    draw(ctx,w,h,now) {
      const ms = clamp(now-start,0,BILLBOARD_MS);
      const i = cuts.findLastIndex(at=>at<=ms);
      const t = (ms-cuts[i]!)/1000;
      if (i===1) promotion(ctx,w,h,t);
      else if (i===2) argument(ctx,w,h,t);
      else if (i===3) evidence(ctx,w,h,t);
      else brand(ctx,w,h,t,i===4);
      // A quick diagonal shutter between shots leaves the captions unobscured.
      if (i && t<.22) {
        const x = (1-easeInOut(t/.22))*w*1.25;
        ctx.fillStyle=orange; ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x,0);
        ctx.lineTo(x-w*.25,h);ctx.lineTo(0,h);ctx.fill();
      }
      return true;
    },
  };
}
