"""Privacy policy and terms, written once and served to both the app and the web.

The Play Store listing needs a public URL, the app needs readable screens, and the DPDP
Act needs the notice a user consented to to be recoverable. All three read from here, and
POLICY_VERSION is stored on every consent record so an old consent can be matched to the
text that was shown at the time.
"""

POLICY_VERSION = "2026-12-18"
CONTACT_EMAIL = "support@mandivista.in"
GRIEVANCE_OFFICER = "Grievance Officer, MandiVista"

PRIVACY: list[tuple[str, list[str]]] = [
    (
        "What this policy covers",
        [
            "MandiVista is a market-intelligence and trade-directory app for Indian commodity "
            "businesses. This policy explains what we collect, why, how long we keep it and how you "
            "can get it removed.",
            "We follow the Digital Personal Data Protection Act, 2023. You can withdraw any consent "
            "given here at any time, and withdrawing is as easy as giving it.",
        ],
    ),
    (
        "What we collect",
        [
            "Your mobile number, which is how you sign in. We verify it with a one-time password.",
            "Your name, business name, business type, city and state, which you enter during sign-up "
            "and which appear on your business card in Connect once approved.",
            "The commodities and markets you follow, your watchlist, saved traders and price alerts.",
            "If you turn on contact matching, a one-way cryptographic hash of each phone number in "
            "your phone book, and the name you have saved against it.",
            "Basic usage events, such as which screens are opened, so we can fix what is slow or "
            "broken.",
        ],
    ),
    (
        "Contact matching, and what we never do with your phone book",
        [
            "Contact matching exists so you can see how many contacts you share with another "
            "business before you call a stranger. It is optional and off until you turn it on.",
            "We do not upload your phone book as readable numbers. Each number is converted to a "
            "one-way hash on your device's behalf and only the hash is compared. The hash cannot be "
            "turned back into a number.",
            "A name you have saved is stored so that a shared contact can be shown to you by the "
            "name you already use. It is never shown to the other side. Nobody sees a name from your "
            "phone book except you.",
            "We never message, call or market to people in your phone book, and we never sell or "
            "share this data with anyone.",
            "You can withdraw this consent in Settings, Privacy. Withdrawal deletes every stored "
            "hash and name immediately, and mutual counts disappear for you and for others.",
        ],
    ),
    (
        "Prices and market data",
        [
            "Prices shown in the app are collected from trade groups and public sources, cleaned and "
            "reviewed. They are indicative market information, not an offer, a quotation or "
            "investment advice.",
            "You remain responsible for your own trades. Verify a rate with the mandi or the "
            "counterparty before acting on it.",
        ],
    ),
    (
        "How we use what we collect",
        [
            "To run the app: sign you in, show your markets, send the alerts you set.",
            "To show your business in Connect, after our team approves it.",
            "To count mutual contacts, if you have turned that on.",
            "To take payment for a Pro subscription, through Google Play in the Android app or "
            "our payment provider on the website, and to check with them that it went through.",
            "We do not sell personal data, and a paid plan never moves a business above a more "
            "relevant one in search.",
        ],
    ),
    (
        "Who else sees it",
        [
            "Whoever takes the payment for a subscription. In the Android app that is Google "
            "Play, because Google requires it; on our website it is Razorpay. Card and UPI "
            "details are entered with them and never reach our servers. Where Google takes the "
            "payment it tells us only that a subscription is running and when it ends.",
            "Our SMS provider, to deliver your one-time password.",
            "Our hosting and database providers, who store the data on our behalf in India.",
            "A government or court order, where the law requires it.",
        ],
    ),
    (
        "How long we keep it",
        [
            "Account data stays while your account is open. Contact hashes stay until you withdraw "
            "consent or delete your account.",
            "If you delete your account we remove your profile, watchlist, alerts, saved traders and "
            "contact hashes within 30 days. We keep invoices and payment records for as long as tax "
            "law requires.",
        ],
    ),
    (
        "Your rights",
        [
            "You can see and correct your details in the app, in Settings.",
            "You can withdraw contact-matching consent at any time in Settings, Privacy.",
            "You can delete your account and data from Settings, Privacy, Delete my account.",
            "You can ask us what we hold about you, or complain about how we handled it, by writing "
            f"to {CONTACT_EMAIL}. We reply within 30 days.",
        ],
    ),
    (
        "Children",
        [
            "MandiVista is a business tool and is not meant for anyone under 18. We do not knowingly "
            "collect data from children.",
        ],
    ),
    (
        "Contact",
        [
            f"{GRIEVANCE_OFFICER}, reachable at {CONTACT_EMAIL}.",
            "If you are not satisfied with our reply you may approach the Data Protection Board of "
            "India.",
        ],
    ),
]

