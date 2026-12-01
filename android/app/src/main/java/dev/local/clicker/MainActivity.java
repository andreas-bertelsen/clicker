package dev.local.clicker;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.ArrayDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int BACKGROUND = Color.rgb(20, 21, 28);
    private static final int FOREGROUND = Color.rgb(243, 243, 250);
    private static final int SECONDARY = Color.rgb(183, 184, 199);

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final ArrayDeque<String> turns = new ArrayDeque<>();
    private final Runnable poll = this::checkConnection;
    private LinearLayout pairing;
    private LinearLayout remote;
    private LinearLayout pocket;
    private EditText linkField;
    private TextView status;
    private TextView pocketStatus;
    private Button next;
    private Button previous;
    private PairingLink link;
    private boolean foreground;
    private boolean pocketMode;
    private boolean connected;
    private boolean inFlight;
    private boolean revoked;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout screen = new LinearLayout(this);
        screen.setOrientation(LinearLayout.VERTICAL);
        screen.setBackgroundColor(BACKGROUND);
        setContentView(screen);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        screen.addView(scroll, new LinearLayout.LayoutParams(-1, -1));

        LinearLayout content = column();
        content.setPadding(dp(24), dp(24), dp(24), dp(24));
        scroll.addView(content);
        TextView title = text("Clicker", 32);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        content.addView(title);

        pairing = column();
        remote = column();
        pocket = column();
        content.addView(pairing);
        content.addView(remote);
        content.addView(pocket);

        pairing.addView(text("Paste the pairing link from Clicker on your computer.", 16));
        linkField = new EditText(this);
        linkField.setHint("Pairing link");
        linkField.setSingleLine(true);
        linkField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        pairing.addView(linkField, new LinearLayout.LayoutParams(-1, -2));
        pairing.addView(button("Connect", this::connect));
        if (Intent.ACTION_SEND.equals(getIntent().getAction())) {
            linkField.setText(getIntent().getCharSequenceExtra(Intent.EXTRA_TEXT));
        }

        status = text("Connecting…", 16);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        remote.addView(status);
        next = button("Next slide", () -> turn("next"));
        next.setTextSize(22);
        next.setMinimumHeight(dp(125));
        next.setBackgroundTintList(ColorStateList.valueOf(Color.rgb(185, 180, 255)));
        next.setTextColor(BACKGROUND);
        previous = button("Previous", () -> turn("previous"));
        remote.addView(next);
        remote.addView(previous);
        remote.addView(button("Pocket mode", () -> setPocketMode(true)));
        remote.addView(button("Pair another computer", this::unpair));

        pocket.addView(text("Volume up goes forward. Volume down goes back.", 16));
        pocketStatus = text("Connecting…", 16);
        pocket.addView(pocketStatus);
        Button unlock = button("Hold to exit pocket mode", () -> {});
        unlock.setOnLongClickListener(view -> {
            setPocketMode(false);
            return true;
        });
        pocket.addView(unlock);

        if (state != null) {
            linkField.setText(state.getString("linkField"));
            String savedLink = state.getString("pairingLink");
            if (savedLink != null) {
                link = PairingLink.parse(savedLink);
                setPocketMode(state.getBoolean("pocketMode"));
            }
        }
        updateControls();
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView text(String label, int size) {
        TextView view = new TextView(this);
        view.setText(label);
        view.setTextSize(size);
        view.setTextColor(size >= 24 ? FOREGROUND : SECONDARY);
        view.setPadding(0, dp(8), 0, dp(12));
        return view;
    }

    private Button button(String label, Runnable action) {
        Button button = new Button(this);
        button.setLayoutParams(new LinearLayout.LayoutParams(-1, -2));
        button.setAllCaps(false);
        button.setGravity(Gravity.CENTER);
        button.setMinHeight(dp(56));
        button.setText(label);
        button.setOnClickListener(view -> action.run());
        return button;
    }

    private void updateControls() {
        pairing.setVisibility(link == null ? View.VISIBLE : View.GONE);
        remote.setVisibility(link != null && !pocketMode ? View.VISIBLE : View.GONE);
        pocket.setVisibility(pocketMode ? View.VISIBLE : View.GONE);
        next.setEnabled(connected);
        previous.setEnabled(connected);
        next.setAlpha(connected ? 1f : 0.5f);
    }

    private void showStatus(String message) {
        status.setText(message);
        pocketStatus.setText(message);
        updateControls();
    }

    private void connect() {
        try {
            link = PairingLink.parse(linkField.getText().toString());
        } catch (IllegalArgumentException error) {
            linkField.setError("Paste the full pairing link, including the text after #.");
            return;
        }
        InputMethodManager keyboard = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        keyboard.hideSoftInputFromWindow(linkField.getWindowToken(), 0);
        revoked = false;
        showStatus("Connecting…");
        checkConnection();
    }

    private void unpair() {
        ui.removeCallbacks(poll);
        turns.clear();
        link = null;
        connected = false;
        revoked = false;
        updateControls();
    }

    private void setPocketMode(boolean enabled) {
        pocketMode = enabled;
        if (!enabled) turns.clear();
        WindowManager.LayoutParams attributes = getWindow().getAttributes();
        attributes.screenBrightness = enabled ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        getWindow().setAttributes(attributes);
        if (enabled) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        updateControls();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (pocketMode && (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN)) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                turn(code == KeyEvent.KEYCODE_VOLUME_UP ? "next" : "previous");
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        checkConnection();
    }

    @Override
    protected void onPause() {
        foreground = false;
        turns.clear();
        ui.removeCallbacks(poll);
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("linkField", linkField.getText().toString());
        if (link != null) state.putString("pairingLink", link.origin + "/#" + link.token);
        state.putBoolean("pocketMode", pocketMode);
    }

    @Override
    protected void onDestroy() {
        network.shutdownNow();
        super.onDestroy();
    }

    private void turn(String direction) {
        if (!foreground || !connected || turns.size() >= 3) return;
        turns.addLast(direction);
        checkConnection();
    }

    private void checkConnection() {
        if (!foreground || link == null || revoked || inFlight) return;
        ui.removeCallbacks(poll);
        PairingLink current = link;
        String direction = turns.pollFirst();
        inFlight = true;
        network.execute(() -> {
            int code = request(current, direction);
            ui.post(() -> {
                inFlight = false;
                if (!foreground || link == null) return;
                if (current == link) renderResult(code, direction);
                if (current != link || !turns.isEmpty()) checkConnection();
                else if (!revoked) ui.postDelayed(poll, 4000);
            });
        });
    }

    private int request(PairingLink current, String direction) {
        HttpURLConnection connection = null;
        try {
            String path = direction == null ? "/api/status" : "/api/turn/" + direction;
            connection = (HttpURLConnection) new URL(current.origin + path).openConnection(Proxy.NO_PROXY);
            connection.setConnectTimeout(2500);
            connection.setReadTimeout(6500);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestMethod(direction == null ? "GET" : "POST");
            connection.setRequestProperty("Authorization", "Bearer " + current.token);
            return connection.getResponseCode();
        } catch (IOException error) {
            return 0;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void renderResult(int code, String direction) {
        connected = code == 204 || code == 409 || code == 503;
        if (code != 204) turns.clear();
        switch (code) {
            case 204:
                showStatus(direction == null ? "Connected" : "next".equals(direction) ? "Next sent" : "Previous sent");
                break;
            case 401:
                revoked = true;
                showStatus("Pair again with the current link.");
                break;
            case 423:
                showStatus("Paused on the computer.");
                break;
            case 409:
                showStatus("Clicker is busy. Try again.");
                break;
            case 503:
                showStatus("Couldn’t send the key. Release any held keys or check keyboard permissions on the computer.");
                break;
            default:
                showStatus("Disconnected. Check Clicker and your Wi-Fi.");
        }
    }
}
