"""All MandiVista core entities (PRD §79).

Batch 1 actively writes: users, otp_challenges, refresh_tokens, business_profiles,
business_contacts, business_commodities, verification_records, mutual_contact_matches,
subscriptions, notifications, analytics_events, commodities, commodity_grades,
market_sources, market_observations, watchlist.

The remaining models are declared now so later batches (Market, Reports, Forecast,
Admin, WhatsApp ingestion) plug in without a schema migration.
"""

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.models.base import BaseDocument, PyObjectId, utcnow

BusinessType = Literal[
    "trader", "exporter", "importer", "broker", "processor", "warehouse"
]
VerificationStatus = Literal["pending", "verified", "rejected", "changes_requested"]
AccountStatus = Literal["active", "deactivated", "blocked"]
UserRole = Literal["user", "market_admin", "verification_admin", "super_admin"]
Plan = Literal["free", "pro"]
TrialStatus = Literal["eligible", "active", "used", "expired", "not_eligible"]
CommodityCategory = Literal["grains", "spices", "pulses", "oilseeds", "cotton", "oils", "meals", "others"]
ForecastDirection = Literal["bullish", "neutral", "bearish", "unavailable"]
ValidationStatus = Literal["pending", "auto_validated", "admin_approved", "flagged", "rejected", "superseded"]
Language = Literal["en", "hi"]


# --------------------------------------------------------------------- auth
class User(BaseDocument):
    name: Optional[str] = None
    mobile: str
    language: Language = "en"
    role: UserRole = "user"
    account_status: AccountStatus = "active"
    onboarding_completed: bool = False
    contacts_permission_granted: bool = False
    last_login_at: Optional[datetime] = None


class OtpChallenge(BaseDocument):
    mobile: str
    code_hash: str
    expires_at: datetime
    attempts: int = 0
    consumed: bool = False
    send_count: int = 1
    last_sent_at: datetime = Field(default_factory=utcnow)


class RefreshToken(BaseDocument):
    user_id: PyObjectId
    token_hash: str
    expires_at: datetime
    revoked: bool = False


# ---------------------------------------------------------------- business
class BusinessProfile(BaseDocument):
    # Admin-created directory records are unclaimed (owner_user_id is None) until a
    # real owner logs in with the matching mobile and claims the listing.
    owner_user_id: Optional[PyObjectId] = None
    source_reference: Optional[str] = None
    business_name: str
    business_types: list[BusinessType] = Field(default_factory=list)
    city: str
    #: Blank for a business outside India, where `country` carries the location instead.
    state: str
    country: str = "India"
    address: Optional[str] = None
    business_since: Optional[int] = None
    overview: Optional[str] = None
    primary_contact_name: Optional[str] = None
    primary_contact_mobile: str
    gst_number: Optional[str] = None
    iec_number: Optional[str] = None
    website: Optional[str] = None
    verification_status: VerificationStatus = "pending"
    trusted_by_mandivista: bool = False
    featured: bool = False
    is_published: bool = False
    logo_url: Optional[str] = None
    initials: Optional[str] = None


class BusinessContact(BaseDocument):
    business_id: PyObjectId
    contact_name: Optional[str] = None
    contact_type: Literal["primary", "secondary", "landline"] = "secondary"
    mobile: str
    whatsapp_enabled: bool = True
    status: Literal["active", "inactive"] = "active"


class BusinessCommodity(BaseDocument):
    business_id: PyObjectId
    commodity_id: PyObjectId


class VerificationRecord(BaseDocument):
    business_id: PyObjectId
    gst_number: Optional[str] = None
    gst_document_url: Optional[str] = None
    status: VerificationStatus = "pending"
    reviewer_user_id: Optional[PyObjectId] = None
    reviewer_note: Optional[str] = None
    reviewed_at: Optional[datetime] = None


class MutualContactMatch(BaseDocument):
    """Phone-number matching only (PRD §22). No business-name matching, ever."""

    user_id: PyObjectId
    matched_mobile_hash: str
    matched_business_id: PyObjectId
    status: Literal["active", "stale"] = "active"


class SavedTrader(BaseDocument):
    user_id: PyObjectId
    business_id: PyObjectId


