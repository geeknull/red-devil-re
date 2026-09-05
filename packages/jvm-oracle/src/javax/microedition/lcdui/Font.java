package javax.microedition.lcdui;

/**
 * javax.microedition.lcdui.Font 的 oracle 侧平台桩。
 *
 * ⚠️ 本文件**不是原版游戏字节码**，是 oracle harness 自备的 J2ME 平台实现（与 Graphics/Image 等同类）。
 * 原版 jar（reverse/game2/1-jar-unpacked）分毫未动——信任根仍是「原版字节码 + 明确记录的平台桩约定」。
 *
 * ── 为什么度量必须与 port 侧 shim 逐值相同（2026-08-16 修复）────────────────────────
 * 真机字模缺失是**固有盲区**：谁都不知道 Motorola E398 上一个汉字到底几像素宽，
 * oracle 与 port **都只能编造**（见 docs/jvm-oracle-保真审计.md 残余风险 #1，该盲区依旧存在）。
 * 但「两边都在编造」不等于「两边可以各编各的」：游戏的 drawWrappedLines 按 stringWidth 决定换行断点，
 * 两侧编造值不同 → **同一段文本被切成不同的行** → op 流分歧。实测（L4 开场 MissionDialog）：
 *   oracle `drawStr [嘿！这家伙怎么还在动？]`（汉字算 6px，11 字一行）
 *   port   `drawStr [嘿！这家伙怎么还在]`  （汉字算 13px，10 字就换行）
 * 此前把这归因为「字体度量盲区、结构性不可对拍」是**根因归属错误**——真正的病是
 * **两侧不共享同一个编造值**，与此前捞出的「两侧不共享时钟」完全同构，且同样工程可解：
 * 让平台桩复刻 shim 的度量契约即可。修完仍**无法判定谁对**（真机字模盲区不变），
 * 但「结构性不可对拍」降级为「可对拍，两侧同为编造值」，MissionDialog 等中文排版路径由此可进入覆盖。
 *
 * 契约来源：packages/j2me-shim/src/Font.ts（逐值对照，改任一侧都必须同步改另一侧）。
 */
public class Font {
    public static final int FACE_SYSTEM=0,FACE_MONOSPACE=32,FACE_PROPORTIONAL=64;
    public static final int STYLE_PLAIN=0,STYLE_BOLD=1,STYLE_ITALIC=2,STYLE_UNDERLINED=4;
    public static final int SIZE_SMALL=8,SIZE_MEDIUM=0,SIZE_LARGE=16;

    private final int face, style, size, px, cjkW, asciiW;

    private Font(int face,int style,int size){
        this.face=face; this.style=style; this.size=size;
        this.px=pxForSize(size);
        this.cjkW=this.px;                  // 中文全宽=字高
        this.asciiW=(int)(this.px/2.0+0.5); // ASCII 半宽（四舍五入）
    }

    /** 各尺寸的像素高度（与 shim pxForSize 同值）。 */
    private static int pxForSize(int size){
        if(size==SIZE_SMALL) return 12;
        if(size==SIZE_LARGE) return 16;
        return 13; // SIZE_MEDIUM / 默认
    }

    private static final java.util.HashMap<Integer,Font> CACHE=new java.util.HashMap<Integer,Font>();

    /** 对应 Font.getFont(face,style,size)，按 (face,style,size) 缓存（与 shim 一致）。 */
    public static Font getFont(int face,int style,int size){
        Integer key=Integer.valueOf((face<<16)|(style<<8)|(size&0xff));
        Font f=CACHE.get(key);
        if(f==null){ f=new Font(face,style,size); CACHE.put(key,f); }
        return f;
    }
    public static Font getDefaultFont(){ return getFont(FACE_SYSTEM,STYLE_PLAIN,SIZE_MEDIUM); }

    /** 单字符宽度：CJK/全角全宽，ASCII 半宽（与 shim charWidth 同规则）。 */
    public int charWidth(char c){ return c<=0xff ? asciiW : cjkW; }

    public int stringWidth(String s){
        if(s==null) return 0;
        int w=0;
        for(int i=0;i<s.length();i++) w+=charWidth(s.charAt(i));
        return w;
    }

    public int substringWidth(String s,int off,int len){
        if(s==null) return 0;
        int w=0;
        for(int i=0;i<len;i++) w+=charWidth(s.charAt(off+i));
        return w;
    }

    public int charsWidth(char[] chars,int off,int len){
        int w=0;
        for(int i=0;i<len;i++) w+=charWidth(chars[off+i]);
        return w;
    }

    public int getHeight(){ return px+1; }          // J2ME getHeight 含行距
    public int getBaselinePosition(){ return px-2; }
    public int getSize(){ return size; }
    public int getFace(){ return face; }
    public int getStyle(){ return style; }
}
