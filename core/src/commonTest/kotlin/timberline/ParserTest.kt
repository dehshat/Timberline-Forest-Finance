package timberline

import kotlin.test.*

/** Every message here is made up. */
class ParserTest {
    private val today = "2026-12-20"
    private fun p(s: String) = parseTransaction(s, today)
    private fun ok(s: String, amount: Long, debit: Boolean, kind: Kind, merchant: String? = null, acct: String? = null, method: String? = null, cat: String? = null, day: String? = null, ref: String? = null) {
        val r = p(s); assertNull(r.reason, "ignored: $s")
        assertEquals(amount, r.amount, s); assertEquals(debit, r.debit, "direction: $s"); assertEquals(kind, r.kind, s)
        merchant?.let { assertEquals(it, r.merchant, s) }; acct?.let { assertEquals(it, r.acct, s) }; method?.let { assertEquals(it, r.method, s) }; cat?.let { assertEquals(it, r.cat, s) }; day?.let { assertEquals(it, r.day, s) }; ref?.let { assertEquals(it, r.ref, s) }
    }
    private fun no(s: String, reason: String) = assertEquals(reason, p(s).reason, s)

    @Test fun specExample() = ok("INR 2,450.00 debited from A/c XX1234 on 12-Dec-26 towards UPI ZOMATO. Ref 123456789012.", 245000, true, Kind.SPEND, "Zomato", "1234", "UPI", "Food", "2026-12-12", "123456789012")
    @Test fun specExampleIsConfident() = assertTrue(p("INR 2,450.00 debited from A/c XX1234 on 12-Dec-26 towards UPI ZOMATO. Ref 123456789012.").confidence >= 90)

    @Test fun banks() {
        ok("Sent Rs.500.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 12/12/26\nRef 523412345678\nNot You? Call 18002586161", 50000, true, Kind.SPEND, "Swiggy", "1234", cat = "Food", day = "2026-12-12")
        ok("Spent Rs.1499 On HDFC Bank Card 4321 At AMAZON PAY On 2026-12-11:18:22:10. Not You? To Block Call 18002586161", 149900, true, Kind.SPEND, "Amazon Pay", "4321", "CARD", "Shopping", "2026-12-11")
        ok("ICICI Bank Acct XX123 debited for Rs 340.00 on 12-Dec-26; UBER INDIA credited. UPI:534512345678. Call 18002662 for dispute.", 34000, true, Kind.SPEND, "Uber India", "123", "UPI", "Transit")
        ok("INR 899.00 spent using ICICI Bank Card XX9001 on 10-Dec-26 on NETFLIX. Avl Limit: INR 1,20,000.00. If not you, call 1800 2662.", 89900, true, Kind.SPEND, "Netflix", "9001", "CREDIT_CARD", "Fun")
        ok("Dear UPI user A/C X4567 debited by 120.0 on date 12Dec26 trf to METRO RAIL Refno 534567890123. If not u? call 1800111109. -SBI", 12000, true, Kind.SPEND, "Metro Rail", "4567", "UPI", "Transit", "2026-12-12")
        ok("INR 2450.00 debited\nA/c no. XX7788\n12-12-26, 10:22:11\nUPI/P2M/534512340000/BIGBASKET\nNot you? SMS BLOCKUPI Cust ID to 919951860002\nAxis Bank", 245000, true, Kind.SPEND, "Bigbasket", "7788", "UPI", "Food")
        ok("Sent Rs.75.00 from Kotak Bank AC X5566 to chaayos@ybl on 12-12-26.UPI Ref 534511112222. Not you, https://kotak.com/KBANKT/Fraud", 7500, true, Kind.SPEND, "Chaayos", "5566", "UPI", "Food")
        ok("Your A/C XXXXXXX8899 is debited by INR 3,200.00 on 12/12/26 14:05 for APOLLO PHARMACY. New Bal :INR 45,120.55. Team IDFC FIRST Bank", 320000, true, Kind.SPEND, "Apollo Pharmacy", "8899", cat = "Health")
    }
    @Test fun credits() {
        ok("Rs.85,000.00 credited to A/c XX1234 on 01-Dec-26 by NEFT SALARY ACME LTD. Avl Bal Rs.1,02,340.00", 8500000, false, Kind.INCOME, "Salary", "1234", "NEFT")
        ok("Rs 500.00 credited to a/c XX1234 on 11-12-26 by a/c linked to VPA friend@okaxis (UPI Ref No 534500001111).", 50000, false, Kind.INCOME, method = "UPI")
        ok("IMPS: INR 10,000.00 received in A/c XX1234 on 11-Dec-26. Ref 534500002222", 1000000, false, Kind.INCOME, method = "IMPS")
    }
    @Test fun refundsAndReversals() {
        ok("Refund of Rs.1,499.00 from AMAZON has been credited to your Card XX4321 on 15-Dec-26.", 149900, false, Kind.REFUND, "Amazon")
        ok("Your failed UPI txn of Rs 340.00 has been reversed and credited to A/c XX123 on 13-Dec-26. Ref 534512345678", 34000, false, Kind.REFUND)
    }
    @Test fun neutralMovements() {
        ok("Rs.20,000 withdrawn from A/c XX1234 at ATM MG ROAD on 12-Dec-26. Avl Bal Rs 12,000", 2000000, true, Kind.CASH, method = "ATM")
        ok("Payment of Rs 12,500.00 received towards your HDFC Bank Credit Card ending 4321 on 12-Dec-26.", 1250000, false, Kind.CARD_BILL, acct = "4321")
        ok("Rs 12,500.00 debited from A/c XX1234 on 12-Dec-26 towards Credit Card payment. Ref 534500003333", 1250000, true, Kind.CARD_BILL)
        ok("Rs 5000.00 transferred from A/c XX1234 to your own account XX9876 on 12-Dec-26 via IMPS.", 500000, true, Kind.TRANSFER)
        ok("Rs 2,000.00 debited from A/c XX1234 on 05-Dec-26 for SIP in ABC Mutual Fund via NACH.", 200000, true, Kind.SAVE)
    }
    @Test fun recurring() = assertTrue(p("Rs 649.00 debited from A/c XX1234 on 12-Dec-26 for NETFLIX AutoPay. UPI Ref 534500004444").recurring)
    @Test fun footerAboutOtpIsNotAnOtp() = ok("Rs 250.00 debited from A/c XX1234 on 12-Dec-26 to CAFE BLUE via UPI. Never share your OTP with anyone.", 25000, true, Kind.SPEND, "Cafe Blue")

