import { test } from "node:test"
import assert from "node:assert/strict"
import { twilioSignature, validTwilio } from "./twilio"

// Twilio's documented example; the expected value was cross-checked with the official twilio npm package (5.x).
const url = "https://mycompany.com/myapp.php?foo=1&bar=2"
const params = { CallSid: "CA1234567890ABCDE", Caller: "+12349013030", Digits: "1234", From: "+12349013030", To: "+18005551212" }

test("Twilio webhook signatures match Twilio's own algorithm and reject tampering", () => {
  assert.equal(twilioSignature("12345", url, params), "0/KCTR6DLpKmkAf8muzZqo1nDgQ=")
  assert.ok(validTwilio("12345", url, params, "0/KCTR6DLpKmkAf8muzZqo1nDgQ="))
  assert.ok(!validTwilio("12345", url, { ...params, Digits: "9999" }, "0/KCTR6DLpKmkAf8muzZqo1nDgQ="))
  assert.ok(!validTwilio("wrong", url, params, "0/KCTR6DLpKmkAf8muzZqo1nDgQ="))
  assert.ok(!validTwilio("12345", url, params, null))
  assert.ok(!validTwilio("", url, params, "0/KCTR6DLpKmkAf8muzZqo1nDgQ="))
})
