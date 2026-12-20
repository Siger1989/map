package com.guanyun.weather;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.ProxyInfo;
import android.net.NetworkCapabilities;

import org.json.JSONObject;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Proxy;
import java.net.URL;
import java.util.Locale;

final class TripAiProxy {
    private static final String PREFS = "trip_ai_proxy";
    private static final String VALUE = "settings";
    private final Context context;

    TripAiProxy(Context context) { this.context = context.getApplicationContext(); }

    static final class MissingProxyException extends IOException {
        MissingProxyException() { super("AI proxy is not configured or detected"); }
    }

    private static final class Settings {
        final String mode, address;
        Settings(String m, String a) { mode=m; address=a; }
    }
    private Settings read() {
        String raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(VALUE, "auto|");
        String[] p = raw.split("\\|", -1);
        return new Settings(p.length == 2 && (p[0].equals("auto") || p[0].equals("proxy") || p[0].equals("direct")) ? p[0] : "auto",
            p.length == 2 && validAddress(p[1]) ? p[1] : "");
    }
    boolean save(String mode, String address) {
        if (!("auto".equals(mode) || "proxy".equals(mode) || "direct".equals(mode)) || address == null || (!address.isEmpty() && !validAddress(address))) return false;
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(VALUE, mode + "|" + address).commit();
    }
    static boolean validAddress(String s) {
        if (s == null) return false;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(127(?:\\.(?:0|[1-9][0-9]{0,2})){3}):([1-9][0-9]{0,4})").matcher(s);
        if (!m.matches()) return false;
        String[] octets=m.group(1).split("\\.");
        for (String x:octets) if (Integer.parseInt(x)>255) return false;
        int port=Integer.parseInt(m.group(2)); return port<=65535;
    }
    String info() {
        Settings s = read();
        String detected = detect();
        try { return new JSONObject().put("mode",s.mode).put("address",s.address).put("detected",detected).toString(); }
        catch (org.json.JSONException e) { return "{\"mode\":\"auto\",\"address\":\"\",\"detected\":\"\"}"; }
    }
    HttpURLConnection open(URL url) throws IOException {
        if (url == null || !"https".equalsIgnoreCase(url.getProtocol())) throw new IOException("HTTPS required");
        Settings s = read();
        Proxy proxy = route(s.mode, url.getHost(), s.address, this::detect);
        return (HttpURLConnection) (proxy == null ? url.openConnection() : url.openConnection(proxy));
    }

    /** null preserves system routing. NO_PROXY bypasses HTTP proxies for this connection only. */
    static Proxy route(String mode, String host, String manual, java.util.function.Supplier<String> discover)
            throws IOException {
        if ("direct".equals(mode) || ("auto".equals(mode) && directHost(host))) return Proxy.NO_PROXY;
        String address = manual.isEmpty() ? discover.get() : manual;
        if (validAddress(address)) {
            String[] parts = address.split(":");
            return new Proxy(Proxy.Type.HTTP, new InetSocketAddress(parts[0], Integer.parseInt(parts[1])));
        }
        if ("proxy".equals(mode)) throw new MissingProxyException();
        return null;
    }

    static boolean directHost(String host) {
        if (host == null) return false;
        String h = host.toLowerCase(Locale.ROOT);
        for (String d : new String[]{"deepseek.com","aliyuncs.com","dashscope.aliyun.com",
                "bigmodel.cn","moonshot.cn","volcengine.com","volces.com"}) {
            if (h.equals(d) || h.endsWith("." + d)) return true;
        }
        return false;
    }

    private static String local(ProxyInfo p) {
        if (p == null) return "";
        String address = p.getHost() + ":" + p.getPort();
        return validAddress(address) ? address : "";
    }

    private String detect() {
        ConnectivityManager cm = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return "";
        // An excluded app may not see the VPN's proxy as its default. Check visible VPNs
        // on every request because a new session may have a different loopback port.
        try {
            for (Network n : cm.getAllNetworks()) {
                try {
                    NetworkCapabilities c = cm.getNetworkCapabilities(n);
                    if (c == null || !c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue;
                    LinkProperties lp = cm.getLinkProperties(n);
                    String address = local(lp == null ? null : lp.getHttpProxy());
                    if (!address.isEmpty()) return address;
                } catch (RuntimeException unavailable) { /* This network may have disappeared. */ }
            }
        } catch (RuntimeException restricted) { /* Fall through to the OS proxy hint. */ }
        try { return local(cm.getDefaultProxy()); }
        catch (RuntimeException restricted) { return ""; }
    }
}
