package io.github.dehshat.timberline

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Made-up messages only. */
@RunWith(AndroidJUnit4::class)
class SmsTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val day = LocalDate.now().format(DateTimeFormatter.ofPattern("dd-MMM-yy", Locale.ENGLISH))
    @Before fun clean() = Core.get(context).reset()
    private fun view() = JSONObject(Core.get(context).call("{\"cmd\":\"view\",\"now\":1,\"today\":\"${LocalDate.now()}\"}")).getJSONObject("result")

    @Test fun aPaymentWaitsAndIsNotRecorded() {
        val text = "INR 2,450.00 debited from A/c XX1234 on $day towards UPI ZOMATO. Ref 123456789012."
        assertTrue(SmsReceiver.take(context, text)); assertFalse("the same message again", SmsReceiver.take(context, text))
        val v = view(); assertEquals(1, v.getJSONArray("candidates").length()); assertEquals(0, v.getInt("entries"))
        assertFalse("the text isn't kept", "debited" in Core.get(context).call("{\"cmd\":\"export\",\"now\":1,\"today\":\"${LocalDate.now()}\"}"))
    }

    @Test fun codesAndOffersAreDropped() {
        assertFalse(SmsReceiver.take(context, "123456 is your OTP for a payment of INR 2,450.00 at ZOMATO. Do not share it."))
        assertFalse(SmsReceiver.take(context, "Get a pre-approved loan of INR 5,00,000 today!"))
        assertEquals(0, view().getJSONArray("candidates").length())
    }

    @Test fun offUntilSwitchedOn() = assertFalse(SmsGate.isOn(context))
}
