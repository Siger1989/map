package com.guanyun.weather;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.HttpsURLConnection;

/** Bounded, user-initiated public article fetch. No cookies or browser state. */
final class TripArticle {
    interface Foreground { boolean trusted(); }
    interface ConnectionFactory { HttpsURLConnection open(URL url) throws Exception; }
    private static final int MAX_BYTES = 1048576, MAX_ACTIVE = 2;
    private static final Executor WORKER = new ThreadPoolExecutor(2, 2, 0L, TimeUnit.MILLISECONDS,
        new ArrayBlockingQueue<>(2), r -> { Thread t = new Thread(r, "trip-article"); t.setDaemon(true); return t; });
    private final Foreground foreground;
    private final ConnectionFactory factory;
    private final Executor executor;
    private final Map<String, State> active = new HashMap<>();
    private final LinkedHashMap<String, String> results = new LinkedHashMap<>();
    private static final class State { volatile boolean cancelled; volatile HttpURLConnection connection; }

    TripArticle(Foreground foreground) { this(foreground, u -> (HttpsURLConnection) u.openConnection(java.net.Proxy.NO_PROXY), WORKER); }
    TripArticle(Foreground foreground, ConnectionFactory factory, Executor executor) {
        this.foreground = foreground; this.factory = factory; this.executor = executor;
    }
    static boolean valid(String raw) {
        try { URI u = new URI(raw); return "https".equalsIgnoreCase(u.getScheme()) && u.getHost() != null
            && u.getRawUserInfo() == null && u.getRawFragment() == null && (u.getPort() == -1 || u.getPort() == 443)
            && publicHost(u.getHost()); } catch (Exception e) { return false; }
    }
    private static boolean publicHost(String host) {
        // Restrict fetch and redirects to public publishing sites, never a caller-controlled local service.
        String h = host.toLowerCase(Locale.ROOT);
        boolean publisher = false;
        for (String domain : new String[]{"mp.weixin.qq.com","xiaohongshu.com","xhslink.com","mafengwo.cn",
                "ctrip.com","qyer.com","wikivoyage.org","wikipedia.org","zhihu.com","bilibili.com",
                "douyin.com","toutiao.com","trip.com","8264.com","2bulu.com","luqu.com","gov.cn",
                "sohu.com","people.com.cn","thepaper.cn","163.com","weibo.com","qq.com","t.cn"}) {
            if (h.equals(domain) || h.endsWith("." + domain)) { publisher = true; break; }
        }
        if (!publisher) return false;
        try {
            for (InetAddress a : InetAddress.getAllByName(host)) if (a.isAnyLocalAddress() || a.isLoopbackAddress()
                || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress()
                || (a.getAddress().length==16 && (a.getAddress()[0]&0xfe)==0xfc)
                || (a.getAddress().length==4 && (a.getAddress()[0]&255)==100 && (a.getAddress()[1]&0xc0)==64)) return false;
            return true;
        } catch (Exception e) { return false; }
    }
    synchronized boolean start(String id, String raw) {
        if (!foreground.trusted() || id == null || id.isEmpty() || id.length() > 128 || raw == null || raw.length()>4096 || !raw.startsWith("https://")
            || active.containsKey(id) || active.size() >= MAX_ACTIVE) return false;
        State s = new State(); active.put(id, s); results.remove(id);
        try { executor.execute(() -> {
            String answer;
            try { answer = fetch(raw, s); } catch (Exception e) { answer = "文章读取失败。请换用支持的公开网页，或粘贴正文、选择截图。"; }
            synchronized (TripArticle.this) { if (active.get(id) == s) { active.remove(id); if (!s.cancelled) put(id, answer); } }
        }); return true; } catch (RuntimeException e) { active.remove(id); return false; }
    }
    private synchronized void put(String id, String value) { results.put(id, value); while (results.size() > 8) results.remove(results.keySet().iterator().next()); }
    synchronized String result(String id) { String v = results.remove(id); return v == null ? "" : v; }
    synchronized void cancel(String id) { State s = active.remove(id); results.remove(id); if (s != null) { s.cancelled = true; if (s.connection != null) s.connection.disconnect(); } }
    private String fetch(String raw, State s) throws Exception {
        URL url = new URL(raw);
        for (int redirects = 0; redirects <= 3; redirects++) {
            if (!valid(url.toString()) || s.cancelled) throw new Exception();
            HttpsURLConnection c = factory.open(url); s.connection = c;
            try {
                c.setUseCaches(false); c.setInstanceFollowRedirects(false); c.setConnectTimeout(7000); c.setReadTimeout(10000);
                c.setRequestMethod("GET"); c.setRequestProperty("Accept", "text/html"); c.setRequestProperty("User-Agent", "ShantuMap/1.0");
                int status = c.getResponseCode();
                if (status >= 300 && status < 400) {
                    String loc = c.getHeaderField("Location"); if (loc == null || redirects == 3) throw new Exception();
                    url = new URL(url, loc); continue;
                }
                if (status < 200 || status >= 300 || (c.getContentType() != null && !c.getContentType().toLowerCase(Locale.ROOT).contains("html"))) throw new Exception();
                try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    byte[] b = new byte[8192]; int n;
                    while ((n = in.read(b)) != -1) { if (s.cancelled || out.size() + n > MAX_BYTES) throw new Exception(); out.write(b, 0, n); }
                    String text = visible(new String(out.toByteArray(), StandardCharsets.UTF_8));
                    String lower = text.toLowerCase(Locale.ROOT);
                    if (text.length() < 120 || lower.matches("(?s).*(登录后查看|请先登录|扫码登录|login required|sign in to continue).*"))
                        throw new Exception();
                    return text.length() > 6000 ? text.substring(0, 6000) : text;
                }
            } finally { s.connection = null; c.disconnect(); }
        }
        throw new Exception();
    }
    static String visible(String html) {
        java.util.regex.Matcher article = java.util.regex.Pattern.compile("(?is)<article\\b[^>]*>(.*?)</article\\s*>").matcher(html);
        if (article.find() && article.group(1).length()>=120) html = article.group(1);
        String s = html.replaceAll("(?is)<!--.*?-->", " ").replaceAll("(?is)<(script|style|noscript|svg|head)\\b[^>]*>.*?</\\1\\s*>", " ");
        s = s.replaceAll("(?s)<[^>]*>", " ").replace("&nbsp;", " ").replace("&#160;", " ").replace("&amp;", "&")
            .replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&#39;", "'");
        return s.replaceAll("[\\t\\r\\n ]+", " ").trim();
    }
}
