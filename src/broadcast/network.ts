import type { Station } from "../game/episode";
import { portfolio } from "../content/portfolio";
import { adScene, AD_MS } from "./ads";
import { prefersReducedMotion } from "../tv/reducedMotion";
import { BILLBOARD_MS, billboardScene } from "./billboard";
import { actor, gold, headline, ink, label, orange, paper, rays, still, stripe } from "./graphics";
import { cached, rand, rr, type Scene, type Ctx } from "./paint";

function weather(ctx: Ctx, w: number, h: number, t: number) {
  const forecast = Math.floor(t / 5) % 3;
  still(ctx,w,h,forecast === 1 ? "home-dusk.jpg" : "home-storm.jpg",.38 + .08*Math.sin(t/6),1.13);
  ctx.fillStyle = "#36142465";
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle = "#ffdfa450";
  for (let i=0; i<70; ++i) {
    const x = (rand(i)*w + t*(80+rand(i+4)*160)) % (w+65)-65;
    const y = rand(i+80)*h;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+42,y-7); ctx.stroke();
  }
  label(ctx,"KMRS   /   02     •     ARES WEATHER",w*.5,h*.12,w*.82,h*.044);
  label(ctx,["−61°","−48°","−72°"][forecast]!,w*.5,h*.355,w*.82,h*.3,paper,"title");
  label(ctx,["NOW   /   DUST","NOON   /   LESS DUST","TONIGHT   /   MORE DUST"][forecast]!,w*.5,h*.56,w*.84,h*.051,gold);
  ctx.fillStyle = ink;
  ctx.fillRect(0,h*.7,w,h*.3);
  stripe(ctx,w,h*.7,h*.01);
  headline(ctx,["Keep your helmet on.","Visibility up to two rovers.","Laundry recall in effect."][forecast]!,w/2,h*.84,w*.83,h*.068);
}

function camera(ctx: Ctx, w: number, h: number, t: number) {
  const cam = Math.floor(t / 6) % 3;
  const phase = (t%6)/6;
  still(ctx,w,h,(["kitchen.jpg","office.jpg","bunker.jpg"] as const)[cam]!,.35 + .3*phase,1.18);
  actor(ctx,(["pim-walk.png","crew-okafor.png","wick.png"] as const)[cam]!,w*(cam===1 ? .63 : phase*1.5-.25),h*(.82+.008*Math.sin(t*10)),h*.34);
  ctx.fillStyle = "#0b3d40a6";
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle = "#adefc7"; ctx.lineWidth = 2;
  ctx.strokeRect(.07*w,.08*h,.86*w,.83*h);
  ctx.fillStyle = "#111d23df"; ctx.fillRect(w*.07,h*.72,w*.86,h*.19);
  label(ctx,`CAM 0${cam+1}  /  ${["KITCHEN","CODEBASE","BUNKER B-07"][cam]}`,w/2,h*.78,w*.75,h*.052,"#c2f6ce","mono");
  label(ctx,["Motion detected · Badge unknown","One human · Two coffees","Vent access · HR only"][cam]!,w/2,h*.85,w*.76,h*.042);
  label(ctx,`● REC   06:0${Math.floor(t/60)%10}:${String(Math.floor(t)%60).padStart(2,"0")}`,w*.12,h*.145,w*.66,h*.042,Math.floor(t*2)%2 ? paper : "#ffa88b","mono","left");
}

const reports = [
  ["JO   →   SANA", "“He put a padlock on the bread.”", "Topic detected • Workplace security"],
  ["MARCUS   →   JO", "“I can see you holding the bolt cutters.”", "Topic detected • Team building"],
  ["WICK   →   HR", "“I saved the new boss a seat.”", "Topic detected • Succession planning"],
];
function wire(ctx: Ctx, w: number, h: number, t: number) {
  const report = reports[Math.floor(t/5)%reports.length]!;
  ctx.fillStyle = "#22153c"; ctx.fillRect(0,0,w,h);
  const unit = Math.min(w,h);
  for (let i=0;i<10;i++) {
    ctx.strokeStyle = i%2 ? "#bf88ee" : "#80e6e2";
    ctx.lineWidth = unit*.005;
    ctx.beginPath(); ctx.ellipse(w*.5,h*.22,unit*.115,unit*.061,t*.42+i*.31,0,Math.PI*2); ctx.stroke();
  }
  label(ctx,"PERFECT AI    /    PRIVATE FEED",w*.5,h*.405,w*.82,h*.042,"#bfefff");
  ctx.fillStyle = paper; rr(ctx,w*.085,h*.47,w*.83,h*.31,unit*.04); ctx.fill();
  label(ctx,report[0]!,w/2,h*.535,w*.68,h*.038,"#6d3c89","mono");
  headline(ctx,report[1]!,w/2,h*.658,w*.75,h*.064,ink);
  label(ctx,report[2]!,w*.5,h*.867,w*.82,h*.041,"#ffc381");
}

