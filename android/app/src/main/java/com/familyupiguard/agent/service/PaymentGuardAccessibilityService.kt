package com.familyupiguard.agent.service

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import com.familyupiguard.agent.data.ConfigStore
import com.familyupiguard.agent.data.local.AppDatabase
import com.familyupiguard.agent.data.local.EventEntity
import com.familyupiguard.agent.data.remote.ApiClient
import com.familyupiguard.agent.data.sync.EventSyncWorker
import com.familyupiguard.agent.parser.AmountParser
import com.familyupiguard.agent.ui.BlockedOverlayActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID
import kotlin.math.abs

class PaymentGuardAccessibilityService : AccessibilityService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var configStore: ConfigStore

    private var lastBlockedAmount: Double = -1.0
    private var lastBlockedTimeMs: Long = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        configStore = ConfigStore(this)
        syncConfigFromServer()
        EventSyncWorker.enqueuePeriodic(this)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg !in MONITORED_PACKAGES) return

        val root = rootInActiveWindow ?: return
        val parsed = try {
            AmountParser.parseFromAccessibilityNode(root)
        } finally {
            @Suppress("DEPRECATION")
            root.recycle()
        } ?: return

        val maxLimit = configStore.getMaxLimit()
        if (parsed.amount <= maxLimit) return

        val nowMs = System.currentTimeMillis()
        if (abs(parsed.amount - lastBlockedAmount) < 0.01 && nowMs - lastBlockedTimeMs < DEBOUNCE_MS) {
            return
        }
        lastBlockedAmount = parsed.amount
        lastBlockedTimeMs = nowMs

        performGlobalAction(GLOBAL_ACTION_BACK)

        val sourceLabel = packageToLabel(pkg)
        val recipient = parsed.recipient ?: "Unknown Merchant"

        val overlayIntent = Intent(this, BlockedOverlayActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            putExtra(BlockedOverlayActivity.EXTRA_AMOUNT, parsed.amount)
            putExtra(BlockedOverlayActivity.EXTRA_LIMIT, maxLimit)
            putExtra(BlockedOverlayActivity.EXTRA_RECIPIENT, recipient)
            putExtra(BlockedOverlayActivity.EXTRA_SOURCE_APP, sourceLabel)
        }
        startActivity(overlayIntent)

        val entity = EventEntity(
            id = UUID.randomUUID().toString(),
            utrRef = null,
            amount = parsed.amount,
            recipient = recipient,
            sourceApp = sourceLabel,
            status = "BLOCKED",
            limitApplied = maxLimit,
            timestamp = Instant.now().toString(),
            createdAtMs = nowMs
        )

        scope.launch {
            AppDatabase.getInstance(applicationContext).eventDao().insert(entity)
            EventSyncWorker.enqueue(applicationContext)
        }
    }

    override fun onInterrupt() {
        // No-op
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    private fun syncConfigFromServer() {
        scope.launch {
            try {
                val res = ApiClient.create(configStore).getConfig()
                if (res.isSuccessful) {
                    res.body()?.maxLimit?.let { configStore.setMaxLimit(it) }
                }
            } catch (_: Exception) {
                // Keep cached limit (defaults to 50.0) when offline
            }
        }
    }

    private fun packageToLabel(pkg: String): String = when (pkg) {
        PKG_GPAY -> "GPay"
        PKG_PHONEPE -> "PhonePe"
        PKG_PAYTM -> "Paytm"
        else -> pkg
    }

    companion object {
        const val PKG_GPAY = "com.google.android.apps.nbu.paisa.user"
        const val PKG_PHONEPE = "com.phonepe.app"
        const val PKG_PAYTM = "net.one97.paytm"
        val MONITORED_PACKAGES = setOf(PKG_GPAY, PKG_PHONEPE, PKG_PAYTM)
        private const val DEBOUNCE_MS = 2_500L
    }
}
