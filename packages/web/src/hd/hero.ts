import { Tailor } from "./uniform.ts";

const ink = "#0c1016";

// 两代主角的帽子、衣装和道具共用画法，组合、偏移和出场时机分别由原包控制。
// 坐标以一个原始像素为单位，直接在四倍画布上画，不在帧间插值。
export class Hero extends Tailor {
  constructor(pen: Tailor) {
    super(pen.ctx, 3);
  }

  at(x: number, y: number, draw: () => void, sx = 1, sy = sx, turn = 0) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    if (turn) c.rotate(turn);
    c.scale(sx, sy);
    draw();
    c.restore();
  }

  // 右低左高的贝雷帽。帽沿压住眉弓，额前一枚小徽记，耳后露出深色短发。
  cap(back = false) {
    this.shape("M.5 6.8Q1 2.3 3.7 1.1Q5.8 -.5 8.6 2.1L12 5.9 12.7 8.7L10.3 9.4Q7.8 6.9 4.7 6.9L2.7 7.8Z",
      this.wash(.5, 9, "#8a1020", "#fb1420", "#de001a", "#7b0715", "#390f19"), .86);
    this.shape("M1.3 5.8Q2.3 1.4 6.4 1.1L5 2.4Q6.8 3.2 9.4 4.1L11.4 7.6L6.3 5.5Z", "#f71124", 0);
    this.line("M2.7 3.3Q4.6 .9 6.8 1.6M8.2 2.8L10.4 5", "#ff8271", .47);
    this.line("M1.9 5.6L4 4.4 3.6 5.6 6.4 6.4M10.4 7.3L11.6 7.7", "#9d0819", .44);
    this.line("M3.6 7.3Q6 5.5 11.1 9", "#151621", 1.05);
    this.line("M5.1 6.7L8.2 7", "#553539", .36);
    if (back) return;
    this.shape("M7.7 4.3L9.2 4 10.3 5.9 9 6.8 7.9 5.9Z", "#f79316", .36);
    this.line("M8.3 4.9L9.1 5.8 9.4 5.3", "#fff1a2", .65);
  }

  head(mood = 0) {
    const front = mood === 4;
    this.shape("M1.3 5.3Q.4 13.1 3 14.6L6.6 15.7L10.6 11.4 11.6 6.3 4.4 3.3Z", "#24191a");
    this.shape(front ? "M2.8 7L10.7 7.7 10 13.8 7.4 16.3H4.4L2.4 12Z" :
      "M4.3 6.9L10.6 8 10.5 10.9 11.5 12.2 10.2 12.8 10 15 8.1 16.4 5.5 16.1 3.6 13.6 3.5 9Z",
      this.wash(7, 16, "#672f21", "#e68941", "#ffd984", "#faab52", "#9a4e31"));
    this.shape("M4 9.2L6.5 8.5 6.1 10.4 5.3 10.7 6.2 13.5 8.3 15.6 6 15.4 4.3 13.4Z","#b35b32",0);
    this.line("M7.1 12.6L8.5 12.2 8.8 11.5M9.6 12L10.4 12.1","#fff2b7",.45);
    this.line(front ? "M3.2 9.1L5.6 10.1M7.2 10L9.6 9.5" : "M6.3 9.2L9.4 10 10.2 9.8",ink,.85);
    this.line(front ? "M3.7 10.5L5.3 10.8M7.5 10.8L9 10.6" : "M7.5 10.6L9.6 10.6","#fff6ce",.65);
    this.box(front ? 7.7 : 8.65,10.1,.8,1.2,ink);
    if (front) this.box(4.6,10.1,.8,1.2,ink);
    if (mood === 2) this.shape("M7.4 13.7L9.9 13.1 9.5 15 7.4 15.3Z","#602121",.58);
    else this.line(front ? "M4.9 13.8H7.5" : mood === 1 ? "M7.2 14.2L9.8 13.7" : "M7.1 13.8L9.7 13.6", "#522620",.5);
    this.line("M7.6 14.8L9 14.6","#ffda90",.44);
    this.shape("M1 7.2L3.1 5.6 5 7.2 4.2 9.8 3.7 12.8 2.2 13.3 .5 11.7Z",
      this.wash(6,13,"#10141b","#474938","#211d1c","#10141a"), .58);
    this.line("M1.4 9.7L2 8.2 3.7 8.5","#9b9f78",.52);
    this.line("M3.4 10.6L3.6 12.5","#dd9144",.69);
    this.cap();
  }

  rear() {
    this.shape("M.9 5Q-.3 9 3 11.4H9.8Q12.8 8 11.2 5Z","#221e1a");
    this.line("M3 8L4 10M5.5 7L6.1 10M8 8L8 10","#4a3829",.65);
    this.cap(true);
  }

  strap(x: number, y: number) {
    this.line(`M${x} ${y}l-2.7 2.4 -2.5 7.6`, ink, 2.4);
    this.line(`M${x} ${y}l-2.7 2.4 -2.5 7.6`, "#929341", 1.3);
    this.line(`M${x-2.8} ${y+3}l-1.2 3.7`, "#e4d66b", .48);
  }

  pack(w: number, h: number, rear = false) {
    const c = this.ctx;
    c.save();
    c.scale(w / 12, h / 16);
    this.shape("M.6 9L1.5 4Q3.1 .7 9.6 .5L11.6 2 11.2 14.2 8.2 15.5 3.8 14.9 1 13Z",
      this.wash(1,15,"#3f481b","#afb536","#7f8425","#535a1a","#343919"));
    this.line("M2.2 6L4 3 7.6 2","#e9df6d",.72);
    this.line("M1.9 9.6L4.2 11.5 9.6 11 10.4 7.6M2.9 12.6L8.2 13.6","#3f491a",.68);
    this.line("M1.4 7.4L4.4 8.3 11.2 7.6",ink,2);
    this.line("M1.5 7.2L4.5 8 10.8 7.4",rear ? "#586868" : "#a53b2c",1.18);
    if (rear) this.line("M2.1 7.6L4.5 8 10.7 7.3","#9e3523",.7);
    this.box(4.6,7.1,1.5,2,"#aca475");
    this.box(5,7.6,.8,.86,"#333423");
    c.restore();
  }

  coat() {
    this.shape("M.6 9L2.5 4.6 3.9 1 7 .5 13 3.4 14.6 6.3 13 11.2 14.5 16.4 2.2 16 2.8 12.3Z",
      this.wash(1,17,"#424c15","#9ca424","#697217","#444f13","#818728"));
    this.line("M8.7 6.6L8.4 13M9 10L12.4 9.6M1.9 8L5 12.7","#373c10",.73);
    this.line("M9 12.5L12 11.8M3 6L4.6 4.1","#c2bb51",.56);
    this.belt(2.4,12.1,11.2);
  }

  // 衣袖上保留红色臂章和折边。
  sleeve(x: number, y: number, angle = 0) {
    this.at(x,y,()=>{
      this.cloth("M.5 6L1.6 2.6Q3 0 6 .8L8.7 3 7.9 7.4 5.4 8.7 1.3 8Z",0,9);
      this.line("M1.6 5L2.7 2.6 5.4 1.5","#dfe568",.66);
      this.line("M1.5 7L5.4 7.7 7.5 6.5","#3a3b14",.8);
      this.shape("M2.4 3L5.6 2.7 5.9 5 2.3 5.7Z","#c91c16",.4);
      this.line("M2.9 3.5L5 3.2","#ff8452",.54);
    },1,1,angle);
  }

  hand(x: number, y: number, flip = false) {
    this.at(x,y,()=>{
      this.arm("M0 1L1.2 .1 3 .4 3.9 1.6 3 3.7 .8 3.6 .1 2.8Z",0,4);
      this.line("M1 2L1.7 3.1M2.2 1.9L2.6 2.9","#86432a",.47);
    },flip?-1:1,1);
  }

  // 灰绿的手持物分为前后两张小图。握持、抬起与闪光均遵循原帧顺序。
  prop(x: number, y: number, length: number, turn = 0) {
    this.at(x,y,()=>{
      this.shape("M.4 2L2.6 1 10.5 1.2 11 .3 12.5 .3 13 1.5H15.5V4.4H13L12.1 7H7.5L7 5.1 1 5.4Z",
        this.wash(1,7,"#c9ded5","#465a51","#1c3029","#11171a"),.86);
      this.line("M1.2 2.1L10.5 2M12.5 2.1L15 2.1","#e8f3ee",.68);
      this.line("M1 3.6H11.9M12.5 2V4.1M14.3 2.6V4.2",ink,.67);
      this.line("M8.4 5.3V6.1M10.1 5.3V6.1M11.5 5.3V6.1","#9daea8",.65);
    },length/16,1,turn);
  }

  stock(x: number, y: number, w: number, angle = 0) {
    this.at(x,y,()=>{
      this.shape("M.4 1.3L3 .4H12V5.4H4.6L1 6Z",
        this.wash(1,6,"#a7bbb5","#48584f","#16211f"),.83);
      this.line("M1.3 2H12","#dcebe1",.62);
      this.line("M4.7 3.4H12",ink,.7);
      this.line("M5 4.1V5M7 4.1V5","#7f8b83",.42);
    },w/12,1,angle);
  }

  spark(angle = 0) {
    this.at(0,0,()=>{
      this.shape("M0 5.7L5 5 4 3.6 8.5 4.2 10 3 12.2 4 19 5.6 12 7 9 8.4 5.3 7Z","#ff3623",0);
      this.shape("M2 5.5L8.2 4.7 11 4 16.6 5.6 10.8 6.8 7.3 6.5Z","#ffd552",0);
      this.line("M5 5.6L13.6 5.6","#fff9de",1.48);
      this.line("M4 8.8L2.2 10.3M4.1 2.3L3.3 .7M7 1L6.4 2","#ffca3b",.7);
    },1,1,angle);
  }

  // 依据原脚踝、膝盖和髋部坐标画裤腿。远腿压暗，左右交换时明暗跟着换边。
  leg(x: number, y: number, kx: number, ky: number, ax: number, ay: number, far: boolean, pads = false) {
    const path = `M${x} ${y}L${kx} ${ky} ${ax} ${ay}`;
    this.line(path, ink, 6.2);
    this.line(path, far ? "#464e17" : "#798322",4.65);
    this.line(`M${x-.5} ${y-.4}L${kx-.55} ${ky-.65} ${ax-.82} ${ay-.4}`,far ? "#717920" : "#b5bf38",2.45);
    this.line(`M${x-.9} ${y-.35}L${kx-1.3} ${ky-.7}`,far ? "#83852b" : "#f4ed88",.74);
    this.line(`M${kx-1.8} ${ky+.9}l2.3 .35 -1.1 1.25 2.1 .4`,far?"#242911":"#444711",.64);
    if (pads) this.knee(kx-1.8,ky-1,far);
  }

  stand(second = false, close = false, shift = 0) {
    this.leg(close ? 10:12,2,close ? 11:15,6,close?11:16,10,true,second);
    this.boot(close?9:13,9.4,close?6.6:7.2,true,true);
    this.leg(7+shift,1.4,6+shift,5,3.6+shift,10,false,second);
    this.boot(.5+shift,9.3,8,true);
    this.line(`M${2+shift} 10l.4 2.2`, "#bac4ad",.82);
  }

  kneel(second: boolean) {
    this.boot(.2,6.8,7,false,true);
    this.leg(10,2.3,7,8,5.8,8,true,second);
    this.leg(11,2,18,3,18,7,false,second);
    this.boot(16,7,8.7,true);
    this.line("M11 2.1L15.4 1.9","#e0da5a",.8);
  }

  swing() {
    this.leg(15,22,19,24,19,30,true);
    this.boot(15,28,9,true,true);
    this.leg(13,21,6,24,4,28,false);
    this.boot(0,27,6,false,false,-.82);
    this.at(12,4,()=>this.rear(),.91);
    this.at(7,10,()=>this.pack(13,13,true));
    this.arm("M7 13L2 18 2 21 8 20 10 14Z",13,21);
    this.sleeve(6,10);
    this.line("M2 1Q15 1 24 13","#8bada99a",2.1);
    this.line("M5 1Q17 3 23 11.9","#f9ffff",1.05);
    this.line("M21 12L23.5 13.6 22 15.6",ink,1.5);
  }

  curl() {
    this.cloth("M1 12L5 6 11 .8 18 1 23 5 25 13 22 19 16 22 8 21 3 18Z",1,21,true);
    this.leg(13,4,6,7,3,13,true);
    this.boot(7,.4,9,false,true,-.14);
    this.at(24,4,()=>this.pack(13,11,true),.96,.96,1.13);
    this.shape("M10 11Q18 7 22 14L20 20 13 22 8 19Z","#261b1a");
    this.arm("M10 15L14 14 18 18 15 21.6 10 20Z",14,22);
    this.line("M12 18L14 19","#5e271a",.8);
    this.shape("M23 11Q27 16 20 21.6L16.5 22.1 17.4 19.5Q21.5 17 21.1 13Z",
      this.wash(12,22,"#890811","#ff2424","#df0018","#721220"));
    this.line("M23.8 14Q24.2 17.6 20 20.4","#ff8267",.67);
    this.arm("M10 8L14 11 10 16 10 20 6 22 4.3 18.5 6 13Z",8,21);
    this.hand(6.2,18);
    this.line("M7 15L8.1 12 10 11","#fff4ad",.6);
    this.sleeve(8,5.5,.05);
  }

  tucked() {
    this.at(5,2,()=>this.rear(),.8);
    this.leg(8,9,4,12,6,18,true);
    this.leg(11,9,16,12,14,18,false);
    this.boot(3,18,6,true,true);
    this.boot(11,18,6,false);
    this.arm("M1 8L.5 15 4 15 6 7ZM15 7L19 10 19 16 16 16Z",7,16);
    this.at(3,6.2,()=>this.pack(14,15,true));
    this.line("M14 7L14.3 .5",ink,1);
    this.line("M6 14.3H15","#e54126",.7);
  }
}
