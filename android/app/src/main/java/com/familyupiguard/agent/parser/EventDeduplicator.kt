package com.familyupiguard.agent.parser

import kotlin.math.abs

class EventDeduplicator(
    private val windowMs: Long = DEFAULT_WINDOW_MS,
    private val clockMs: () -> Long = { System.currentTimeMillis() }
) {
    private data class SeenEntry(
        val amount: Double,
        val utrRef: String?,
        val timestampMs: Long
    )

    private val recentEntries = mutableListOf<SeenEntry>()

    @Synchronized
    fun isDuplicateAndRecord(
        amount: Double,
        utrRef: String?,
        timestampMs: Long = clockMs()
    ): Boolean {
        val normalizedUtr = utrRef?.trim()?.takeIf { it.isNotEmpty() }
        pruneExpired(timestampMs)

        val isDup = recentEntries.any { entry ->
            val utrMatch = normalizedUtr != null && entry.utrRef == normalizedUtr
            val amountWindowMatch = abs(entry.amount - amount) < 0.01 &&
                abs(timestampMs - entry.timestampMs) <= windowMs
            utrMatch || amountWindowMatch
        }

        if (!isDup) {
            recentEntries.add(SeenEntry(amount, normalizedUtr, timestampMs))
        }

        return isDup
    }

    private fun pruneExpired(nowMs: Long) {
        recentEntries.removeAll { entry ->
            val age = abs(nowMs - entry.timestampMs)
            if (entry.utrRef != null) {
                age > UTR_RETENTION_MS
            } else {
                age > windowMs
            }
        }
    }

    companion object {
        const val DEFAULT_WINDOW_MS = 60_000L
        private const val UTR_RETENTION_MS = 600_000L

        private val TAGGED_UTR_REGEX = Regex(
            """(?:UTR|UPI\s*Ref(?:\s*No)?|Ref(?:\s*No)?|Txn\s*Id)[:.\s#-]*(\d{12})\b""",
            RegexOption.IGNORE_CASE
        )
        private val BARE_UTR_REGEX = Regex("""\b(\d{12})\b""")

        fun extractUtrRef(text: String): String? {
            if (text.isBlank()) return null
            TAGGED_UTR_REGEX.find(text)?.let { return it.groupValues[1] }
            BARE_UTR_REGEX.find(text)?.let { return it.groupValues[1] }
            return null
        }
    }
}
