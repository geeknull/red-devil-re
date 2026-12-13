import { Hero } from "../hd/hero.ts";
import { wardrobe } from "../hd/uniform.ts";

// 二代 actorPng[0]。不同组可以共用衣服和腿，动作中有独立偏移的部件单独绘制。
export const playerArt = wardrobe((pen, id) => {
  const p = new Hero(pen);
  const ink = "#0c1016";
  const steel = p.wash(0,6,"#e4f4fa","#7a9092","#30454a","#131e26");
  switch (id) {
    case 0: return p.coat();
    case 1: return p.stand(true);
    case 2:
      p.leg(13,2,9,7,4,7,true,true);
      p.boot(-1,6,8,false,true,-1.36);
      p.leg(14,2,20,5,20,10,false,true);
      p.boot(17,10,8,true);
      break;
    case 3:
      p.leg(8,2,11,5,12,10,true,true);
      p.boot(8,10,9,true,true);
      p.leg(6,2,2,5,1,8,false,true);
      break;
    case 4:
      p.leg(8,2,9,6,5,10,true,true);
      p.leg(5,2,5,7,5,12,false,true);
      p.boot(2,12,9,true);
      break;
    case 5:
      p.leg(5,2,5,7,5,12,true,true);
      p.boot(1,12,10,true,true);
      p.leg(8,2,9,6,8,9,false,true);
      p.boot(5,7,7,true);
      break;
    case 6:
    case 7:
      p.leg(6,1,3,5,2,9,true,true);
      if (id===7) p.boot(1,8,8,false,true);
      p.leg(9,1,11,3,12,7,false,true);
      p.boot(9,6,8,true);
      break;
    case 8:
      p.leg(11,2,7,6,5,9,false,true);
      p.leg(14,2,18,4,18,9,true,true);
      p.boot(.6,9,8,true);
      p.boot(15,9,8,true,true);
      break;
    case 9:
      p.cloth("M3 4L11 4 13 12 2 12Z",4,12,true);
      p.stock(4,.6,13);
      p.arm("M2 5L6 4 7 6 14 4 15.6 7 7.4 10 2.7 10.3 1 9Z",4,12);
      p.line("M2.4 8L6 7.7 11.7 5.6","#ffde9a",.73);
      p.sleeve(.3,-.75);
      p.hand(12,4.5);
      break;
    case 12:
      p.arm("M.5 1L3.7 .6 12.9 10.4 10 14 2.4 6Z",0,13);
      p.hand(.6,.5);
      p.sleeve(7,9);
      break;
    case 13:
      p.arm("M10 6L7 14 5 17 1 17 1.5 14 7 4Z",4,17);
      p.sleeve(5,2);
      p.hand(.7,15);
      p.shape("M.6 14L4 13 7.1 16 5.7 19H1Z",p.wash(13,19,"#ceede2","#415657","#1b2328"));
      break;
    case 14: p.pack(9,17); break;
    case 15: p.at(0,0,()=>p.head(),10/13,14/17); break;
    case 16:
      p.arm("M.4 7L7 .7 10 1 10 3.7 2.5 10Z",1,10);
      p.hand(6,.7);
      break;
    case 17:
      p.at(0,-4,()=>p.kneel(true)); break;
    case 18:
      p.line("M1.7 6.9L1 .5",ink,1.3);
      p.line("M1.9 5.7L1.3 .6","#677476",.38);
      break;
    case 19:
      p.sleeve(0,16);
      p.arm("M1 21L4 19 10 14 11 14 13 18 7 23.6 3 24.5Z",14,25);
      p.line("M2 22L5.5 21.1 10 16.6","#ffdc91",.82);
      p.stock(4,16,15,-.85);
      p.arm("M9 18L13.9 16 14 21 11 21Z",16,21);
      p.hand(9.5,14.4);
      break;
    case 20:
      p.at(.6,4,()=>p.rear(),.85);
      p.at(.5,11,()=>p.pack(12,18,true));
      p.line("M10 11L11 1",ink,1.2);
      p.line("M10.1 10L11 1","#9ea19c",.38);
      break;
    case 21:
      p.cloth("M0 3L9 .5 13 11 0 11Z",2,11);
      p.arm("M3 3L14 5 14.6 9.9 4 9Z",3,10);
      p.hand(10,5);
      p.sleeve(1,.8);
      break;
    case 22: p.curl(); break;
    case 23:
      p.leg(14,4,7,6,4,11,true);
      p.boot(.2,10,8,false,true,-.12);
      p.cloth("M8 4L19 2 22.8 6 22.4 14 12 12Z",4,14,true);
      p.at(7,0,()=>p.pack(14,10,true));
      p.arm("M9 10L11 8 17 11 21 11 19 15.6 10 14Z",8,16);
      p.sleeve(12,4);
      break;
    case 24: p.line("M0 .8L8 3.4",ink,1); break;
    case 25:
      p.prop(-3,.65,18);
      p.arm("M.5 6.3L7.4 6.4 6.7 8.9 1.3 10.4Z",6,11);
      p.hand(3.1,5.9); break;
    case 26:
      p.arm("M1.3 16L2 5 4.7 .5 7 1.4 6 7 5 17Z",0,17);
      p.sleeve(.4,11); p.box(2,18,4,6,"#515919"); break;
    case 27:
      p.leg(5,2,4,8,4,15,false);
      p.boot(.4,15,7,false,false,-.3);
      break;
    case 28:
      p.sleeve(-2,1); p.leg(3,9,6,14,4,19,true);
      p.boot(.8,18,7,true,true);
      break;
    case 29:
      p.belt(.8,.4,11);
      p.leg(7,3,13,7,14,12,true,true);
      p.leg(5,3,7,9,9,13,false,true);
      p.boot(5,13,8,true); p.boot(12,12,7,true,true); break;
    case 30:
      p.shape("M2 1L5.3 .4 8 2 8 5 4 6.7 1 4Z",steel);
      p.line("M3 2L5 1.7","#e8f5fc",.77); break;
    case 31:
      p.cloth("M0 3L6 5 8 14H0Z",4,14);
      p.stock(-2,3,12); break;
    case 32: case 38:
      p.line("M8 3L3.5 3",ink,4.9);
      p.line("M8 3L3.5 3","#6e781d",3.4);
      p.boot(-1,3,8,false,false,-1.35);
      break;
    case 35: p.cloth("M.5 5Q6 -2 15 1.8L17 5.3 8 4Z",0,6); break;
    case 36:
      p.shape("M0 .4L5 3 5 10 1 12H0Z","#33271b",.64);
      p.at(8.4,.6,()=>p.rear(),.95,.83,Math.PI/2); break;
    case 39:
      p.leg(6,2,11,5,16,9,false,true);
      p.boot(12,8,8,true,false,-.54);
      p.leg(4,2,3,5,1,7,true,true); break;
    case 40: case 41: {
      const line = id===40?"M.9 1.5H4.1":"M.8 5L4 1";
      p.line(line,ink,2.8); p.line(line,"#c1cfce",1.42); break;
    }
    case 42: p.knee(2,1); break;
    case 43:
      p.arm("M3 11L4 3 6 1 7.5 5 7 11Z",1,12);
      p.sleeve(.3,6); break;
    case 44:
      p.leg(3,2,3,5,6,9,true);
      p.boot(1,8,8,false,true,.25); break;
    case 45:
      p.arm("M.8 2L4 .7 7.6 11 5 16 1.2 8Z",1,16);
      p.sleeve(-.3,10); break;
    case 46:
      p.leg(5,1,5,5,4,10,false); p.boot(.2,9,7,true); break;
    case 47: p.prop(-1,.3,17); break;
    case 48:
      p.at(8,17,()=>p.stand(true));
      p.at(7,5,()=>p.coat(),1,.93);
      p.arm("M7 6L15 6 22 3 23 6 14 10 7 11Z",3,11);
      p.prop(13,1,16); p.sleeve(6,4);
      p.shape("M.5 8L2.4 3.2 12.5 1 12 4 4 5.6Z",steel);
      p.hand(9,1);
      break;
    case 49: p.swing(); break;
    case 51: p.tucked(); break;
    case 52:
      p.leg(15,6,9,4,4,4,false,true);
      p.leg(14,10,10,11,4,11,true,true);
      p.boot(-.5,8,8,false,true,-1.34); p.boot(-.2,2,8,false,false,-1.4); break;
    case 55: p.at(5,-4,()=>p.spark(),.92,.92,Math.PI/4); break;
    case 57:
      p.arm("M1 30L3 24 8 23 6.2 29 4 32Z",22,32);
      p.prop(1.7,24,24,-Math.PI/2);
      p.arm("M9 21L8 8 11 6 13 19 12 24Z",6,24);
      p.hand(8.2,6); p.hand(3,20);
      p.sleeve(-.7,25); break;
    case 58: p.coat(); break;
    case 59: p.at(-1.1,6.8,()=>p.head(),.62,.61,-.88); break;
    case 60: p.at(3,.3,()=>p.head(2),.72,.82,.25); break;
    case 61:
      p.at(0,9,()=>p.kneel(true),.88);
      p.at(3,.5,()=>p.coat(),.89,.72);
      p.arm("M4 4L8 6 13 9 11 11 6 10 3 8Z",5,11);
      p.sleeve(5,.7); break;
    case 62: p.line("M.6 .5L3.3 3.5",ink,1); break;
    case 63: p.spark(); break;
    case 66: case 67:
      // 组 49 和 52 换成第 67 格，前臂收回。另两个阶段用 66。
      p.prop(-5,9,15,-.75);
      p.arm(id === 66 ? "M0 21L0 15 3 8 6.6 7 4.5 16 2.7 21Z" :
        "M0 12L4 8 7 8 3.4 14 4 20 0 22Z",9,21);
      p.hand(id===66?3:4,7); break;
    case 73: p.prop(.7,.5,22,.19); break;
    case 77: p.arm("M0 4L4 5 4 10H0Z",4,10); p.prop(-6,1,15); break;
    case 107: p.at(.1,.1,()=>p.cap(true),.8); break;
    case 109: p.at(0,0,()=>p.head(4),.84,.78); break;
    case 110:
      p.at(9,0,()=>p.coat(),1,.8);
      p.arm("M6 3L18 4 25 6 23 9 5 11Z",3,11);
      p.sleeve(4,1); p.prop(10,7,22,-.27); p.hand(21,5); break;
    case 111:
      p.box(10,0,8,5,"#2a1c1a");
      p.prop(0,8,16); p.sleeve(17,3);
      p.arm("M18 8L24 8 25 14 18 13Z",8,14);
      p.at(8,0,()=>p.pack(13,15,true)); break;
    case 112:
      p.leg(4,2,4,8,4,15,false,true); p.leg(11,2,11,8,11,15,true,true);
      p.boot(.2,14,7,false); p.boot(8,14,7,true); break;
    case 113:
      p.leg(4,1,4,8,4,12,false); p.leg(10,1,10,5,10,9,true);
      p.boot(.8,12,6,false); p.boot(8,9,6,true,true); break;
    case 114:
      p.arm("M.5 5L7 1 10.6 .5 10 3 6 4 3 8Z",1,8); break;
    default: throw new Error("二代主角未绘制部件 "+id);
  }
});
