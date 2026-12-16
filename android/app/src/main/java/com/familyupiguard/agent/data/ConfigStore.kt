package com.familyupiguard.agent.data

import android.content.Context
import android.content.SharedPreferences
import com.familyupiguard.agent.BuildConfig

class ConfigStore(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getMaxLimit(): Double =
        java.lang.Double.longBitsToDouble(
            prefs.getLong(KEY_MAX_LIMIT_BITS, java.lang.Double.doubleToRawLongBits(DEFAULT_MAX_LIMIT))
        )

    fun setMaxLimit(limit: Double) {
        if (limit > 0.0) {
            prefs.edit()
                .putLong(KEY_MAX_LIMIT_BITS, java.lang.Double.doubleToRawLongBits(limit))
                .apply()
        }
    }

    fun getBaseUrl(): String =
        prefs.getString(KEY_BASE_URL, BuildConfig.DEFAULT_API_BASE_URL)
            ?.takeIf { it.isNotBlank() }
            ?: BuildConfig.DEFAULT_API_BASE_URL

    fun setBaseUrl(url: String) {
        val normalized = if (url.endsWith("/")) url else "$url/"
        prefs.edit().putString(KEY_BASE_URL, normalized).apply()
    }

    fun getApiKey(): String =
        prefs.getString(KEY_API_KEY, BuildConfig.DEFAULT_API_KEY)
            ?: BuildConfig.DEFAULT_API_KEY

    fun setApiKey(apiKey: String) {
        prefs.edit().putString(KEY_API_KEY, apiKey.trim()).apply()
    }

    companion object {
        private const val PREFS_NAME = "family_upi_guard_prefs"
        private const val KEY_MAX_LIMIT_BITS = "max_limit_bits"
        private const val KEY_BASE_URL = "api_base_url"
        private const val KEY_API_KEY = "api_key"
        const val DEFAULT_MAX_LIMIT = 50.0
    }
}
