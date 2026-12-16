package com.familyupiguard.agent.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.familyupiguard.agent.data.sync.EventSyncWorker

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action == Intent.ACTION_BOOT_COMPLETED) {
            EventSyncWorker.enqueue(context)
            EventSyncWorker.enqueuePeriodic(context)
        }
    }
}
