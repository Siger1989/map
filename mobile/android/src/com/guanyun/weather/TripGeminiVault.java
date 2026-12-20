package com.guanyun.weather;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.regex.Pattern;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Device-protected storage for the private Gemini credential. */
final class TripGeminiVault {
    private static final String ALIAS = "shantu.trip-gemini-v1";
    private static final String PREFS = "trip-gemini-vault-v1";
    private static final String VALUE = "sealed";
    private static final String ASSET = "native/trip-gemini.bin";
    private static final byte[] AAD = "shantu.gemini.v1".getBytes(StandardCharsets.UTF_8);
    private static final Pattern GEMINI_KEY = Pattern.compile("(?:AQ\\.[A-Za-z0-9_-]{20,200}|AIza[A-Za-z0-9_-]{20,200})");
    private final Context context;

    TripGeminiVault(Context context) { this.context = context.getApplicationContext(); }

    boolean hasBundle() {
        try (InputStream in = context.getAssets().open(ASSET)) { return true; }
        catch (Exception ignored) { return false; }
    }

    boolean ready() { return !load().isEmpty(); }

    boolean unlock(String code) {
        byte[] blob = null;
        try (InputStream in = context.getAssets().open(ASSET); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[1024]; int n;
            while ((n = in.read(buf)) != -1) { if (out.size() + n > 65536) return false; out.write(buf, 0, n); }
            blob = out.toByteArray();
            String key = decryptBundle(blob, code);
            return key != null && save(key);
        } catch (Exception ignored) { return false; }
        finally { if (blob != null) Arrays.fill(blob, (byte) 0); }
    }

    boolean save(String key) {
        if (!validKey(key)) return false;
        try {
            SecretKey secret = deviceKey(true);
            // AndroidKeyStore requires a provider-generated IV for encryption.
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secret);
            byte[] iv = cipher.getIV();
            if (iv == null || iv.length != 12) return false;
            cipher.updateAAD(AAD);
            byte[] encrypted = cipher.doFinal(key.getBytes(StandardCharsets.UTF_8));
            byte[] packed = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, packed, 0, iv.length); System.arraycopy(encrypted, 0, packed, iv.length, encrypted.length);
            String encoded = Base64.encodeToString(packed, Base64.NO_WRAP);
            Arrays.fill(encrypted, (byte) 0); Arrays.fill(packed, (byte) 0);
            return prefs().edit().putString(VALUE, encoded).commit();
        } catch (Exception ignored) { return false; }
    }

    boolean clear() {
        if (!prefs().edit().remove(VALUE).commit()) return false;
        try { KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null); if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS); }
        catch (Exception ignored) { return false; }
        return true;
    }

    String load() {
        String encoded = prefs().getString(VALUE, "");
        if (encoded.isEmpty()) return "";
        byte[] packed = null;
        try {
            packed = Base64.decode(encoded, Base64.NO_WRAP);
            if (packed.length <= 28) return "";
            byte[] iv = Arrays.copyOfRange(packed, 0, 12), encrypted = Arrays.copyOfRange(packed, 12, packed.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, deviceKey(false), new GCMParameterSpec(128, iv)); cipher.updateAAD(AAD);
            String key = new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
            return validKey(key) ? key : "";
        } catch (Exception ignored) { return ""; }
        finally { if (packed != null) Arrays.fill(packed, (byte) 0); }
    }

    /** Pure-Java bundle unwrap: 12-byte nonce followed by GCM ciphertext and 16-byte tag. */
    static String decryptBundle(byte[] blob, String code) {
        if (blob == null || blob.length < 28 || code == null || !code.matches("[A-Za-z0-9_-]{22}")) return null;
        byte[] raw = null;
        try {
            raw = java.util.Base64.getUrlDecoder().decode(code);
            if (raw.length != 16 || !java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(raw).equals(code)) return null;
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(raw, "AES"), new GCMParameterSpec(128, blob, 0, 12));
            cipher.updateAAD(AAD);
            String key = new String(cipher.doFinal(blob, 12, blob.length - 12), StandardCharsets.UTF_8);
            return validKey(key) ? key : null;
        } catch (Exception ignored) { return null; }
        finally { if (raw != null) Arrays.fill(raw, (byte) 0); }
    }

    private static boolean validKey(String key) { return key != null && key.length() <= 205 && GEMINI_KEY.matcher(key).matches(); }
    private SharedPreferences prefs() { return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static SecretKey deviceKey(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        if (!create) throw new java.security.KeyStoreException("missing vault key");
        KeyGenerator generator = KeyGenerator.getInstance("AES", "AndroidKeyStore");
        generator.init(new android.security.keystore.KeyGenParameterSpec.Builder(ALIAS,
                android.security.keystore.KeyProperties.PURPOSE_ENCRYPT | android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes("GCM").setEncryptionPaddings("NoPadding").setKeySize(256).build());
        return generator.generateKey();
    }
}
