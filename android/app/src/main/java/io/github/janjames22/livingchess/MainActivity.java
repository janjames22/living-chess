package io.github.janjames22.livingchess;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Chrome sends "cancel" to an open window by itself, but the browser inside an app does not.
    // src/ui/Dialog.tsx listens for it. The answer is whether a window was open
    private static final String CLOSE_WINDOW =
        "(() => {" +
        "  const top = [...document.querySelectorAll('dialog[open]')].at(-1);" +
        "  top?.dispatchEvent(new Event('cancel', { cancelable: true }));" +
        "  return top !== undefined" +
        "})()";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (getBridge() == null) {
                        finish(); // this phone has no browser to show the game with
                        return;
                    }
                    getBridge().getWebView().evaluateJavascript(CLOSE_WINDOW, (wasOpen) -> {
                        if (!"true".equals(wasOpen)) moveTaskToBack(true);
                    });
                }
            }
        );
    }
}
