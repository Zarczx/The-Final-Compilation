package utils;

/**
 * Browser version of SoundUtil, used only by the website build (web/build.mjs).
 * Same calls as src/utils/SoundUtil.java; the sound itself is played by the page (web/site/play.js).
 */
public class SoundUtil {

    private static native void nativePlay(String name, float volume);
    private static native void nativeLoop(int channel, String name, float volume);
    private static native void nativeStop(int channel);
    private static native void nativeStopSfx();
    private static native void nativeFade(int durationMs);
    private static native void nativeReady();
    private static native void nativeLoading();

    /** A slow step follows: the page shows its loading screen. */
    public static void loading() { nativeLoading(); }

    /** The screen is up: the page takes its loading screen away. */
    public static void ready() { nativeReady(); }

    public static void play(String relativePath) { nativePlay(relativePath, 1.0f); }
    public static void play(String relativePath, float volume) { nativePlay(relativePath, volume); }
    public static void stopSFX() { nativeStopSfx(); }

    public static void playLoop(String relativePath) { nativeLoop(1, relativePath, 1.0f); }
    public static void playLoop(String relativePath, float volume) { nativeLoop(1, relativePath, volume); }
    public static void stopLoop() { nativeStop(1); }

    public static void playLoop2(String relativePath, float volume) { nativeLoop(2, relativePath, volume); }
    public static void stopLoop2() { nativeStop(2); }

    public static void playLoop2Delayed(String relativePath, float volume, int delayMs) {
        later(delayMs, () -> playLoop2(relativePath, volume));
    }

    public static void playDelayed(String relativePath, int delayMs) {
        later(delayMs, () -> play(relativePath));
    }

    public static void playDelayed(String relativePath, int delayMs, float volume) {
        later(delayMs, () -> play(relativePath, volume));
    }

    public static void fadeOutLoop(int durationMs) { nativeFade(durationMs); }

    private static void later(int delayMs, Runnable task) {
        new Thread(() -> {
            try { Thread.sleep(delayMs); } catch (InterruptedException ignored) {}
            task.run();
        }).start();
    }
}
