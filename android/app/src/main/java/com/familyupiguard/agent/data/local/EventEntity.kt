package com.familyupiguard.agent.data.local

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pending_events")
data class EventEntity(
    @PrimaryKey
    val id: String,
    @ColumnInfo(name = "utr_ref")
    val utrRef: String?,
    val amount: Double,
    val recipient: String,
    @ColumnInfo(name = "source_app")
    val sourceApp: String,
    val status: String,
    @ColumnInfo(name = "limit_applied")
    val limitApplied: Double,
    val timestamp: String,
    @ColumnInfo(name = "created_at_ms")
    val createdAtMs: Long = System.currentTimeMillis()
)
