package com.guanyun.weather;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** A bundled client, with a narrow local recording and document bridge. */
public class MainActivity extends Activity {
    private WebView webView;
    private LocationPermissions locationPermissions;
    private AppFiles appFiles;
    private NativeBridge nativeBridge;
    IncomingRoutes incomingRoutes;
    IncomingPlaces incomingPlaces;
    void notifyIncomingRoute() {
        runOnUiThread(() -> {
            if (trustedForeground()) webView.evaluateJavascript("window.dispatchEvent(new Event('shantu-incoming-route'))", null);
        });
    }
    void notifyIncomingPlace() {
        runOnUiThread(() -> {
            if (trustedForeground() && webView != null) webView.evaluateJavascript("window.dispatchEvent(new Event('shantu-incoming-place'))", null);
        });
    }
    private boolean foreground;
    private final android.os.Handler recordingRecovery = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable checkRecordingService = new Runnable() {
        @Override public void run() {
            if (!foreground) return;
            RecordingService.recoverIfNeeded(MainActivity.this);
            recordingRecovery.postDelayed(this, 30_000L);
        }
    };
    private final BridgePageState bridgePageState = new BridgePageState();
    private boolean screenRequested;
    void requestScreenOn(boolean enabled) { screenRequested = enabled; applyScreenOn(); }
    private void applyScreenOn() {
        if (screenRequested && foreground) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    boolean trustedForeground() { return bridgePageState.trustedForeground(); }
    boolean trustedPage() { return bridgePageState.trustedPage(); }
    private static final String START = "https://appassets.androidplatform.net/index.html";

    // Default factories preserve the existing bundled APK. The isolated native
    // map host subclasses this activity so all system services keep one owner.
    protected FrameLayout createContentRoot() { return new FrameLayout(this); }
    protected WebView createContentWebView() { return new WebView(this); }
    protected void onContentReady(FrameLayout root, WebView content) { }
    protected void onContentPageStarted(String url) { }
    protected void onContentInsets(boolean keyboardVisible) { }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = createContentRoot();
        root.setBackgroundColor(Color.rgb(16, 33, 43));
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                int keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom;
                root.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard));
                onContentInsets(insets.isVisible(WindowInsets.Type.ime()));
                // The native root already keeps content clear of bars/cutouts.
                // Do not apply the same inset again inside the WebView's CSS.
                return WindowInsets.CONSUMED;
            }
            return insets;
        });
        webView = createContentWebView();
        webView.setBackgroundColor(Color.rgb(16, 33, 43));
        WebSettings settings = webView.getSettings();
        String installedVersion = "unknown";
        try { installedVersion = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (Exception ignored) { }
        settings.setUserAgentString(settings.getUserAgentString() + " Guanyun/" + installedVersion);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setSupportZoom(false); // The map, not the whole document, handles pinch gestures.
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setGeolocationEnabled(true);
        appFiles = new AppFiles(this);
        incomingPlaces = new IncomingPlaces(this);
        incomingRoutes = new IncomingRoutes(this);
        nativeBridge = new NativeBridge(this, appFiles);
        webView.addJavascriptInterface(nativeBridge, "GuanyunNative");
        locationPermissions = new LocationPermissions(this, appFiles);
        webView.setWebChromeClient(locationPermissions);
        final LocalGateway gateway = new LocalGateway(getApplicationContext());
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                bridgePageState.page(url);
                onContentPageStarted(url);
                // A reloaded page has no active navigation session yet.
                requestScreenOn(false);
            }
            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                bridgePageState.page(url);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return gateway.intercept(request.getUrl(), request.getMethod());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && LocalGateway.HOST.equals(uri.getHost())) return false;
                if (request.isForMainFrame() && ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
                }
                return true;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showStartupError();
            }
        });
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        root.requestApplyInsets();
        onContentReady(root, webView);
        // OEM package versions are not Chromium versions. The bundled bootstrap
        // supplies missing web APIs and checks actual rendering capabilities.
        webView.loadUrl(START);
        if (!incomingPlaces.accept(getIntent())) incomingRoutes.accept(getIntent());
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (incomingPlaces == null || !incomingPlaces.accept(intent)) {
            if (incomingRoutes != null) incomingRoutes.accept(intent);
        }
    }

    private void showStartupError() {
        webView.loadDataWithBaseURL(START, "<meta name='viewport' content='width=device-width,initial-scale=1'><body style='background:#10212b;color:#eff6f7;padding:24px;font:18px sans-serif'><h2>界面暂未打开</h2><p>请重新打开应用；联网数据加载失败时可稍后刷新。</p><a style='color:#9de8c4' href='/index.html'>重新打开</a></body>", "text/html", "UTF-8", null);
    }

    @Override public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript("(function(){var e=new Event('shantu-app-back',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()", result -> {
            if (!"true".equals(result)) MainActivity.super.onBackPressed();
        });
    }
    @Override protected void onPause() {
        bridgePageState.foreground(false);
        foreground = false;
        recordingRecovery.removeCallbacks(checkRecordingService);
        applyScreenOn();
        if (nativeBridge != null) {
            nativeBridge.compass.pause();
            nativeBridge.motion.pause();
            nativeBridge.position.pause();
        }
        webView.onPause();
        webView.pauseTimers();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        bridgePageState.foreground(true);
        foreground = true;
        applyScreenOn();
        recordingRecovery.post(checkRecordingService);
        if (nativeBridge != null) {
            nativeBridge.compass.resume();
            nativeBridge.motion.resume();
        }
        if (webView != null) {
            webView.resumeTimers();
            webView.onResume();
            if (incomingPlaces != null && incomingPlaces.hasPending()) webView.post(this::notifyIncomingPlace);
        }
        if (nativeBridge != null) nativeBridge.position.resume();
        if (locationPermissions != null) locationPermissions.camera.resume();
    }
    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == NativeBridge.REQUEST && nativeBridge != null) nativeBridge.resolve();
        if (requestCode == LocationPermissions.REQUEST && locationPermissions != null) locationPermissions.resolve();
        if (requestCode == CameraPermissions.REQUEST && locationPermissions != null) locationPermissions.camera.resolve();
        if (requestCode == CameraCapture.PERMISSION && appFiles != null) appFiles.camera.permission();
        if (appFiles != null) appFiles.photoLocationPermissionResult(requestCode, permissions, results);
        if (requestCode == ForegroundLocation.REQUEST && nativeBridge != null) nativeBridge.position.resolvePermission();
    }
    @Override protected void onActivityResult(int request, int result, Intent data) { super.onActivityResult(request,result,data); if(appFiles!=null)appFiles.result(request,result,data); }
    @Override protected void onDestroy() { bridgePageState.foreground(false); bridgePageState.page(null); if(incomingPlaces!=null)incomingPlaces.close(); if(incomingRoutes!=null)incomingRoutes.close(); if(nativeBridge!=null){nativeBridge.compass.stop();nativeBridge.motion.stop();nativeBridge.position.stop();nativeBridge.archive.transfer.close();} if(appFiles!=null)appFiles.close(); if (locationPermissions != null) {locationPermissions.cancel(); locationPermissions.camera.cancel();} if (webView != null) webView.destroy(); super.onDestroy(); }
}