    @Test fun ignored() {
        no("123456 is your OTP for txn of INR 2,450.00 at AMAZON on card XX1234. Do not share it.", "OTP")
        no("OTP for Rs 500 payment to SWIGGY is 556677. Valid for 5 minutes.", "OTP")
        no("Your verification code is 889900", "OTP")
        no("Your UPI PIN has been reset for A/c XX1234.", "SECURITY")
        no("Dear customer, reset your password at netbanking to continue.", "SECURITY")
        no("Transaction of Rs 500.00 at AMAZON on Card XX1234 was declined due to insufficient balance.", "FAILED")
        no("UPI payment of Rs 340 to SWIGGY failed. Any amount debited will be returned.", "FAILED")
        no("You have a pre-approved personal loan of Rs 5,00,000. Apply now!", "MARKETING")
        no("Get flat 50% off up to Rs 200 on your next order. Use code SAVE50", "MARKETING")
        no("Avl Bal in A/c XX1234 is Rs 12,340.50 as on 12-Dec-26.", "BALANCE")
        no("Your card bill of Rs 12,500 is due on 15-Dec-26. Min amount due Rs 625.", "UPCOMING")
        no("Rs 649 will be debited on 15-Dec-26 for NETFLIX via AutoPay from A/c XX1234.", "UPCOMING")
        no("RAHUL has requested Rs 500 through UPI. Approve in your app.", "UPCOMING")
        no("You have logged in to NetBanking on 12-Dec-26 at 10:22.", "LOGIN")
        no("I paid Rs 500 for lunch, send me your half", "NOT_A_TRANSACTION")
        no("Are we still on for dinner tonight?", "NOT_A_TRANSACTION")
    }
    @Test fun redaction() { val r = redact("Rs 500 to rahul@okaxis from A/c XX1234567 ref 534500004444 https://x.y/z"); for (s in listOf("rahul", "1234567", "5345", "x.y")) assertFalse(s in r, r) }
    @Test fun statement() {
        val csv = "Statement for A/c XX1234\nDate,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.,Closing Balance\n01/12/26,NEFT SALARY ACME,N3345566778,,\"85,000.00\",90000\n03/12/26,UPI-SWIGGY-swiggy@ybl,534511119999,450.50,,89549.50\n04/12/26,ATM WDL MG ROAD,000012345678,5000,,84549.50\n"
        val r = parseStatement(csv, "INR", today); assertEquals(3, r.size); assertEquals(Kind.INCOME, r[0].kind); assertEquals(45050, r[1].amount); assertEquals("Food", r[1].cat); assertEquals("2026-12-03", r[1].day); assertEquals(Kind.CASH, r[2].kind)
        val one = parseStatement("date;description;amount\n2026-12-01;Tesco;-12.50\n2026-12-02;Refund Tesco;12.50", "GBP", today); assertEquals(listOf(true, false), one.map { it.debit }); assertEquals(1250, one[0].amount)
    }
}
