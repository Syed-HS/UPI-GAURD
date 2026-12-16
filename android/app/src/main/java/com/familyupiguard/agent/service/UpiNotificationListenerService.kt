package com.familyupiguard.agent.service

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.familyupiguard.agent.data.ConfigStore
import com.familyupiguard.agent.data.local.AppDatabase
import com.familyupiguard.agent.data.local.EventEntity
import com.familyupiguard.agent.data.sync.EventSyncWorker
import com.familyupiguard.agent.parser.AmountParser
import com.familyupiguard.agent.parser.EventDeduplicator
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

class UpiNotificationListenerService : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var configStore: ConfigStore
    private val deduplicator = EventDeduplicator()

    override fun onCreate() {
        super.onCreate()
        configStore = ConfigStore(this)
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return
        if (pkg !in ALLOWED_PACKAGES) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()

        val combined = listOf(title, bigText, text)
            .filter { it.isNotBlank() }
            .joinToString(" | ")

        if (combined.isBlank() || !isConfirmedDebit(combined)) return

        val amount = AmountParser.extractAmount(combined, allowBareNumber = false) ?: return
        val maxLimit = configStore.getMaxLimit()
        if (amount > maxLimit) return

        val utrRef = EventDeduplicator.extractUtrRef(combined)
        val postTimeMs = if (sbn.postTime > 0L) sbn.postTime else System.currentTimeMillis()
        if (deduplicator.isDuplicateAndRecord(amount, utrRef, postTimeMs)) return

        val recipient = AmountParser.extractRecipient(listOf(title, bigText, text))
            ?: "UPI Merchant"

        val entity = EventEntity(
            id = UUID.randomUUID().toString(),
            utrRef = utrRef,
            amount = amount,
            recipient = recipient,
            sourceApp = packageToSourceApp(pkg),
            status = "APPROVED",
            limitApplied = maxLimit,
            timestamp = Instant.ofEpochMilli(postTimeMs).toString(),
            createdAtMs = postTimeMs
        )

        scope.launch {
            AppDatabase.getInstance(applicationContext).eventDao().insert(entity)
            EventSyncWorker.enqueue(applicationContext)
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    private fun isConfirmedDebit(text: String): Boolean {
        val lower = text.lowercase()
        if (IGNORE_KEYWORDS.any { it in lower }) return false
        return DEBIT_KEYWORDS.any { it in lower }
    }

    private fun packageToSourceApp(pkg: String): String = when (pkg) {
        PaymentGuardAccessibilityService.PKG_GPAY -> "GPay"
        PaymentGuardAccessibilityService.PKG_PHONEPE -> "PhonePe"
        PaymentGuardAccessibilityService.PKG_PAYTM -> "Paytm"
        else -> "Bank SMS"
    }

    companion object {
        private val ALLOWED_PACKAGES = setOf(
            PaymentGuardAccessibilityService.PKG_GPAY,
            PaymentGuardAccessibilityService.PKG_PHONEPE,
            PaymentGuardAccessibilityService.PKG_PAYTM,
            "com.google.android.apps.messaging",
            "com.android.mms",
            "com.samsung.android.messaging",
            "com.oneplus.mms",
            "com.miui.mms"
        )

        private val DEBIT_KEYWORDS = listOf(
            "debited",
            "paid",
            "sent",
            "payment of",
            "transferred",
            "spent"
        )

        private val IGNORE_KEYWORDS = listOf(
            "otp",
            "one time password",
            "requested",
            "requesting",
            "collect request",
            "credited",
            "received",
            "cashback"
        )
    }
}