export function channelScene(station: Station, start: number): Scene {
  // In reduced motion, hold a readable offer rather than the first frames of a fade.
  const hold = prefersReducedMotion();
  if (station.kind === "ad") {
    const film = adScene(station.sponsor, start, true);
    if (!hold) return film;
    return {
      id: film.id,
      draw(ctx, w, h) {
        film.draw(ctx, w, h, start + AD_MS - 500);
        return false;
      },
    };
  }
  const trailer = billboardScene(0);
  return {
    id:`station-${station.number}-${start}`,
    draw(ctx,w,h,now) {
      const t = hold ? 3 : Math.max(0,now-start)/1000;
      if (station.kind === "trailer") return trailer.draw(ctx,w,h,hold ? BILLBOARD_MS - 500 : (t*1000)%BILLBOARD_MS);
      if (station.kind === "weather") weather(ctx,w,h,t);
      if (station.kind === "camera") camera(ctx,w,h,t);
      if (station.kind === "wire") wire(ctx,w,h,t);
      return true;
    },
  };
}

// Each card is typeset and rasterised once per size. No scrolling or idle animation.
export function creditsScene(card: number, ready: boolean): Scene {
  return {
    id: `credits-${card}-${ready}`,
    draw(ctx,w,h) {
      const image = cached(`end-card-${card}-${ready}`,w,h,c => {
        const small = Math.min(w,h);
        if (card === 0) {
          c.fillStyle = "#23324b"; c.fillRect(0,0,w,h);
          rays(c,w*.5,h*.65,w+h,.1,"#354762");
          label(c,"K M R S    •    C H A N N E L   4",w/2,h*.108,w*.78,h*.04,gold);
          label(c,"Tonight’s cast",w/2,h*.245,w*.83,h*.13,paper,"title");
          (["you.png","pim-idle.png","wick.png"] as const).forEach((file,i)=>{
            const x=w*(.215+i*.285);
            c.fillStyle = [orange,gold,"#70cbbb"][i]!;
            rr(c,x-w*.127,h*.38,w*.254,h*.385,small*.12); c.fill();
            actor(c,file,x,h*.738,Math.min(w*.32,h*.348));
            label(c,["YOU","PIMM","WICK"][i]!,x,h*.84,w*.22,h*.049);
          });
        } else if (card === 1) {
          c.fillStyle = paper; c.fillRect(0,0,w,h);
          stripe(c,w,h*.1,h*.019);
          label(c,"A SHOW BY",w/2,h*.288,w*.75,h*.044,ink);
          label(c,portfolio.name,w/2,h*.414,w*.84,h*.112,"#ac341f","title");
          label(c,"D E S I G N    /    D E V E L O P M E N T",w/2,h*.53,w*.76,h*.031,ink);
          label(c,"SOUNDTRACK",w/2,h*.691,w*.74,h*.038,ink);
          label(c,"Break Room   +   Code Room",w/2,h*.785,w*.824,h*.06,ink,"title");
          stripe(c,w,h*.865,h*.019);
        } else {
          still(c,w,h,"home-dusk.jpg",.48);
          c.fillStyle = "#24163080"; c.fillRect(0,0,w,h);
          label(c,"A R E S    S T A T I O N    /    0 6 : 0 0",w/2,h*.135,w*.8,h*.042,gold);
          headline(c,"Your shift starts now.",w/2,h*.347,w*.78,h*.133);
          actor(c,"wick.png",w*.23,h*.98,small*.45);
          c.fillStyle = paper; rr(c,w*.39,h*.6,w*.51,h*.22,small*.05); c.fill();
          headline(c,"“Saved you a seat.”",w*.645,h*.71,w*.45,h*.066,ink);
          label(c,"THE LAST DEV TEAM ON MARS",w*.65,h*.88,w*.54,h*.036,gold);
        }
      });
      ctx.drawImage(image,0,0);
      return false;
    },
  };
}