class BusinessPhoto(BaseDocument):
    """Optional future feature (PRD §13) — approval fields present, unused in V1."""

    business_id: PyObjectId
    image_url: str
    approval_status: Literal["pending", "approved", "rejected"] = "pending"
    reviewer_user_id: Optional[PyObjectId] = None


# --------------------------------------------------------------- commodity
class Commodity(BaseDocument):
    slug: str
    name: str
    name_hi: Optional[str] = None
    category: CommodityCategory
    description: Optional[str] = None
    photo_url: Optional[str] = None
    encyclopedia: dict[str, Any] = Field(default_factory=dict)
    publication_status: Literal["draft", "published"] = "published"
    is_tracked: bool = True


class CommodityGrade(BaseDocument):
    commodity_id: PyObjectId
    grade_name: str
    description: Optional[str] = None
    colour: Optional[str] = None
    characteristics: list[str] = Field(default_factory=list)
    quality_parameters: dict[str, Any] = Field(default_factory=dict)
    commercial_use: Optional[str] = None
    photo_url: Optional[str] = None


# ------------------------------------------------------------------ market
class MarketSource(BaseDocument):
    name: str
    source_type: Literal["whatsapp_report", "government_api", "weather_api", "trade_stats", "reporter", "demo"]
    commodity_coverage: list[str] = Field(default_factory=list)
    market_coverage: list[str] = Field(default_factory=list)
    reliability: dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True


class RawMarketInput(BaseDocument):
    """Untouched inbound payload, kept separate from normalized records (PRD §81)."""

    source_id: Optional[PyObjectId] = None
    channel: Literal["whatsapp", "upload", "api"] = "whatsapp"
    content_type: Literal["text", "image", "pdf", "json"] = "text"
    raw_text: Optional[str] = None
    file_url: Optional[str] = None
    received_at: datetime = Field(default_factory=utcnow)
    extraction_status: Literal["pending", "extracted", "failed"] = "pending"


class MarketObservation(BaseDocument):
    commodity_id: PyObjectId
    market_name: str
    state: Optional[str] = None
    grade: Optional[str] = None
    observed_on: str  # ISO date (YYYY-MM-DD) — BSON has no date-only type
    price: Optional[float] = None
    min_price: Optional[float] = None
    max_price: Optional[float] = None
    modal_price: Optional[float] = None
    arrivals: Optional[float] = None
    arrivals_unit: str = "bags"
    direction: Optional[Literal["up", "down", "flat"]] = None
    demand_note: Optional[str] = None
    supply_note: Optional[str] = None
    source_id: Optional[PyObjectId] = None
    raw_input_id: Optional[PyObjectId] = None
    validation_status: ValidationStatus = "auto_validated"


class MarketReport(BaseDocument):
    commodity_id: PyObjectId
    report_date: str  # ISO date
    headline: str
    summary: str
    body: Optional[str] = None
    forecast_direction: ForecastDirection = "unavailable"
    factors: list[dict[str, Any]] = Field(default_factory=list)
    publication_status: Literal["draft", "published"] = "draft"


class MarketNews(BaseDocument):
    headline: str
    headline_hi: Optional[str] = None
    summary: Optional[str] = None
    summary_hi: Optional[str] = None
    body: Optional[str] = None
    body_hi: Optional[str] = None
    takeaways_hi: list[str] = Field(default_factory=list)
    category: Optional[str] = None
    commodity_ids: list[PyObjectId] = Field(default_factory=list)
    source_name: Optional[str] = None
    source_url: Optional[str] = None
    image_url: Optional[str] = None
    published_at: datetime = Field(default_factory=utcnow)
    is_market_wide: bool = True
    #: Counted for real, one per opened article. Never seeded.
    views: int = 0


class Forecast(BaseDocument):
    commodity_id: PyObjectId
    direction: ForecastDirection = "unavailable"
    factors: list[dict[str, Any]] = Field(default_factory=list)
    data_snapshot: dict[str, Any] = Field(default_factory=dict)
    model_version: str = "v0"
    unavailable_reason: Optional[str] = None


class ForecastOutcome(BaseDocument):
    forecast_id: PyObjectId
    observed_result: Optional[str] = None
    outcome_date: Optional[str] = None
    accuracy_status: Literal["pending", "correct", "incorrect", "inconclusive"] = "pending"


