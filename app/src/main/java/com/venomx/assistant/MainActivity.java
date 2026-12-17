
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

public class MainActivity extends Activity {

    WebView web;
    private static final int MIC_REQUEST = 101;
    private PermissionRequest pendingRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);

        web.addJavascriptInterface(new VenomBridge(), "VenomAndroid");

        web.setWebViewClient(new WebViewClient());

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean trusted =
                        request.getOrigin().toString()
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

    @Override
    public void onRequestPermissionsResult(
        int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);

        if (requestCode == MIC_REQUEST && pendingRequest != null) {
            if (results.length > 0 &&
                results[0] == PackageManager.PERMISSION_GRANTED) {
                pendingRequest.grant(pendingRequest.getResources());
            } else {
                pendingRequest.deny();
            }
            pendingRequest = null;
        }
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
                    Toast.makeText(MainActivity.this,
                        on ? "Torch ON" : "Torch OFF",
                        Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                        "Torch unavailable", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void volumeUp() {
            AudioManager audio =
                (AudioManager)getSystemService(AUDIO_SERVICE);
            audio.adjustVolume(AudioManager.ADJUST_RAISE,
                AudioManager.FLAG_SHOW_UI);
        }

        @JavascriptInterface
        public void volumeDown() {
            AudioManager audio =
                (AudioManager)getSystemService(AUDIO_SERVICE);
            audio.adjustVolume(AudioManager.ADJUST_LOWER,
                AudioManager.FLAG_SHOW_UI);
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
            else Toast.makeText(MainActivity.this,
                "YouTube app not found", Toast.LENGTH_SHORT).show();
        }
    }
}


