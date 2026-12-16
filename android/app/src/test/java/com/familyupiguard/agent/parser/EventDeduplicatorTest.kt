package com.familyupiguard.agent.parser

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EventDeduplicatorTest {

    @Test
    fun `extracts 12 digit UTR ref from notification text`() {
        val sms = "A/C XX1234 debited by Rs.45.00 on 16Dec. UPI Ref No 435109876543."
        assertEquals("435109876543", EventDeduplicator.extractUtrRef(sms))
    }

    @Test
    fun `returns null when no 12 digit UTR is present`() {
        assertNull(EventDeduplicator.extractUtrRef("Paid ₹40 to tea@okicici"))
    }

    @Test
    fun `deduplicates matching 12 digit UTR even outside 60s window`() {
        val dedup = EventDeduplicator()
        assertFalse(dedup.isDuplicateAndRecord(45.0, "435109876543", 1_000_000L))
        assertTrue(dedup.isDuplicateAndRecord(45.0, "435109876543", 1_120_000L))
    }

    @Test
    fun `deduplicates same amount within 60000ms window when UTR missing on one source`() {
        val dedup = EventDeduplicator()
        // GPay notification arrives without UTR
        assertFalse(dedup.isDuplicateAndRecord(35.0, null, 1_000_000L))
        // Bank SMS arrives 25s later with UTR and same amount
        assertTrue(dedup.isDuplicateAndRecord(35.0, "998877665544", 1_025_000L))
    }

    @Test
    fun `allows same amount after 60000ms window when UTR differs or is null`() {
        val dedup = EventDeduplicator()
        assertFalse(dedup.isDuplicateAndRecord(35.0, null, 1_000_000L))
        assertFalse(dedup.isDuplicateAndRecord(35.0, null, 1_060_001L))
    }

    @Test
    fun `allows different amounts within 60000ms window`() {
        val dedup = EventDeduplicator()
        assertFalse(dedup.isDuplicateAndRecord(25.0, "111122223333", 1_000_000L))
        assertFalse(dedup.isDuplicateAndRecord(40.0, "444455556666", 1_005_000L))
    }
}
