"""Shared fixtures for MandiVista backend tests."""
import os
import random
import time

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://market-data-12.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def base_url():
    return API


@pytest.fixture
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def unique_mobile() -> str:
    """Return a fresh 10-digit Indian mobile (starts 6-9) for isolated tests."""
    # 9700000101..9700099999 style: prefix + random 6 digits
    return f"97{random.randint(10, 99)}{random.randint(100000, 999999)}"


@pytest.fixture
def new_mobile():
    return unique_mobile()


def request_otp(client, mobile):
    return client.post(f"{API}/auth/request-otp", json={"mobile": mobile})


def verify_otp(client, mobile, code):
    return client.post(f"{API}/auth/verify-otp", json={"mobile": mobile, "code": code})


def login(client, mobile=None):
    """Full flow: request-otp -> verify-otp. Returns (tokens dict, mobile)."""
    mobile = mobile or unique_mobile()
    r = request_otp(client, mobile)
    assert r.status_code == 200, r.text
    code = r.json()["dev_code"]
    v = verify_otp(client, mobile, code)
    assert v.status_code == 200, v.text
    return v.json(), mobile
