package com.familyupiguard.agent.ui

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import com.familyupiguard.agent.databinding.ActivityBlockedOverlayBinding
import java.util.Locale

class BlockedOverlayActivity : AppCompatActivity() {

    private lateinit var binding: ActivityBlockedOverlayBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureLockScreenOverlay()

        binding = ActivityBlockedOverlayBinding.inflate(layoutInflater)
        setContentView(binding.root)

        renderDetails(intent)

        binding.btnAcknowledgeClose.setOnClickListener {
            navigateHomeAndClose()
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                navigateHomeAndClose()
            }
        })
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        renderDetails(intent)
    }

    private fun renderDetails(intent: Intent) {
        val amount = intent.getDoubleExtra(EXTRA_AMOUNT, 0.0)
        val limit = intent.getDoubleExtra(EXTRA_LIMIT, 50.0)
        val recipient = intent.getStringExtra(EXTRA_RECIPIENT) ?: "Unknown"
        val sourceApp = intent.getStringExtra(EXTRA_SOURCE_APP) ?: "UPI App"

        binding.tvBlockedDetails.text = String.format(
            Locale.US,
            "Attempted: ₹%.2f | Active Limit: ₹%.2f\nRecipient: %s (%s)",
            amount,
            limit,
            recipient,
            sourceApp
        )
    }

    private fun configureLockScreenOverlay() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun navigateHomeAndClose() {
        val homeIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_HOME)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(homeIntent)
        finish()
    }

    companion object {
        const val EXTRA_AMOUNT = "extra_amount"
        const val EXTRA_LIMIT = "extra_limit"
        const val EXTRA_RECIPIENT = "extra_recipient"
        const val EXTRA_SOURCE_APP = "extra_source_app"
    }
}
