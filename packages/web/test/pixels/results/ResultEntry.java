package tjge;

/** 只模拟从当前关进入胜利结算，不改关号、存档、统计或结算后的状态。 */
public final class ResultEntry {
    private ResultEntry() {}

    public static void enter(tjge.a screen, boolean first, int expectedLevel) throws Exception {
        Class<?> canvas = screen.getClass();
        int state = canvas.getDeclaredField(first ? "p" : "b").getInt(screen);
        int level = canvas.getDeclaredField(first ? "x" : "k").getInt(screen);
        if (state != 10 || level != expectedLevel) {
            throw new IllegalStateException("无法结算关卡 " + expectedLevel + "，当前关卡 " + level + "，状态 " + state);
        }
        if (first) {
            // 一代没有独立结算函数。复现原版 paint case 19 结束时的三项赋值。
            canvas.getDeclaredField("p").setInt(screen, 16);
            canvas.getDeclaredField("q").setInt(screen, 0);
            canvas.getDeclaredField("w").setInt(screen, 0);
        } else {
            canvas.getDeclaredMethod("a", boolean.class).invoke(screen, true);
        }
    }
}
