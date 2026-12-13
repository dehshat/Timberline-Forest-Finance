# The web app calls these methods by name through window.TimberlineNative.
-keepattributes JavascriptInterface
-keepclassmembers class io.github.dehshat.timberline.NativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
