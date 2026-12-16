package com.familyupiguard.agent.parser

import android.view.accessibility.AccessibilityNodeInfo

data class ParsedPayment(
    val amount: Double,
    val recipient: String?
)

object AmountParser {
    private val CURRENCY_AMOUNT_REGEX = Regex(
        """(?:₹|Rs\.?|INR)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)""",
        RegexOption.IGNORE_CASE
    )

    private val BARE_AMOUNT_REGEX = Regex(
        """^\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]{1,6}(?:\.[0-9]{1,2})?)\s*$"""
    )

    private val VPA_REGEX = Regex("""\b([a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,})\b""")

    private val RECIPIENT_PREFIX_REGEX = Regex(
        """(?:Paying|Paid to|Sent to|To)\s+([A-Za-z0-9 ._-]{2,40})""",
        RegexOption.IGNORE_CASE
    )

    private const val MAX_SANE_UPI_AMOUNT = 200_000.0

    fun extractAmount(text: String, allowBareNumber: Boolean = false): Double? {
        if (text.isBlank()) return null

        val currencyMatch = CURRENCY_AMOUNT_REGEX.find(text)
        if (currencyMatch != null) {
            return parseNumeric(currencyMatch.groupValues[1])
        }

        if (allowBareNumber) {
            val bareMatch = BARE_AMOUNT_REGEX.matchEntire(text)
            if (bareMatch != null) {
                return parseNumeric(bareMatch.groupValues[1])
            }
        }

        return null
    }

    fun extractRecipient(texts: List<String>): String? {
        for (text in texts) {
            VPA_REGEX.find(text)?.let { return it.groupValues[1] }
        }
        for (text in texts) {
            RECIPIENT_PREFIX_REGEX.find(text)?.let {
                val candidate = it.groupValues[1].trim()
                if (candidate.isNotBlank()) return candidate
            }
        }
        return null
    }

    fun parseFromTexts(texts: List<String>): ParsedPayment? {
        var amount: Double? = null

        for (text in texts) {
            val found = extractAmount(text, allowBareNumber = false)
            if (found != null) {
                amount = found
                break
            }
        }

        if (amount == null) {
            for (text in texts) {
                val found = extractAmount(text, allowBareNumber = true)
                if (found != null) {
                    amount = found
                    break
                }
            }
        }

        return amount?.let { ParsedPayment(amount = it, recipient = extractRecipient(texts)) }
    }

    fun parseFromAccessibilityNode(root: AccessibilityNodeInfo?): ParsedPayment? {
        if (root == null) return null
        val texts = mutableListOf<String>()
        collectTexts(root, texts)
        return parseFromTexts(texts)
    }

    private fun collectTexts(node: AccessibilityNodeInfo, out: MutableList<String>) {
        node.text?.toString()?.takeIf { it.isNotBlank() }?.let { out.add(it) }
        node.contentDescription?.toString()?.takeIf { it.isNotBlank() }?.let { out.add(it) }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            try {
                collectTexts(child, out)
            } finally {
                @Suppress("DEPRECATION")
                child.recycle()
            }
        }
    }

    private fun parseNumeric(raw: String): Double? {
        val cleaned = raw.replace(",", "")
        val value = cleaned.toDoubleOrNull() ?: return null
        return if (value > 0.0 && value <= MAX_SANE_UPI_AMOUNT) value else null
    }
}
