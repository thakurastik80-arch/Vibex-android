
package com.venomx.assistant;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.media.AudioManager;
import android.content.Intent;
import android.provider.Settings;
import android.hardware.camera2.CameraManager;
import android.widget.Toast;

public class MainActivity extends Activity {

    WebView web;
    boolean torchOn = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);

        web.addJavascriptInterface(new VenomBridge(), "VenomAndroid");
        web.setWebViewClient(new WebViewClient());

        setContentView(web);

        web.loadUrl("https://venom-x-aastik.vercel.app");
    }

    public class VenomBridge {

        @JavascriptInterface
        public void torch(boolean on) {
            runOnUiThread(() -> {
                try {
                    CameraManager camera =
                        (CameraManager)getSystemService(CAMERA_SERVICE);

                    String id = camera.getCameraIdList()[0];
                    camera.setTorchMode(id, on);
                    torchOn = on;

                    Toast.makeText(MainActivity.this,
                        on ? "Torch ON" : "Torch OFF",
                        Toast.LENGTH_SHORT).show();

                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                        "Torch unavailable",
                        Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void volumeUp() {
            AudioManager audio =
                (AudioManager)getSystemService(AUDIO_SERVICE);

            audio.adjustVolume(
                AudioManager.ADJUST_RAISE,
                AudioManager.FLAG_SHOW_UI
            );
        }

        @JavascriptInterface
        public void volumeDown() {
            AudioManager audio =
                (AudioManager)getSystemService(AUDIO_SERVICE);

            audio.adjustVolume(
                AudioManager.ADJUST_LOWER,
                AudioManager.FLAG_SHOW_UI
            );
        }

        @JavascriptInterface
        public void openSettings() {
            startActivity(new Intent(Settings.ACTION_SETTINGS));
        }

        @JavascriptInterface
        public void openYouTube() {
            Intent intent = getPackageManager()
                .getLaunchIntentForPackage("com.google.android.youtube");

            if (intent != null) {
                startActivity(intent);
            } else {
                Toast.makeText(MainActivity.this,
                    "YouTube app not found",
                    Toast.LENGTH_SHORT).show();
            }
        }
    }
}
