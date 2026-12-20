package com.guanyun.weather

import org.junit.Assert.*
import org.junit.Test
import java.nio.charset.StandardCharsets
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

class TripGeminiVaultTest {
    private val aad = "shantu.gemini.v1".toByteArray(StandardCharsets.UTF_8)

    @Test fun unwrapsSyntheticAqCredentialAndRejectsWrongCodeAndTampering() {
        val codeBytes = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val code = Base64.getUrlEncoder().withoutPadding().encodeToString(codeBytes)
        val key = "AQ." + Base64.getUrlEncoder().withoutPadding().encodeToString(ByteArray(32).also { SecureRandom().nextBytes(it) })
        val nonce = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(codeBytes, "AES"), GCMParameterSpec(128, nonce))
        cipher.updateAAD(aad)
        val sealed = cipher.doFinal(key.toByteArray(StandardCharsets.UTF_8))
        val bundle = nonce + sealed

        assertEquals(key, TripGeminiVault.decryptBundle(bundle, code))
        val wrongCode = ByteArray(16).also { SecureRandom().nextBytes(it) }
        assertNull(TripGeminiVault.decryptBundle(bundle, Base64.getUrlEncoder().withoutPadding().encodeToString(wrongCode)))
        val tampered = bundle.copyOf().also { it[it.lastIndex] = (it.last().toInt() xor 1).toByte() }
        assertNull(TripGeminiVault.decryptBundle(tampered, code))
        assertNull(TripGeminiVault.decryptBundle(bundle, "not-a-22-char-code"))
    }

    @Test fun rejectsAuthenticatedButInvalidCredentialPayload() {
        val codeBytes = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val code = Base64.getUrlEncoder().withoutPadding().encodeToString(codeBytes)
        val nonce = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(codeBytes, "AES"), GCMParameterSpec(128, nonce))
        cipher.updateAAD(aad)
        val bundle = nonce + cipher.doFinal("not-a-gemini-key".toByteArray(StandardCharsets.UTF_8))
        assertNull(TripGeminiVault.decryptBundle(bundle, code))
    }
}
