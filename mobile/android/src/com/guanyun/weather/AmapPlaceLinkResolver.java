package com.guanyun.weather;

import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.net.URLDecoder;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;

/** Resolve only official share redirects. The final URI goes to the local parser, never the network. */
final class AmapPlaceLinkResolver {
    private static final int MAX_HOPS = 4;
    private enum Kind { SHORT, PLACE, INVALID }

    interface Transport { Response get(String url, int connectTimeoutMs, int readTimeoutMs) throws Exception; }

    static final class Response {
        final int status;
        final String location;
        Response(int status, String location) {
            this.status = status;
            this.location = location;
        }
    }

    static final class Result {
        final boolean success, retryable;
        final String url, reason;
        private Result(boolean success, boolean retryable, String url, String reason) {
            this.success = success;
            this.retryable = retryable;
            this.url = url;
            this.reason = reason;
        }
        static Result ok(String url) { return new Result(true, false, url, ""); }
        static Result fail(String reason) { return new Result(false, false, "", reason); }
        static Result retry(String reason) { return new Result(false, true, "", reason); }
    }

    private final Transport transport;
    AmapPlaceLinkResolver() { this(new HttpTransport()); }
    AmapPlaceLinkResolver(Transport transport) { this.transport = transport; }

    static boolean isAmapUrl(String raw) { return classify(raw, true) != Kind.INVALID; }
    static boolean isShort(String raw) { return classify(raw, true) == Kind.SHORT; }

    private static Kind classify(String raw, boolean initial) {
        if (raw == null || raw.length() > 8192) return Kind.INVALID;
        try {
            URI url = new URI(raw);
            String host = url.getHost();
            String path = url.getRawPath();
            if (host == null || !host.equalsIgnoreCase(url.getRawAuthority()) || url.getFragment() != null ||
                    path == null || path.length() < 2) return Kind.INVALID;
            boolean shortHost = "surl.amap.com".equalsIgnoreCase(host) || "s.amap.com".equalsIgnoreCase(host);
            if (!"https".equalsIgnoreCase(url.getScheme()) &&
                    !(initial && shortHost && "http".equalsIgnoreCase(url.getScheme()))) return Kind.INVALID;
            if (shortHost) return Kind.SHORT;
            boolean marker = "uri.amap.com".equalsIgnoreCase(host) && "/marker".equals(path);
            boolean poi = "m.amap.com".equalsIgnoreCase(host) && "/poi/detail".equals(path);
            if ((!marker && !poi) || url.getRawQuery() == null) return Kind.INVALID;
            Map<String, String> params = new HashMap<>();
            for (String pair : url.getRawQuery().split("&")) {
                int split = pair.indexOf('=');
                if (split <= 0) return Kind.INVALID;
                String key = URLDecoder.decode(pair.substring(0, split), "UTF-8");
                if (params.put(key, URLDecoder.decode(pair.substring(split + 1), "UTF-8")) != null) return Kind.INVALID;
            }
            if (marker) {
                for (String key : params.keySet()) {
                    if (!key.matches("position|coordinate|name|callnative")) return Kind.INVALID;
                }
                if (!params.getOrDefault("coordinate", "gaode").matches("gaode|wgs84")) return Kind.INVALID;
                String[] pair = params.getOrDefault("position", "").split(",", -1);
                if (pair.length == 2 && validCoordinates(pair[0], pair[1])) return Kind.PLACE;
            } else {
                for (String key : params.keySet()) {
                    if (key.matches("position|center|location|lat|lon|lng|latitude|longitude|coordinate|coord_type")) return Kind.INVALID;
                }
                String[] p = params.getOrDefault("__p", "").split(",", -1);
                if (p.length == 5 && p[0].matches("[A-Za-z0-9]{6,40}") && !p[3].trim().isEmpty() &&
                        p[0].equals(params.getOrDefault("poiid", p[0])) && validCoordinates(p[2], p[1])) return Kind.PLACE;
            }
        } catch (Exception malformed) { return Kind.INVALID; }
        return Kind.INVALID;
    }

    private static boolean validCoordinates(String lon, String lat) {
        String decimal = "-?\\d+(?:\\.\\d+)?";
        return lon.trim().matches(decimal) && lat.trim().matches(decimal)
                && Math.abs(Double.parseDouble(lon)) <= 180 && Math.abs(Double.parseDouble(lat)) <= 85.051129;
    }

    Result resolve(String input) {
        Kind kind = classify(input, true);
        if (kind == Kind.PLACE) return Result.ok(input);
        if (kind != Kind.SHORT) return Result.fail("请分享带坐标的高德单个地点链接。");
        String current = input.replaceFirst("(?i)^http://", "https://");
        HashSet<String> seen = new HashSet<>();
        long end = System.nanoTime() + 12_000_000_000L;
        for (int hop = 0; hop < MAX_HOPS; hop++) {
            if (Thread.currentThread().isInterrupted()) return Result.fail("地点链接解析已取消。");
            if (!seen.add(current)) return Result.fail("高德短链接发生循环跳转。");
            long left = (end - System.nanoTime()) / 1_000_000L;
            if (left < 2) return Result.retry("高德短链接连接超时，请重试。");
            try {
                int timeout = (int) Math.min(4000, left / 2);
                Response response = transport.get(current, timeout, timeout);
                if (response.status == 429 || response.status >= 500) return Result.retry("高德短链接暂时无法访问，请重试。");
                if (response.status < 300 || response.status >= 400 || response.location == null)
                    return Result.fail("高德短链接未返回地点跳转地址。");
                current = URI.create(current).resolve(response.location).toASCIIString();
                kind = classify(current, false);
                if (kind == Kind.PLACE) return Result.ok(current);
                if (kind != Kind.SHORT) return Result.fail("无法确认高德单个地点，已停止解析。");
            } catch (Exception unavailable) { return Result.retry("高德短链接连接失败，请重试。"); }
        }
        return Result.fail("高德短链接跳转次数过多。");
    }

    private static final class HttpTransport implements Transport {
        public Response get(String raw, int connectTimeout, int readTimeout) throws Exception {
            HttpURLConnection connection = (HttpURLConnection) new URL(raw).openConnection();
            try {
                connection.setUseCaches(false);
                connection.setInstanceFollowRedirects(false);
                connection.setRequestMethod("HEAD");
                connection.setConnectTimeout(connectTimeout);
                connection.setReadTimeout(readTimeout);
                return new Response(connection.getResponseCode(), connection.getHeaderField("Location"));
            } finally { connection.disconnect(); }
        }
    }
}
