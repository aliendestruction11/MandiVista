"""Security guards that must not regress. All in-process — no server needed."""
import asyncio

import pytest

import conftest  # noqa: F401  (sets the env defaults app.core.config needs)

# Routes that are deliberately reachable without signing in. Everything else
# needs a user, and everything under /api/admin needs an admin.
PUBLIC_ROUTES = {
    ("GET", "/api/"),
    ("GET", "/api/health"),
    ("POST", "/api/auth/request-otp"),
    ("POST", "/api/auth/verify-otp"),
    ("POST", "/api/auth/refresh"),
    ("GET", "/api/reference/business-types"),
    ("GET", "/api/reference/states"),
    ("GET", "/api/reference/commodities"),
    # Meta calls these; the GET checks the verify token, the POST the signature.
    ("GET", "/api/admin/webhook/whatsapp"),
    ("POST", "/api/admin/webhook/whatsapp"),
    ("GET", "/api/media/{path:path}"),
    # Razorpay calls this; it checks the signature.
    ("POST", "/api/payments/webhook"),
    ("GET", "/api/legal/privacy"),
    ("GET", "/api/legal/terms"),
    ("GET", "/api/legal/consent-notice"),
    ("GET", "/api/legal/privacy.html"),
    ("GET", "/api/legal/terms.html"),
}


def _dependency_names(dependant, acc=None):
    acc = set() if acc is None else acc
    for dep in dependant.dependencies:
        acc.add(getattr(dep.call, "__qualname__", repr(dep.call)))
        _dependency_names(dep, acc)
    return acc


def _routes():
    from fastapi import routing
    from fastapi.routing import APIRoute

    from server import app

    # Newer FastAPI keeps included routers nested; iter_route_contexts flattens
    # them with their full prefixes. Older releases flatten app.routes itself.
    if hasattr(routing, "iter_route_contexts"):
        routes = [
            (ctx.path, ctx.route) for ctx in routing.iter_route_contexts(app.router.routes)
        ]
    else:
        routes = [(r.path, r) for r in app.routes]
    routes = [(path, r) for path, r in routes if isinstance(r, APIRoute)]
    assert len(routes) > 100, "route walk found too few routes to be meaningful"
    for path, route in routes:
        for method in route.methods:
            yield method, path, _dependency_names(route.dependant)


def test_every_route_outside_the_public_list_needs_a_signed_in_user():
    open_routes = [
        (m, p) for m, p, deps in _routes()
        if (m, p) not in PUBLIC_ROUTES and "get_current_user" not in deps
    ]
    assert open_routes == [], f"routes reachable without signing in: {open_routes}"


def test_every_admin_route_needs_an_admin_role():
    unguarded = [
        (m, p) for m, p, deps in _routes()
        if p.startswith("/api/admin") and (m, p) not in PUBLIC_ROUTES
        and not deps & {"require_admin", "require_super_admin"}
    ]
    assert unguarded == [], f"admin routes without a role check: {unguarded}"


def test_console_fallback_never_shows_the_code(monkeypatch):
    """SMS_PROVIDER names a real provider but nothing is activated yet: the code
    goes to the log, never back to the phone that asked for it."""
    from app.services import sms

    async def no_config(*_args, **_kwargs):
        return None

    monkeypatch.setattr(sms, "get_active_config", no_config)
    monkeypatch.setattr(sms, "get_db", lambda: None)

    monkeypatch.setattr(sms.settings, "SMS_PROVIDER", "msg91")
    provider = asyncio.run(sms.get_sms_provider())
    assert provider.exposes_code is False

    monkeypatch.setattr(sms.settings, "SMS_PROVIDER", "console")
    provider = asyncio.run(sms.get_sms_provider())
    assert provider.exposes_code is True


@pytest.mark.parametrize(
    "path",
    [
        "mandivista/users/abc/kyc.pdf",
        "mandivista/commodities/../users/x.jpg",
        "mandivista/commodities/abc/x.jpg?admin=1",
        "mandivista/commodities/abc/x.jpg#frag",
        "mandivista/commodities/abc/def/x.jpg",
    ],
)
def test_media_serves_only_public_photo_paths(path):
    from app.api.media import SAFE_PATH

    assert not SAFE_PATH.match(path)


@pytest.mark.parametrize(
    "path",
    ["mandivista/commodities/65f0a1b2c3/ab12.jpg", "mandivista/varieties/eagle-dhaniya/ab12.webp"],
)
def test_media_serves_commodity_and_variety_photos(path):
    from app.api.media import SAFE_PATH

    assert SAFE_PATH.match(path)


def test_chat_zip_with_oversized_text_is_refused(monkeypatch):
    import io
    import zipfile

    from app.api import admin_ingest

    monkeypatch.setattr(admin_ingest, "MAX_CHAT_TEXT_BYTES", 1000)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("_chat.txt", "x" * 5000)
    with pytest.raises(ValueError):
        admin_ingest._files_from_upload("chat.zip", buf.getvalue())