# ------------------------------------------------------------- user assets
class WatchlistItem(BaseDocument):
    user_id: PyObjectId
    commodity_id: PyObjectId


class PriceAlert(BaseDocument):
    user_id: PyObjectId
    commodity_id: PyObjectId
    market_name: Optional[str] = None
    grade: Optional[str] = None
    direction: Literal["above", "below"]
    threshold: float
    metric: Literal["modal", "min", "max"] = "modal"
    status: Literal["active", "triggered", "paused"] = "active"
    triggered_at: Optional[datetime] = None


class Notification(BaseDocument):
    user_id: PyObjectId
    notif_type: str
    title: str
    body: Optional[str] = None
    commodity_id: Optional[PyObjectId] = None
    read: bool = False


class Subscription(BaseDocument):
    user_id: PyObjectId
    plan: Plan = "free"

    @field_validator("plan", mode="before")
    @classmethod
    def _resolve_retired_plan(cls, value: Any) -> Any:
        """Documents written before the Elite tier was dropped must stay readable."""
        return {"elite": "pro"}.get(value, value)

    billing_cycle: Optional[Literal["monthly", "yearly"]] = None
    start_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    auto_renew: bool = False
    payment_reference: Optional[str] = None
    #: "razorpay" for a web purchase, "google_play" for one made inside the Android
    #: app. Play purchases are re-checked against Google, so the token is kept.
    payment_source: Optional[Literal["razorpay", "google_play"]] = None
    play_purchase_token: Optional[str] = None
    trial_status: TrialStatus = "eligible"
    trial_start: Optional[datetime] = None
    trial_expiry: Optional[datetime] = None
    grace_until: Optional[datetime] = None


class ContactEvent(BaseDocument):
    """One row per (user, business, day) — enforces the Free 3/day cap (PRD §23)."""

    user_id: PyObjectId
    business_id: PyObjectId
    contact_date: str
    channels: list[str] = Field(default_factory=list)


class AdminAuditLog(BaseDocument):
    admin_user_id: PyObjectId
    action: str
    record_type: str
    record_id: Optional[str] = None
    previous_value: Optional[dict[str, Any]] = None
    new_value: Optional[dict[str, Any]] = None


class AnalyticsEvent(BaseDocument):
    user_id: Optional[PyObjectId] = None
    event: str
    props: dict[str, Any] = Field(default_factory=dict)


class HelpRequest(BaseDocument):
    """Private 'Can't find a business?' request (PRD §20). Never a public lead."""

    user_id: PyObjectId
    raw_text: str
    structured: dict[str, Any] = Field(default_factory=dict)
    status: Literal["open", "in_progress", "closed"] = "open"


# ------------------------------------------------------------- API schemas
class RequestOtpIn(BaseModel):
    mobile: str
    country_code: str = "+91"


class VerifyOtpIn(BaseModel):
    mobile: str
    code: str


class RefreshIn(BaseModel):
    refresh_token: str


class OnboardingIn(BaseModel):
    name: str
    business_name: str
    business_types: list[BusinessType] = Field(default_factory=list)
    city: str
    state: str
    commodity_ids: list[str] = Field(default_factory=list)
    contacts_permission_granted: bool = False


class ContactsSyncIn(BaseModel):
    mobiles: list[str] = Field(default_factory=list)


class LanguageIn(BaseModel):
    language: Language


class AdminBusinessIn(BaseModel):
    business_name: str
    contact_name: Optional[str] = None
    mobile: Optional[str] = None
    #: Blank is allowed for a business outside India; `country` locates it instead.
    state: str = ""
    city: str
    country: str = "India"
    address: Optional[str] = None
    email: Optional[str] = None
    #: Numbers the cell held besides the primary one, and one that is not an Indian
    #: mobile, kept as written rather than trimmed into somebody else's number.
    other_number: Optional[str] = None
    extra_numbers: list[str] = Field(default_factory=list)
    business_types: list[BusinessType] = Field(default_factory=list)
    commodities: Optional[str] = None  # comma / pipe separated names or slugs
    gst_number: Optional[str] = None
    source_reference: Optional[str] = None


class BulkImportCommitIn(BaseModel):
    rows: list[AdminBusinessIn] = Field(default_factory=list)
