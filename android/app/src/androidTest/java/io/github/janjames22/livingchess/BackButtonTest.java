package io.github.janjames22.livingchess;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.accessibilityservice.AccessibilityService;
import android.os.SystemClock;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Presses the phone's real back button. Needs a phone or an emulator: ./gradlew connectedDebugAndroidTest */
@RunWith(AndroidJUnit4.class)
public class BackButtonTest {

    private static final String OPEN_WINDOWS = "document.querySelectorAll('dialog[open]').length";

    @Test
    public void closesTheOpenWindowFirstAndThenLeavesTheGame() throws Exception {
        try (ActivityScenario<MainActivity> app = ActivityScenario.launch(MainActivity.class)) {
            waitFor(app, "document.querySelectorAll('.controls button').length > 0", "true");
            ask(app, "[...document.querySelectorAll('.controls button')].at(-1).click()");
            waitFor(app, OPEN_WINDOWS, "1");

            pressBack();
            waitFor(app, OPEN_WINDOWS, "0");
            assertEquals(Lifecycle.State.RESUMED, app.getState());

            pressBack();
            long end = SystemClock.uptimeMillis() + 5000;
            while (app.getState() == Lifecycle.State.RESUMED && SystemClock.uptimeMillis() < end) SystemClock.sleep(100);
            assertTrue("the game is still on the screen", app.getState() != Lifecycle.State.RESUMED);
        }
    }

    private static void pressBack() {
        InstrumentationRegistry.getInstrumentation()
            .getUiAutomation()
            .performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK);
    }

    private static void waitFor(ActivityScenario<MainActivity> app, String question, String answer) throws Exception {
        long end = SystemClock.uptimeMillis() + 15000;
        String last = ask(app, question);
        while (!answer.equals(last) && SystemClock.uptimeMillis() < end) {
            SystemClock.sleep(100);
            last = ask(app, question);
        }
        assertEquals(question, answer, last);
    }

    private static String ask(ActivityScenario<MainActivity> app, String script) throws Exception {
        CompletableFuture<String> answer = new CompletableFuture<>();
        app.onActivity((activity) -> activity.getBridge().getWebView().evaluateJavascript(script, answer::complete));
        return answer.get(10, TimeUnit.SECONDS);
    }
}