TERMS: list[tuple[str, list[str]]] = [
    (
        "Agreement",
        [
            "By using MandiVista you agree to these terms. If you do not agree, please stop using "
            "the app.",
        ],
    ),
    (
        "Who can use it",
        [
            "You must be 18 or older and using the app for a business purpose.",
            "You are responsible for the number you sign in with and for anything done from your "
            "account.",
        ],
    ),
    (
        "Market information is indicative",
        [
            "Prices, arrivals, trends and any outlook in the app are indicative market information "
            "gathered from trade sources. They are not an offer, a quotation, a guarantee of a rate, "
            "or investment advice.",
            "We take care to clean and review what we publish, but we do not warrant that any figure "
            "is accurate or current. Check with the mandi or your counterparty before you trade.",
            "MandiVista is not liable for a trading loss, a missed trade, or any decision taken on "
            "the strength of what the app showed.",
        ],
    ),
    (
        "Your business listing",
        [
            "You confirm that the business details you enter are true and that you are entitled to "
            "list the business.",
            "Listings appear in Connect only after our team approves them, and we may decline, edit "
            "or remove a listing that looks false, duplicated or abusive.",
            "The directory may not be scraped, exported or used to build a competing list.",
        ],
    ),
    (
        "Fair use",
        [
            "Do not use the app to send bulk or unsolicited messages to other members.",
            "Do not impersonate another business, or claim a verification you do not hold.",
            "We may suspend an account that breaks these rules.",
        ],
    ),
    (
        "Subscriptions and payment",
        [
            "Pro is sold as a monthly or yearly subscription at the price shown in the app at the "
            "time you subscribe. A discount applies for the life of that subscription unless stated "
            "otherwise.",
            "In the Android app, payment is taken by Google Play, which is what Google requires "
            "of an app on the Play Store. On our website it is taken by Razorpay. A subscription "
            "renews until you cancel it.",
            "You may cancel at any time, and Pro stays active until the end of the period you have "
            "paid for. A subscription bought through Google Play is cancelled in Google Play, and "
            "refunds for it are Google's to give. We do not refund part of a period, except where "
            "the law requires it.",
            "If a payment fails your account returns to the Free plan, and your data stays where it "
            "is.",
        ],
    ),
    (
        "Ending your account",
        [
            "You can delete your account from Settings, Privacy. We may close an account that breaks "
            "these terms.",
            "Some records, such as invoices, are kept for as long as tax law requires.",
        ],
    ),
    (
        "Changes",
        [
            "We may update these terms, and we will show the new version in the app. Continuing to "
            "use MandiVista after a change means you accept it.",
        ],
    ),
    (
        "Law",
        [
            "These terms are governed by Indian law, and the courts of India have jurisdiction.",
        ],
    ),
]

#: The notice a user sees before contact matching is switched on. Stored by version with the
#: consent record, so what was agreed to can always be recovered.
CONTACT_CONSENT_NOTICE = {
    "version": POLICY_VERSION,
    "purpose": "contact_sync",
    "title": "Allow contact matching",
    "summary": (
        "MandiVista can show how many phone contacts you share with another business, so you know "
        "who you have in common before you call a stranger."
    ),
    "points": [
        "Your phone numbers are converted to one-way hashes. We never store a readable number from "
        "your phone book.",
        "A name you have saved is kept only to show that shared contact back to you. It is never "
        "shown to the other side.",
        "We never call, message or market to anyone in your phone book, and we never sell or share "
        "this data.",
        "You can withdraw this at any time in Settings, Privacy. Withdrawing deletes every stored "
        "hash and name straight away.",
    ],
    "retention": "Kept until you withdraw consent or delete your account.",
}
