package com.familyupiguard.agent.data.remote

import com.familyupiguard.agent.data.local.EventEntity
import com.google.gson.annotations.SerializedName

data class TransactionEventDto(
    val id: String,
    @SerializedName("utr_ref")
    val utrRef: String?,
    val amount: Double,
    val recipient: String,
    @SerializedName("source_app")
    val sourceApp: String,
    val status: String,
    @SerializedName("limit_applied")
    val limitApplied: Double,
    val timestamp: String
) {
    companion object {
        fun fromEntity(entity: EventEntity) = TransactionEventDto(
            id = entity.id,
            utrRef = entity.utrRef,
            amount = entity.amount,
            recipient = entity.recipient,
            sourceApp = entity.sourceApp,
            status = entity.status,
            limitApplied = entity.limitApplied,
            timestamp = entity.timestamp
        )
    }
}

data class IngestEventResponse(
    val ok: Boolean,
    val deduplicated: Boolean,
    val event: TransactionEventDto?
)

data class AppConfigDto(
    val id: String,
    @SerializedName("max_limit")
    val maxLimit: Double
)
