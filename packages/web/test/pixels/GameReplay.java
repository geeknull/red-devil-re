// 放在游戏同一包，直接访问原版画布和定时线程。只在临时目录编译。
package tjge;

import java.io.BufferedOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Scanner;
import javax.microedition.rms.RecordStore;
import org.recompile.mobile.Mobile;
import org.recompile.mobile.MobilePlatform;

/** 在 FreeJ2ME-Plus 1.52 的 LCDUI 上逐帧运行原包，避免实时按键错过逻辑帧。 */
public final class GameReplay {
    public static void main(String[] args) {
        try {
            run(args);
        } catch (Throwable error) {
            error.printStackTrace();
            System.exit(1);
        }
        System.exit(0); // 模拟器有自己的非守护线程
    }

    private static void run(String[] args) throws Exception {
        int[] frames = Arrays.stream(args[0].split(",")).mapToInt(Integer::parseInt).toArray();
        int length = Integer.parseInt(args[1]);
        boolean first = args[2].equals("1");
        int[] settlements = args[3].isEmpty() ? new int[0]
            : Arrays.stream(args[3].split(",")).mapToInt(Integer::parseInt).toArray();
        int width = 176, height = first ? 208 : 204;
        MobilePlatform.isLibretro = true;
        Mobile.setPlatform(new MobilePlatform(width, height), () -> {});
        Mobile.sound = false;
        if (!Mobile.getPlatform().load(Path.of("game.jar").toUri().toString())) {
            throw new IllegalStateException("FreeJ2ME 未加载游戏 JAR");
        }
        Mobile.sound = false;

        try (Scanner input = new Scanner(Path.of("input.txt"));
             var states = Files.newBufferedWriter(Path.of("states.csv"));
             var saves = Files.newBufferedWriter(Path.of("saves.csv"));
             var out = new BufferedOutputStream(Files.newOutputStream(Path.of("frames.rgb")))) {
            long seed = input.nextLong();
            String storeName = first ? "TGS_CT" : "REDDEVIL2";
            boolean campaign = input.hasNext("empty");
            if (campaign) {
                input.next(); // 连续通关用全新临时目录，首次读写完全交给游戏。
            } else {
                byte[] save = new byte[first ? 3 : 5];
                for (int i = 0; i < save.length; i++) save[i] = (byte) input.nextInt();
                var store = RecordStore.openRecordStore(storeName, true);
                store.addRecord(save, 0, save.length);
                store.closeRecordStore();
            }

            var screen = new GameMIDlet().a;
            // 两个原包的画布类都叫 tjge.a，定时线程、帧计数和状态字段的混淆名不同。
            // 不调用异步 setCurrent。停止构造器启动的循环，再独占画布。
            var timerField = screen.getClass().getDeclaredField(first ? "aa" : "w");
            timerField.setAccessible(true);
            Thread timer = (Thread) timerField.get(screen);
            timerField.set(screen, null);
            timer.interrupt();
            timer.join(2000);
            if (timer.isAlive()) throw new IllegalStateException("游戏定时线程未退出");
            GameMIDlet.c.setSeed(seed);

            var counter = screen.getClass().getDeclaredField(first ? "o" : "i");
            byte[] rgb = new byte[width * height * 3];
            int next = input.hasNext() ? input.nextInt() : -1;
            var uiField = screen.getClass().getDeclaredField(first ? "p" : "b");
            uiField.setAccessible(true);
            int previous = -1;
            int index = 0;
            for (int f = 0; f < length; f++) {
                // 只有定向结算测试传入此参数。正常回放全部由按键驱动。
                int level = Arrays.binarySearch(settlements, f);
                if (level >= 0) ResultEntry.enter(screen, first, level);
                while (next == f) {
                    int code = input.nextInt();
                    if (input.nextInt() == 1) screen.keyPressed(code);
                    else screen.keyReleased(code);
                    next = input.hasNext() ? input.nextInt() : -1;
                }
                // 与模拟器 Canvas.repaintRequest 相同，先重置整屏绘图状态，再调用原版 paint。
                screen.graphics.reset(0, 0, width, height);
                screen.paint(screen.graphics);
                if (counter.getInt(screen) != f + 1) throw new IllegalStateException("原版帧号错位 F" + f);
                states.write(StateTrace.capture(screen, first, campaign));
                states.write('\n');
                if (campaign) {
                    int ui = uiField.getInt(screen);
                    if (previous == 16 && (ui == 2 || (!first && ui == 21))) {
                        var progress = RecordStore.openRecordStore(storeName, false);
                        saves.write(Integer.toString(f));
                        for (byte value : progress.getRecord(1)) saves.write("," + value);
                        saves.write('\n');
                        progress.closeRecordStore();
                    }
                    previous = ui;
                }
                if (index >= frames.length || frames[index] != f) continue;
                index++;
                int i = 0;
                for (int pixel : screen.platformImage.getDataBuffer()) {
                    rgb[i++] = (byte) (pixel >> 16);
                    rgb[i++] = (byte) (pixel >> 8);
                    rgb[i++] = (byte) pixel;
                }
                if (i != rgb.length) throw new IllegalStateException("原版画布尺寸异常");
                out.write(rgb);
            }
            var store = RecordStore.openRecordStore(storeName, false);
            // 空存档的动作短回放会在首次结算前结束，此时原包还没写过第 1 条记录。
            Files.write(Path.of("saved.bin"), store.getNumRecords() == 0 ? new byte[0] : store.getRecord(1));
            store.closeRecordStore();
            if (index != frames.length || next != -1) throw new IllegalStateException("存在未采样的帧或未处理的按键");
        }
    }
}
