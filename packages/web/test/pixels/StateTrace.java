package tjge;

import java.lang.reflect.Field;
import java.util.StringJoiner;

/** 在 paint 返回后读取原包状态，列顺序见 state.ts。空列表示此代没有该字段或对象尚未创建。 */
public final class StateTrace {
    private StateTrace() {}

    // 两个原包均以 tjge.a 为画布，玩家和其直接父类分别为 f/g、g/h。
    // 明确指定声明类，避免混淆后的同名字段互相遮蔽。字段不存在时让回放直接报错。
    private static Object read(Class<?> type, Object owner, String name) throws ReflectiveOperationException {
        Field field = type.getDeclaredField(name);
        field.setAccessible(true);
        return field.get(owner);
    }

    private static void fields(StringJoiner row, Class<?> type, Object owner, String... names)
            throws ReflectiveOperationException {
        for (String name : names) {
            row.add(owner == null || name == null ? "" : read(type, owner, name).toString());
        }
    }

    public static String capture(tjge.a screen, boolean first, boolean campaign) throws Exception {
        StringJoiner row = new StringJoiner(",");
        Class<?> canvas = screen.getClass();
        // 帧号、界面、关卡、界面内计数、菜单选项、场景阶段、镜头和输入。
        if (first) {
            fields(row, canvas, screen, "o", "p", "x", "w", "y", null, "r", "s", "t", "u");
            fields(row, canvas, screen, "q", null, "ao", "an");
            int[] keys = (int[]) read(canvas, null, "am");
            for (int key : keys) row.add(Integer.toString(key));
        } else {
            fields(row, canvas, screen, "i", "b", "k", "j", "l");
            Object scene = read(canvas, screen, "z");
            fields(row, scene == null ? null : scene.getClass(), scene, "w");
            fields(row, canvas, screen, "m", "n", "o", "p");
            fields(row, canvas, screen, "d", "c", null, null, null, null, null, null);
        }

        Object player = read(canvas, screen, first ? "j" : "y");
        Class<?> actor = player == null ? null : player.getClass();
        Class<?> base = actor == null ? null : actor.getSuperclass();
        // 坐标、实际速度、目标速度、加速度均保留原始定点整数。动作码含翻转高位。
        if (first) {
            fields(row, base, player, "C", "D", "E", "F", "G", "H", "I", "J", "t", "v");
            fields(row, actor, player, "c", "a", "e", "k", "l", "j");
        } else {
            fields(row, base, player, "u", "v", "w", "x", "y", "z", "A", "B", "k", "n", "l", "G");
            fields(row, actor, player, "T", "U");
            int[] ammo = player == null ? null : (int[]) read(actor, null, "e");
            row.add(player == null ? "" : Integer.toString(ammo[(int) read(actor, player, "U")]));
            row.add(player == null ? "" : Integer.toString(ammo[2]));
        }

        byte[] save = (byte[]) (first ? read(canvas, null, "Q") : read(GameMIDlet.class, null, "k"));
        for (int i = 0; i < 5; i++) row.add(i < save.length ? Byte.toString(save[i]) : "");
        if (campaign) {
            Object boss = first ? read(canvas, screen, "n") : read(tjge.c.class, null, "f");
            Class<?> parent = tjge.c.class.getSuperclass();
            fields(row, parent, boss, first ? "C" : "u", first ? "D" : "v");
            fields(row, tjge.c.class, boss, first ? "f" : "c", first ? "g" : null);
        }
        return row.toString();
    }
}
