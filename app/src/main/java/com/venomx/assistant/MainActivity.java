
package com.venomx.assistant;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.media.AudioManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.Manifest;
import android.provider.Settings;
import android.hardware.camera2.CameraManager;
import android.widget.Toast;
import android.speech.tts.TextToSpeech;
import java.util.Locale;

public class MainActivity extends Activity {

    WebView web;
    TextToSpeech tts;
    boolean ttsReady = false;

    private static final int MIC_REQUEST = 101;
    private PermissionRequest pendingRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                int result = tts.setLanguage(new Locale("hi", "IN"));
                ttsReady = result != TextToSpeech.LANG_MISSING_DATA
                        && result != TextToSpeech.LANG_NOT_SUPPORTED;
            }
        });

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);

        web.addJavascriptInterface(new VenomBridge(), "VenomAndroid");
        web.setWebViewClient(new WebViewClient());

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean trusted = request.getOrigin().toString()
                            .startsWith("https://venom-x-aastik.vercel.app");

                    if (!trusted) {
                        request.deny();
                        return;
                    }

                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                            == PackageManager.PERMISSION_GRANTED) {
                        request.grant(request.getResources());
                    } else {
                        pendingRequest = request;
                        requestPermissions(
                                new String[]{Manifest.permission.RECORD_AUDIO},
                                MIC_REQUEST
                        );
                    }
                });
            }
        });

        setContentView(web);
        web.loadUrl("https://venom-x-aastik.vercel.app");
    }

    public class VenomBridge {

        @JavascriptInterface
        public void speak(String text) {
            runOnUiThread(() -> {
                if (ttsReady && text != null && !text.trim().isEmpty()) {
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "VENOM_REPLY");
                }
            });
        }

        @JavascriptInterface
        public void torch(boolean on) {
            runOnUiThread(() -> {
                try {
                    CameraManager camera =
                            (CameraManager) getSystemService(CAMERA_SERVICE);
                    String id = camera.getCameraIdList()[0];
                    camera.setTorchMode(id, on);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Torch unavailable",
                            Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void volumeUp() {
            AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
            audio.adjustVolume(AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI);
        }

        @JavascriptInterface
        public void volumeDown() {
            AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
            audio.adjustVolume(AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI);
        }

        @JavascriptInterface
        public void openSettings() {
            startActivity(new Intent(Settings.ACTION_SETTINGS));
        }

        @JavascriptInterface
        public void openYouTube() {
            Intent intent = getPackageManager()
                    .getLaunchIntentForPackage("com.google.android.youtube");
            if (intent != null) startActivity(intent);
            else Toast.makeText(MainActivity.this, "YouTube app not found",
                    Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
