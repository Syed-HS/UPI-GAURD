package com.familyupiguard.agent.parser

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class AmountParserTest {

    @Test
    fun `extracts rupee symbol amount with commas and decimals`() {
        assertEquals(1250.50, AmountParser.extractAmount("Paying ₹1,250.50")!!, 0.001)
        assertEquals(50.0, AmountParser.extractAmount("₹ 50")!!, 0.001)
    }

    @Test
    fun `extracts Rs and INR prefixed amounts`() {
        assertEquals(500.0, AmountParser.extractAmount("Debited Rs. 500 from A/C")!!, 0.001)
        assertEquals(2499.75, AmountParser.extractAmount("INR 2,499.75 paid to merchant")!!, 0.001)
    }

    @Test
    fun `extracts bare numeric amount only when allowed`() {
        assertNull(AmountParser.extractAmount("750", allowBareNumber = false))
        assertEquals(750.0, AmountParser.extractAmount("750", allowBareNumber = true)!!, 0.001)
    }

    @Test
    fun `rejects zero and blank inputs`() {
        assertNull(AmountParser.extractAmount("₹0.00"))
        assertNull(AmountParser.extractAmount("   "))
    }

    @Test
    fun `parses amount and VPA recipient from node texts`() {
        val parsed = AmountParser.parseFromTexts(
            listOf(
                "Google Pay",
                "Paying Chai Point",
                "chaipoint@okaxis",
                "₹120.00",
                "Proceed to pay"
            )
        )
        assertNotNull(parsed)
        assertEquals(120.0, parsed!!.amount, 0.001)
        assertEquals("chaipoint@okaxis", parsed.recipient)
    }

    @Test
    fun `falls back to Paying recipient name when no VPA present`() {
        val parsed = AmountParser.parseFromTexts(
            listOf(
                "Paying Ramesh Kirana",
                "₹",
                "450"
            )
        )
        assertNotNull(parsed)
        assertEquals(450.0, parsed!!.amount, 0.001)
        assertEquals("Ramesh Kirana", parsed.recipient)
    }
}
