package com.familyupiguard.agent.ui

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.familyupiguard.agent.data.ConfigStore
import com.familyupiguard.agent.data.local.AppDatabase
import com.familyupiguard.agent.data.remote.ApiClient
import com.familyupiguard.agent.data.sync.EventSyncWorker
import com.familyupiguard.agent.databinding.ActivityMainBinding
import com.familyupiguard.agent.service.PaymentGuardAccessibilityService
import com.familyupiguard.agent.service.UpiNotificationListenerService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var configStore: ConfigStore

    private val notificationPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { refreshChecklist() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        configStore = ConfigStore(this)
        EventSyncWorker.enqueuePeriodic(this)

        binding.etBaseUrl.setText(configStore.getBaseUrl())
        binding.etApiKey.setText(configStore.getApiKey())

        binding.btnAccessibility.setOnClickListener {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }

        binding.btnNotificationListener.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }

        binding.btnOverlay.setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        binding.btnPostNotifications.setOnClickListener {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                notificationPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        binding.btnSyncNow.setOnClickListener {
            syncNow()
        }

        binding.btnSaveEndpoint.setOnClickListener {
            val url = binding.etBaseUrl.text?.toString().orEmpty().trim()
            val key = binding.etApiKey.text?.toString().orEmpty().trim()
            if (url.isNotBlank()) {
                configStore.setBaseUrl(url)
            }
            configStore.setApiKey(key)
            Toast.makeText(this, "Endpoint settings saved", Toast.LENGTH_SHORT).show()
            syncNow()
        }
    }

    override fun onResume() {
        super.onResume()
        refreshChecklist()
        refreshLimitAndQueue()
    }

    private fun refreshChecklist() {
        val accEnabled = isAccessibilityEnabled()
        binding.tvAccessibilityStatus.text = if (accEnabled) {
            "1. Accessibility Service: ENABLED"
        } else {
            "1. Accessibility Service: ACTION NEEDED"
        }

        val notifEnabled = isNotificationListenerEnabled()
        binding.tvNotificationStatus.text = if (notifEnabled) {
            "2. Notification Listener: ENABLED"
        } else {
            "2. Notification Listener: ACTION NEEDED"
        }

        val overlayEnabled = Settings.canDrawOverlays(this)
        binding.tvOverlayStatus.text = if (overlayEnabled) {
            "3. Display Over Other Apps: GRANTED"
        } else {
            "3. Display Over Other Apps: ACTION NEEDED"
        }

        val postNotifGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        binding.tvPostNotificationsStatus.text = if (postNotifGranted) {
            "4. Post Notifications: GRANTED"
        } else {
            "4. Post Notifications: ACTION NEEDED"
        }
    }

    private fun refreshLimitAndQueue() {
        binding.tvCurrentLimit.text = String.format(Locale.US, "₹%.2f", configStore.getMaxLimit())
        lifecycleScope.launch {
            val count = withContext(Dispatchers.IO) {
                AppDatabase.getInstance(applicationContext).eventDao().countPending()
            }
            binding.tvPendingCount.text = "Pending offline events: $count"
        }
    }

    private fun syncNow() {
        EventSyncWorker.enqueue(this)
        lifecycleScope.launch {
            val updated = withContext(Dispatchers.IO) {
                try {
                    val res = ApiClient.create(configStore).getConfig()
                    if (res.isSuccessful) {
                        res.body()?.maxLimit?.also { configStore.setMaxLimit(it) }
                    } else null
                } catch (_: Exception) {
                    null
                }
            }
            refreshLimitAndQueue()
            val msg = if (updated != null) {
                String.format(Locale.US, "Synced limit: ₹%.2f", updated)
            } else {
                "Queued background sync (offline or unreachable)"
            }
            Toast.makeText(this@MainActivity, msg, Toast.LENGTH_SHORT).show()
        }
    }

    private fun isAccessibilityEnabled(): Boolean {
        val expected = ComponentName(this, PaymentGuardAccessibilityService::class.java)
            .flattenToString()
        val enabled = Settings.Secure.getString(
            contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        return enabled.split(':').any { it.equals(expected, ignoreCase = true) }
    }

    private fun isNotificationListenerEnabled(): Boolean {
        val expected = ComponentName(this, UpiNotificationListenerService::class.java)
            .flattenToString()
        val enabled = Settings.Secure.getString(
            contentResolver,
            "enabled_notification_listeners"
        ) ?: return false
        return enabled.split(':').any { it.equals(expected, ignoreCase = true) }
    }
}
