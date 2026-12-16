package com.familyupiguard.agent.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

@Dao
interface EventDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(event: EventEntity)

    @Query("SELECT * FROM pending_events ORDER BY created_at_ms ASC")
    suspend fun getAllPending(): List<EventEntity>

    @Query("DELETE FROM pending_events WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("SELECT COUNT(*) FROM pending_events")
    suspend fun countPending(): Int
}
