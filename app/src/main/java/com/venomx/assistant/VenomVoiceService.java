package com.venomx.assistant;

import android.app.Service;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.IBinder;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.Manifest;
import android.content.pm.PackageManager;
import android.speech.SpeechRecognizer;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONObject;

import java.net.URL;
import java.net.HttpURLConnection;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class VenomVoiceService extends Service {

    private static final String CHANNEL = "venom_voice_channel";
    private static final int NOTIFICATION_ID = 606;
    private static final String API_URL =
        "https://venom-x-aastik.vercel.app/api/chat";

    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private boolean running = false;
    private boolean listening = false;
    private boolean ttsReady = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService network =
        Executors.newSingleThreadExecutor();

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                tts.setLanguage(new Locale("hi", "IN"));
                tts.setOnUtteranceProgressListener(
                    new UtteranceProgressListener() {
                        @Override
                        public void onStart(String id) {}

                        @Override
                        public void onDone(String id) {
                            handler.postDelayed(() -> {
                                if (running) startListening();
                            }, 700);
                        }

                        @Override
                        public void onError(String id) {
                            handler.post(() -> {
                                if (running) startListening();
                            });
                        }
                    }
                );
                ttsReady = true;
                handler.post(() -> startListening());
            }
        });
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL, "VENOM Voice",
                NotificationManager.IMPORTANCE_LOW
            );
            getSystemService(NotificationManager.class)
                .createNotificationChannel(channel);
        }
    }

    private Notification buildNotification() {
        Intent stop = new Intent(this, VenomVoiceService.class);
        stop.setAction("STOP_VENOM");

        PendingIntent pendingStop = PendingIntent.getService(
            this, 1, stop,
            PendingIntent.FLAG_UPDATE_CURRENT |
            PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL)
            : new Notification.Builder(this);

        return builder
            .setContentTitle("VENOM X V7 Active")
            .setContentText("Voice assistant is active. Tap Stop to disable.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .addAction(android.R.drawable.ic_media_pause, "STOP", pendingStop)
            .setOngoing(true)
            .build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "STOP_VENOM".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            stopSelf();
            return START_NOT_STICKY;
        }

        running = true;
        startForeground(NOTIFICATION_ID, buildNotification());
        startListening();

        return START_NOT_STICKY;
    }

    private void startListening() {
        if (!running || listening || !ttsReady) return;

        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            speak("Speech recognition available nahi hai.");
            return;
        }

        listening = true;
        recognizer = SpeechRecognizer.createSpeechRecognizer(this);

        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(android.os.Bundle b) {}
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float rms) {}
            @Override public void onBufferReceived(byte[] b) {}
            @Override public void onEndOfSpeech() {}

            @Override
            public void onError(int error) {
                releaseRecognizer();
                handler.postDelayed(() -> startListening(), 1500);
            }

            @Override
            public void onResults(android.os.Bundle results) {
                ArrayList<String> matches =
                    results.getStringArrayList(
                        SpeechRecognizer.RESULTS_RECOGNITION
                    );

                releaseRecognizer();

                if (matches != null && !matches.isEmpty()) {
                    String command = matches.get(0).toLowerCase(Locale.ROOT);

                    if (command.contains("youtube") &&
                        (command.contains("open") || command.contains("kholo") ||
                         command.contains("khol") || command.contains("chalao"))) {
                        openApp("com.google.android.youtube", "YouTube");
                    } else {
                        askGemini(matches.get(0));
                    }
                } else {
                    handler.postDelayed(() -> startListening(), 1000);
                }
            }

            @Override public void onPartialResults(android.os.Bundle b) {}
            @Override public void onEvent(int event, android.os.Bundle b) {}
        });

        Intent intent = new Intent(
            RecognizerIntent.ACTION_RECOGNIZE_SPEECH
        );
        intent.putExtra(
            RecognizerIntent.EXTRA_LANGUAGE, "hi-IN"
        );
        intent.putExtra(
            RecognizerIntent.EXTRA_LANGUAGE_MODEL,
            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
        );

        try {
            recognizer.startListening(intent);
        } catch (Exception e) {
            releaseRecognizer();
            handler.postDelayed(() -> startListening(), 1500);
        }
    }

    private void releaseRecognizer() {
        listening = false;
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
    }

    private void openApp(String packageName, String appName) {
        try {
            Intent launchIntent =
                getPackageManager().getLaunchIntentForPackage(packageName);

            if (launchIntent == null) {
                speak(appName + " app nahi mili.");
                return;
            }

            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(launchIntent);
            speak(appName + " khol raha hoon.");

        } catch (Exception e) {
            speak(appName + " open nahi ho paya.");
        }
    }

    private void askGemini(String message) {
        network.execute(() -> {
            String answer;

            try {
                URL url = new URL(API_URL);
                HttpURLConnection connection =
                    (HttpURLConnection) url.openConnection();

                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                connection.setDoOutput(true);
                connection.setRequestProperty(
                    "Content-Type", "application/json"
                );

                JSONObject body = new JSONObject();
                body.put("message", message);

                try (OutputStream output = connection.getOutputStream()) {
                    output.write(
                        body.toString().getBytes(StandardCharsets.UTF_8)
                    );
                }

                int status = connection.getResponseCode();

                InputStream stream = status >= 200 && status < 300
                    ? connection.getInputStream()
                    : connection.getErrorStream();

                ByteArrayOutputStream buffer =
                    new ByteArrayOutputStream();

                byte[] data = new byte[1024];
                int count;

                while ((count = stream.read(data)) != -1) {
                    buffer.write(data, 0, count);
                }

                stream.close();

                JSONObject response = new JSONObject(
                    buffer.toString("UTF-8")
                );

                if (status >= 200 && status < 300) {
                    answer = response.optString(
                        "reply", "Mujhe jawab nahi mila."
                    );
                } else {
                    answer = "Gemini server mein problem hai.";
                }

                connection.disconnect();

            } catch (Exception e) {
                answer = "Internet ya AI server connection mein problem hai.";
            }

            String finalAnswer = answer;

            handler.post(() -> {
                if (running) speak(finalAnswer);
            });
        });
    }

    private void speak(String message) {
        if (ttsReady && tts != null && running) {
            tts.speak(
                message,
                TextToSpeech.QUEUE_FLUSH,
                null,
                "VENOM_AI_REPLY"
            );
        } else {
            handler.postDelayed(() -> {
                if (running) speak(message);
            }, 500);
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        releaseRecognizer();

        network.shutdownNow();

        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }

        stopForeground(true);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
