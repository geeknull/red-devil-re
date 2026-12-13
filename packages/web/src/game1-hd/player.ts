import { Hero } from "../hd/hero.ts";
import { wardrobe } from "../hd/uniform.ts";

// a.bin[0] 中的部件以 t.bin[0] 的逻辑尺寸绘制。组合用原版表，含组内层叠顺序。
export const playerArt = wardrobe((pen, id) => {
  const p = new Hero(pen);
  const w = p.ctx.canvas.width / 4, h = p.ctx.canvas.height / 4;
  if (id <= 5) {
    if (id === 3) p.at(4,-2,()=>p.head(),1,1,.26);
    else p.at(0,0,()=>p.head(id),w/13,h/17);
    return;
  }
  if ([6,7,8,61].includes(id)) {
    const l = id === 7 || id === 61 ? .55 : w - .65;
    const r = w - l;
    const path = "M"+l+" "+(h-.5)+"L"+r+" .7";
    p.line(path, "#0e1315",1.36);
    p.line(path, "#667679",.43);
    p.box(r-.5,0,1,2,"#15191f");
    return;
  }
  if ([9,10,22,44].includes(id)) {
    p.at(0,0,()=>p.stand(false,id===22,id===10?1:id===44?1.8:0),1,h/14.5);
    return;
  }
  if (id === 13 || id === 25 || id === 60) {
    p.at(0,0,()=>{
      p.arm("M1 6L4 5 8 6 8 9.4 1 11Z",5,10);
      p.hand(4,5);
      p.prop(0,3,15,id===25?-.2:0);
      p.line("M2 8L5 8.2","#d67c33",.68);
    },w/16,h/12);
    return;
  }
  if (id === 30) return p.spark();
  if (id === 73) {
    p.shape("M.2 4L4 2 6.3 0 7 2 10 2.5 8.2 4.2 11 7.7 4 6Z","#cd1123",0);
    p.line("M2 4L7 3.5","#ff7751",1);
    p.box(10.3,.7,1,1,"#e81822");
    return;
  }
  if (id === 37 || id === 38) return p.at(0,0,()=>p.kneel(false),1,h/12);
  if (id === 29) {
    p.leg(11,.8,8,4,4,8,false);
    p.leg(12,1,17,3,16,8,true);
    p.boot(13,7,9,true,true);
    p.boot(.5,6,7,false,false,.3);
    return;
  }

  // 从后肩到前腕。每个换手小图各有自己的腕点，不能用待机手臂的平移代替。
  function body(x: number, y: number) {
    p.box(x+4,y,3.3,2.8,"#27281e");
    p.at(x,y+.3,()=>p.pack(8,14.7));
    p.at(x+4,y,()=>p.coat());
    p.strap(x+10,y+1.4);
  }
  function grip(x: number, y: number, tx: number, ty: number) {
    const a = "M"+x+" "+y+"L"+(x+1)+" "+(y+5)+" "+tx+" "+ty;
    p.line(a,"#0c1016",5.5);
    p.line(a,"#ba5c29",4.1);
    p.line(a,"#faac4c",3.1);
    p.line(a,"#ffe18b",1.45);
    p.hand(tx-1.5,ty-2);
  }
  if ([12,18,19,20,21,23,24,31,33,34,35,36,28].includes(id)) {
    const dx = id === 34 ? 10 : id === 33 ? 5 : 0;
    const dy = id === 34 ? 7 : id === 36 ? -3 : 0;
    body(dx,dy);
    const up = id >= 18 && id <= 24 || id === 33 || id === 34;
    const u = dx + (id === 36 ? 12 : id === 34 ? 6 : 8);
    const v = id === 36 ? 2.4 : id === 35 ? 5 : up ? dy+7.5 : 6;
    p.stock(u,v,w-u+1,up?-.18:0);
    if (id === 34 || id === 33) {
      const toss = id === 34;
      if (toss) {
        p.arm("M2 4L6 2 14 12 10 15 6 12Z",2,14);
        p.hand(2,3);
        p.shape("M1 2L4 .4 7 1.3 7.5 4.8 5.6 6.1 1.9 5.7Z",p.wash(0,6,"#ced5b8","#556960","#1d2927"));
      } else {
        p.arm("M8 3L3 9 1 16 5 17 11 8Z",3,17);
        p.hand(1,13);
        p.shape("M.6 11L5.3 11.5 6.1 14 5 16.2 .8 15Z","#344d42");
      }
    } else {
      switch (id) {
        case 19: grip(6,6,17,14); break;
        case 20: grip(5,5,9,13); p.box(11,10,3,6,"#303a31"); break;
        case 21: grip(6,6,15,12); p.shape("M14 8H17L19 15H16Z","#424e3b"); break;
        case 23: grip(6,4,20,8); break;
        case 24: grip(7,3,12,5); break;
        case 35: grip(7,5,18,11); break;
        case 36: grip(9,2,17,4); break;
        case 28:
          grip(6,5,13,13);
          p.line("M12 12L17 14","#ac1d1e",1.3); break;
        default: grip(6,6,id===31?17:16,id===31?7:10);
      }
    }
    p.sleeve(dx+3,dy+.4);
    return;
  }
  if (id === 26 || id === 27) {
    const salute = id === 27;
    body(salute?2:6,salute?6:9);
    p.stock(10,salute ? 10 : 13, w-9,-.1);
    if (salute) {
      p.arm("M2 9L.6 6.7 8 1.5 13 1 13 3 8.8 4.4 5 10Z",0,10);
      p.line("M8 1.6L12 1.6","#ffe7a7",.77);
      p.sleeve(1,6);
    } else {
      p.arm("M2 2L5 2 10 11 7 13 3 9Z",0,13);
      p.hand(1,1);
      p.sleeve(5,8);
      p.line("M8 10L9 1","#10131a",1.05);
    }
    return;
  }

  if (id === 45 || id === 47) {
    const far = id === 47;
    p.leg(11,1.2,8,5,4,5.5,far);
    p.boot(-.6,4,8,false,far,-1.15);
    p.leg(15,1,19,4,19,9,!far);
    p.boot(16,8,8,true,!far);
    return;
  }
  if (id === 46 || id === 48) {
    const far = id === 46;
    p.leg(8,2,13,6,15,7,!far);
    p.boot(12,6,8,true,!far,-.5);
    p.leg(9,3,9,8,5,h-4,far);
    p.boot(1,h-5,8,true,far,.33);
    return;
  }
  if ([41,49,50,64,65].includes(id)) {
    if (id === 64) {
      p.leg(6,13,9,19,9,25,true);
      p.leg(12,12,17,19,15,25,false);
      p.boot(6,24,8,true,true);
      p.boot(13,25,8,true);
    } else {
      p.leg(13,10,19,12,18,17,true);
      p.boot(15,17,8,true,true);
      const long = id !== 49;
      p.leg(11,10,long?7:8,14,long?3:9,19,false);
      p.boot(long?1:6,long?19:17,7,true,false,long?-.65:0);
    }
    const dx = id===41 ? 3 : 0;
    body(dx,-1.8);
    if (id === 65) p.prop(10,2,16);
    else p.stock(dx+9,1.6,w-dx-8);
    grip(dx+6,2,dx+16,6.2);
    p.sleeve(dx+3,.4);
    return;
  }
  if (id === 66) {
    p.arm("M.5 6L8 1 11 1 10.7 4 4 8Z",1,8);
    p.hand(7,.5);
    return;
  }
  if (id === 40) {
    p.line("M17 1L30 3.5","#15141f",1.18);
    p.leg(15,5,9,8,4,12,true);
    p.boot(.5,12,8,true,true);
    p.at(9,.5,()=>p.pack(15,12,true));
    p.cloth("M14 6L23 2 27 8 22 14 14 13Z",2,14);
    p.at(31.7,5,()=>p.head(2),.85,.8,1.53);
    p.arm("M10 5L6 11 13 15 19 14 16 10Z",4,15);
    p.sleeve(13,6);
    return;
  }
  if (id === 42) {
    p.leg(12,21,10,25,9,30,false);
    p.leg(17,20,18,23,18,26,true);
    p.boot(7,30,6,false);
    p.boot(15,26,6,true,true);
    p.at(7,.1,()=>p.rear());
    p.prop(0,14,12);
    p.arm("M17 13L23 13 26 20 22 23 17 20Z",12,23);
    p.sleeve(16.8,10);
    p.at(6,9,()=>p.pack(14,17,true));
    p.line("M17 10L17 2","#10111b",1.1);
    return;
  }
  if (id >= 51 && id <= 54) {
    const up = id === 51 || id === 53;
    const leftFoot = id === 51 || id === 54;
    const reachLeft = id === 51 || id === 52;
    const shoulder = up ? 14 : 10;
    const back = w / 2;
    // 轮流抬膝和伸手。天线、帽沿和背包仍然在原来的那一侧。
    p.at(back, 0, () => {
      p.leg(1,h-17,5,h-14,4,h-10,true);
      p.boot(1,h-11,7,true,true);
      p.leg(-2,h-16,-4.6,h-10,-4,h-4,false);
      p.boot(-7,h-5,7,false);
      p.line(`M-6 ${h-11}l3 .3`,"#4b4c1b",1);
    },leftFoot ? 1 : -1,1);
    p.at(back-5.7,up?8:5,()=>p.rear(),.94);
    p.at(back,0,()=>{
      if (up) {
        p.arm("M-7 18L-8 9 -5 1 -2 1 -3.8 10 -2 16Z",1,16);
        p.hand(-5,.5);
      } else {
        p.arm("M-8 13L-8 8 -4 6 -2 9 -5 15Z",5,15);
        p.hand(-7.8,7.2);
      }
      p.arm(up ? "M5 16L8 19 7 25 3 25 2 18Z" : "M4 10L6 4 8 5 9 11 6 17 3 16Z",4,20);
      p.sleeve(-9,shoulder);
      p.sleeve(.2,shoulder+.6);
    },reachLeft ? 1 : -1,1);
    p.at(back-6.6,shoulder+1,()=>p.pack(13,17,true));
    p.line(`M${back-4} ${shoulder+9}l8 -.4`,"#ec492b",.64);
    p.line(`M${back+3.6} ${shoulder+1}l.6 -12`,"#16151a",1.15);
    return;
  }
  if (id >=55 && id<=57) {
    p.at(w/2,h/2,()=>p.at(-13,-11.5,()=>p.curl()),.96,1.03,(id-55)*Math.PI/2);
    return;
  }
  if (id === 58) return p.swing();
  if (id === 59) {
    p.at(8,15,()=>p.stand());
    p.at(7,5,()=>p.coat(),1,.88);
    p.arm("M7 3L16 5 21 4 22 7 13 9 8 8Z",3,9);
    p.prop(14,1,15);
    p.sleeve(7,3);
    p.shape("M1 8L2.6 3.1 12 1 12 4 4.2 5.6Z",p.wash(1,7,"#fff","#b9cccd","#495e5e"));
    p.hand(9,1);
    return;
  }
  if (id === 67) return p.at(0,.5,()=>p.tucked(),1.1);
  throw new Error("一代主角未绘制部件 "+id);
});
