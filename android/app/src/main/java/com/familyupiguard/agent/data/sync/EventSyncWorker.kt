package com.familyupiguard.agent.data.sync

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.familyupiguard.agent.data.ConfigStore
import com.familyupiguard.agent.data.local.AppDatabase
import com.familyupiguard.agent.data.remote.ApiClient
import com.familyupiguard.agent.data.remote.TransactionEventDto
import java.util.concurrent.TimeUnit

class EventSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val configStore = ConfigStore(applicationContext)
        val dao = AppDatabase.getInstance(applicationContext).eventDao()
        val api = ApiClient.create(configStore)

        var anyFailure = false

        try {
            val configRes = api.getConfig()
            if (configRes.isSuccessful) {
                configRes.body()?.maxLimit?.let { configStore.setMaxLimit(it) }
            } else {
                anyFailure = true
            }
        } catch (_: Exception) {
            anyFailure = true
        }

        val pending = dao.getAllPending()
        for (entity in pending) {
            try {
                val res = api.postEvent(TransactionEventDto.fromEntity(entity))
                if (res.isSuccessful) {
                    dao.deleteById(entity.id)
                } else {
                    anyFailure = true
                }
            } catch (_: Exception) {
                anyFailure = true
            }
        }

        return if (anyFailure) Result.retry() else Result.success()
    }

    companion object {
        private const val ONE_TIME_WORK_NAME = "upi_guard_event_sync_once"
        private const val PERIODIC_WORK_NAME = "upi_guard_event_sync_periodic"

        private fun connectedConstraints(): Constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        fun enqueue(context: Context) {
            val request = OneTimeWorkRequestBuilder<EventSyncWorker>()
                .setConstraints(connectedConstraints())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                ONE_TIME_WORK_NAME,
                ExistingWorkPolicy.APPEND_OR_REPLACE,
                request
            )
        }

        fun enqueuePeriodic(context: Context) {
            val request = PeriodicWorkRequestBuilder<EventSyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(connectedConstraints())
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                PERIODIC_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        }
    }
}
