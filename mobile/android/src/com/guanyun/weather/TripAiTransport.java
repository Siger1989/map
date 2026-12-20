package com.guanyun.weather;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Short-lived, in-memory OpenAI-compatible HTTPS requests. */
final class TripAiTransport {
    interface ConnectionFactory { HttpURLConnection open(URL url) throws Exception; }
    interface Foreground { boolean trusted(); }

    private static final int MAX_ACTIVE = 3;
    private static final int MAX_RESULTS = 8;
    private static final int MAX_RESPONSE_BYTES = 262144;
    private static final String GENERIC_ERROR = "{\"shantuError\":\"AI 请求失败，请检查网络和配置\",\"code\":0}";
    private static final Executor WORKER = new ThreadPoolExecutor(
        2, 2, 0L, TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(1),
        runnable -> { Thread t = new Thread(runnable, "trip-ai-http"); t.setDaemon(true); return t; },
        new ThreadPoolExecutor.AbortPolicy());

    private final ConnectionFactory connections;
    private final Foreground foreground;
    private final Executor executor;
    private final Map<String, RequestState> active = new HashMap<>();
    private final LinkedHashMap<String, String> results = new LinkedHashMap<>();

    private static final class RequestState {
        volatile boolean cancelled;
        volatile HttpURLConnection connection;
    }

    TripAiTransport(Foreground foreground, ConnectionFactory connections) {
        this(foreground, connections, WORKER);
    }

    TripAiTransport(Foreground foreground, ConnectionFactory connections, Executor executor) {
        this.foreground = foreground;
        this.connections = connections;
        this.executor = executor;
    }

    static boolean valid(String url, String key, String body) {
        if (url == null || key == null || body == null || key.isEmpty()
            || key.indexOf('\r') >= 0 || key.indexOf('\n') >= 0
            || body.getBytes(StandardCharsets.UTF_8).length > (body.contains("data:image/jpeg;base64,") ? 1320000 : 64000)) return false;
        try {
            java.net.URI uri = new java.net.URI(url);
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null
                && uri.getRawUserInfo() == null && uri.getRawQuery() == null
                && uri.getRawFragment() == null && uri.getRawPath() != null
                && uri.getRawPath().endsWith("/chat/completions")
                && (uri.getPort() == -1 || (uri.getPort() >= 1 && uri.getPort() <= 65535));
        } catch (Exception invalid) {
            return false;
        }
    }

    boolean start(String id, String url, String key, String body) {
        return submit(id, url, key, body, false);
    }

    boolean startModels(String id, String chatUrl, String key) {
        return submit(id, chatUrl, key, "", true);
    }

    private synchronized boolean submit(String id, String url, String key, String body, boolean models) {
        if (!foreground.trusted() || id == null || id.isEmpty() || id.length() > 128
            || !valid(url, key, body) || active.containsKey(id) || active.size() >= MAX_ACTIVE) return false;
        RequestState state = new RequestState();
        active.put(id, state);
        results.remove(id);
        try {
            executor.execute(() -> {
                String response;
                try {
                    response = request(url, key, body, state, models);
                } catch (TripAiProxy.MissingProxyException missing) {
                    response = "{\"shantuError\":\"proxy_missing\",\"code\":-1}";
                } catch (java.net.SocketTimeoutException timeout) {
                    response = "{\"shantuError\":\"timeout\",\"code\":-2}";
                } catch (java.net.ConnectException | java.net.UnknownHostException network) {
                    response = "{\"shantuError\":\"unreachable\",\"code\":-3}";
                } catch (Exception failure) {
                    response = GENERIC_ERROR;
                }
                synchronized (TripAiTransport.this) {
                    if (active.get(id) == state) {
                        active.remove(id);
                        if (!state.cancelled) putResult(id, response);
                    }
                }
            });
            return true;
        } catch (RuntimeException rejected) {
            if (active.get(id) == state) active.remove(id);
            return false;
        }
    }

    private void putResult(String id, String value) {
        while (results.size() >= MAX_RESULTS) results.remove(results.keySet().iterator().next());
        results.put(id, value);
    }

    synchronized String result(String id) {
        if (id == null) return "";
        String value = results.remove(id);
        return value == null ? "" : value;
    }

    synchronized void cancel(String id) {
        if (id == null) return;
        RequestState state = active.remove(id);
        results.remove(id);
        if (state != null) {
            state.cancelled = true;
            HttpURLConnection connection = state.connection;
            if (connection != null) connection.disconnect();
        }
    }

    String request(String url, String key, String body) throws Exception {
        return request(url, key, body, null, false);
    }

    private String request(String url, String key, String body, RequestState state, boolean models) throws Exception {
        if (!valid(url, key, body)) return GENERIC_ERROR;
        // Derive the catalog from the already validated chat endpoint, never a second caller-supplied origin.
        URL chat = new URL(url);
        URL target = models ? new URL(chat, "../models") : chat;
        HttpURLConnection connection = connections.open(target);
        if (state != null) {
            state.connection = connection;
            if (state.cancelled) { connection.disconnect(); return GENERIC_ERROR; }
        }
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(models ? 12000 : 45000);
            connection.setRequestMethod(models ? "GET" : "POST");
            connection.setRequestProperty("Authorization", "Bearer " + key);
            if (!models) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] requestBytes = body.getBytes(StandardCharsets.UTF_8);
                connection.setFixedLengthStreamingMode(requestBytes.length);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(requestBytes);
                }
            }

            int status = connection.getResponseCode();
            if (status < 200 || status >= 300) return httpError(status);
            try (InputStream input = connection.getInputStream();
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (state != null && state.cancelled) return GENERIC_ERROR;
                    if (output.size() + count > MAX_RESPONSE_BYTES) return GENERIC_ERROR;
                    output.write(buffer, 0, count);
                }
                return new String(output.toByteArray(), StandardCharsets.UTF_8);
            }
        } finally {
            if (state != null) state.connection = null;
            connection.disconnect();
        }
    }

    private static String httpError(int status) {
        if (status == 401 || status == 403 || status == 429) {
            return "{\"shantuError\":\"AI 服务拒绝请求\",\"code\":" + status + "}";
        }
        return GENERIC_ERROR;
    }
}
