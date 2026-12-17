# VIBEX Hey VIBEX — Android Native Wake Word build

यह ZIP आपके मौजूदा VIBEX PWA को हटाती नहीं है। मूल वेबसाइट `app/src/main/assets/www/` में रखी है और Android WebView wrapper से खुलती है।

## अभी क्या तैयार है
- Native Android wrapper (WebView) और मौजूदा VIBEX UI / JS modules
- Foreground microphone service + persistent notification + Stop action
- Porcupine Android SDK integration
- Custom keyword asset का expected नाम: `hey_vibex_android.ppn`
- Wake होने पर Android speech recognizer से एक command सुनकर मौजूदा `VXAI.send()` को भेजना
- `js/native-wake.js` में ON/OFF pill

## दो जरूरी चीजें अभी डालनी होंगी
1. Picovoice Console से Android के लिए `Hey VIBEX` custom keyword `.ppn` model बनाकर डाउनलोड करें और इसे यहां रखें:
   `app/src/main/assets/hey_vibex_android.ppn`
2. App पहली बार ON करते समय Picovoice AccessKey मांगेगा। इसे केवल अपने फोन में डालें। Chat में key न भेजें।

Picovoice docs: https://picovoice.ai/docs/quick-start/porcupine-android/

## Build
यह Android Studio / Gradle Android project है। इसे Android Studio में खोलें और Gradle Sync के बाद:
`Build > Build Bundle(s) / APK(s) > Build APK(s)`

APK path:
`app/build/outputs/apk/debug/app-debug.apk`

## फोन पर परीक्षण
- पहली बार VIBEX खोलकर microphone और notification permissions दें।
- `HEY VIBEX · ON` दबाएं; persistent notification दिखनी चाहिए।
- App को background करें और screen lock करके "Hey VIBEX" बोलें।
- Wake पर VIBEX सामने आएगा और command recognition शुरू होगी।
- Notification के Stop action या UI OFF से listening बंद करें।

## महत्वपूर्ण सीमाएं
- यह अभी source project है, signed/compiled APK नहीं।
- Android/HyperOS battery management service को रोक सकता है; battery settings में VIBEX के लिए background activity/battery restriction हटानी पड़ सकती है।
- Android 14+ में microphone foreground service user द्वारा app visible रहते शुरू करनी होती है; इसी कारण ON बटन app में दबाना जरूरी है।
- `Hey VIBEX` phrase model और AccessKey के बिना custom detection शुरू नहीं होगा।
- Speech recognition के लिए फोन का installed recognition provider आवश्यक है; Hindi/English accuracy device/provider पर निर्भर है।
- इस build में wake word स्थानीय रूप से detect होता है; हमेशा सुनने वाला audio cloud पर stream नहीं किया जाता।
- PWA को APK में wrap किया गया है; native music controls/background playback का अलग से QA जरूरी है। YouTube playback restrictions अलग रहेंगी।
