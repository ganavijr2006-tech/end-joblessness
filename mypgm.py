"""
profile_validator.py

Usage:
    pip install phonenumbers email-validator python-magic Flask transformers torch

Then run examples at bottom or import validate_profile from this file.
"""

import re
from email_validator import validate_email as ev_validate, EmailNotValidError
import phonenumbers
from typing import Dict, Any, List
try:
    from transformers import pipeline
    AI_AVAILABLE = True
except ImportError:
    AI_AVAILABLE = False

# --- Config / small blocklists (extend as needed) ---
PROMO_KEYWORDS = [
    "buy", "discount", "sale", "subscribe", "follow", "promo", "contact us",
    "visit", "click", "offer", "free", "work from home"
]

SUSPICIOUS_NAME_KEYWORDS = [
    "king", "queen", "boss", "admin", "support", "love", "mr.", "ms.", "mrs."
]

DISPOSABLE_EMAIL_DOMAINS = {
    "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com",
    "trashmail.com", "maildrop.cc"
}

PROFANITY_SNIPPET = {"damn", "shit", "fuck", "bitch", "asshole"}  # expand as needed

EMOJI_PATTERN = re.compile(
    "[\U00010000-\U0010ffff]", flags=re.UNICODE
)  # rough emoji/range detection

# Name pattern: allow letters + some common name punctuation (space, hyphen, apostrophe)
NAME_ALLOWED = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ' \-\.]{2,60}$")

# Simple location forbidden words / placeholders
INVALID_LOCATIONS = {"my area", "near bus stand", "somewhere", "nowhere", "earth"}

# Phone fallback pattern for purely-numeric local numbers
NUMERIC_PATTERN = re.compile(r"^\+?\d[\d\-\s]{5,}$")


# --- Utility helpers ---
def has_emoji(s: str) -> bool:
    return bool(EMOJI_PATTERN.search(s))


def repeated_chars(s: str, threshold: int = 4) -> bool:
    # detects runs like 'aaaaa' or '111111'
    return bool(re.search(r"(.)\1{" + str(threshold - 1) + r",}", s))


def contains_promo_text(s: str) -> bool:
    s_lower = s.lower()
    return any(kw in s_lower for kw in PROMO_KEYWORDS)


def contains_profanity(s: str) -> bool:
    s_lower = re.sub(r"[^\w\s]", " ", s.lower())
    return any(word in s_lower.split() for word in PROFANITY_SNIPPET)


def domain_from_email(email: str) -> str:
    try:
        return email.split("@", 1)[1].lower()
    except Exception:
        return ""


# --- AI-based detection ---
def ai_detect_fake_profile(text: str) -> List[str]:
    """
    Uses AI to detect if the text (e.g., bio) indicates a fake/spam profile.
    Returns list of issues if detected.
    """
    if not AI_AVAILABLE or not text.strip():
        return []
    try:
        # Load a pre-trained model for toxic/spam detection
        classifier = pipeline("text-classification", model="martin-ha/toxic-comment-model")
        result = classifier(text)
        # Model returns [{'label': 'toxic', 'score': 0.99}] or similar
        if result and result[0]['label'].lower() == 'toxic' and result[0]['score'] > 0.5:
            return ["AI detected potentially toxic/spam content in bio (likely fake profile)."]
    except Exception as e:
        # If AI fails, don't add issues
        pass
    return []


# --- Validators ---
def validate_name(name: str) -> List[str]:
    name = (name or "").strip()
    issues = []
    if not name:
        issues.append("Name is empty.")
        return issues

    if has_emoji(name):
        issues.append("Name contains emojis.")
    if any(char.isdigit() for char in name):
        issues.append("Name contains digits.")
    if re.search(r"[!@#$%^&*_=+<>/\\\[\]{}|~`]", name):
        issues.append("Name contains disallowed special characters.")
    if repeated_chars(name, threshold=4):
        issues.append("Name contains repeated characters (likely spam).")
    if contains_promo_text(name):
        issues.append("Name looks promotional.")
    # check allowed pattern (letters, spaces, apostrophe, hyphen, dot)
    if not NAME_ALLOWED.match(name):
        # If it fails but isn't already flagged, add generic flag
        issues.append("Name contains unusual characters or is too long/short.")
    # suspicious keywords
    lower = name.lower()
    for kw in SUSPICIOUS_NAME_KEYWORDS:
        if kw in lower.split():
            issues.append(f"Name contains suspicious token: '{kw}'.")
    # single-word usernames like superstar123 are OK if they pass other tests; optional rule:
    if len(name.split()) == 1 and len(name) < 2:
        issues.append("Name too short.")
    return list(dict.fromkeys(issues))


def validate_email_field(email: str) -> List[str]:
    email = (email or "").strip()
    issues = []
    if not email:
        issues.append("Email is empty.")
        return issues
    try:
        ev_validate(email)
    except EmailNotValidError as e:
        issues.append(f"Email is invalid: {str(e)}")
        return issues
    domain = domain_from_email(email)
    if domain in DISPOSABLE_EMAIL_DOMAINS:
        issues.append("Email domain is a known disposable mail provider.")
    if contains_promo_text(email):
        issues.append("Email looks promotional.")
    if repeated_chars(email, threshold=5):
        issues.append("Email contains long repeated character sequences.")
    return issues


def validate_phone_field(phone: str, default_region: str = "IN") -> List[str]:
    phone = (phone or "").strip()
    issues = []
    if not phone:
        issues.append("Phone number is empty.")
        return issues
    # try using phonenumbers for parsing and validation
    try:
        parsed = phonenumbers.parse(phone, default_region)
        if not phonenumbers.is_possible_number(parsed):
            issues.append("Phone number is not possible/too short.")
        if not phonenumbers.is_valid_number(parsed):
            issues.append("Phone number is not a valid number.")
        # Additional checks: no repeating sequences
        ns = phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)
        if repeated_chars(ns, threshold=5):
            issues.append("Phone number contains long repeated digits (likely fake).")
    except Exception:
        # fallback simple pattern checks
        if not NUMERIC_PATTERN.match(phone):
            issues.append("Phone number format looks invalid.")
    # ensure phone doesn't contain letters
    if re.search(r"[A-Za-z]", phone):
        issues.append("Phone contains alphabetic characters.")
    return list(dict.fromkeys(issues))


def validate_location_field(location: str) -> List[str]:
    location = (location or "").strip()
    issues = []
    if not location:
        issues.append("Location is empty.")
        return issues
    low = location.lower()
    if low in INVALID_LOCATIONS:
        issues.append("Location is generic/placeholder.")
    # too short or single char
    if len(location) < 3:
        issues.append("Location too short or incomplete.")
    if contains_promo_text(location):
        issues.append("Location field contains promotional content.")
    if has_emoji(location):
        issues.append("Location contains emojis.")
    if repeated_chars(location, threshold=5):
        issues.append("Location contains repeated characters.")
    return issues


def check_reused_fields(profile: Dict[str, str]) -> List[str]:
    issues = []
    # check if same string appears in multiple fields (name/email/phone/location)
    fields = {k: (v or "").strip().lower() for k, v in profile.items()}
    for a in fields:
        if not fields[a]:
            continue
        for b in fields:
            if a == b:
                continue
            if fields[a] and fields[a] == fields[b]:
                issues.append(f"Same value used in multiple fields: '{a}' and '{b}'.")
            # mobile/email in other fields
            if a == "phone" and fields[a] and fields[a] in (fields.get("name", ""), fields.get("location", "")):
                issues.append("Phone number found inside another field (possible copy-paste).")
            if a == "email" and fields[a] and fields[a] in (fields.get("name", ""), fields.get("location", "")):
                issues.append("Email appears inside another field (possible copy-paste).")
    return issues


def check_promotional_or_ad(profile: Dict[str, str]) -> List[str]:
    issues = []
    for k, v in profile.items():
        if not v:
            continue
        if contains_promo_text(v):
            issues.append(f"Promotional text detected in '{k}'.")
        # crude detection of URLs in fields where they shouldn't be
        if re.search(r"https?://|www\.", v, re.IGNORECASE):
            issues.append(f"URL detected in '{k}' (likely spam or advertisement).")
    return issues


def check_profanity(profile: Dict[str, str]) -> List[str]:
    issues = []
    for k, v in profile.items():
        if v and contains_profanity(v):
            issues.append(f"Profanity detected in '{k}'.")
    return issues


# --- Main function ---
def validate_profile(profile: Dict[str, Any], default_region: str = "IN") -> Dict[str, Any]:
    """
    profile expects keys: name, email, phone, location, (optional) bio/about
    Returns:
      {
        "Result": "Valid Profile" | "Spam Detected",
        "Reasons": [...],
        "Suggested Correction": { "name": "...", ... }  # if any
      }
    """
    reasons: List[str] = []
    suggested: Dict[str, str] = {}

    name_issues = validate_name(profile.get("name", ""))
    if name_issues:
        reasons += [f"Name: {i}" for i in name_issues]
        # suggest simple correction: strip emojis, digits, many special chars
        clean_name = re.sub(r"[^A-Za-zÀ-ÖØ-öø-ÿ' \-\.]", "", profile.get("name", "") or "").strip()
        if clean_name and clean_name != profile.get("name", ""):
            suggested["name"] = clean_name

    email_issues = validate_email_field(profile.get("email", ""))
    if email_issues:
        reasons += [f"Email: {i}" for i in email_issues]
        # suggest removing trailing spaces/lowercasing
        if profile.get("email"):
            suggested_email = profile.get("email").strip().lower()
            if suggested_email != profile.get("email"):
                suggested["email"] = suggested_email

    phone_issues = validate_phone_field(profile.get("phone", ""), default_region=default_region)
    if phone_issues:
        reasons += [f"Phone: {i}" for i in phone_issues]
        # no auto correction for phone (dangerous)

    location_issues = validate_location_field(profile.get("location", ""))
    if location_issues:
        reasons += [f"Location: {i}" for i in location_issues]
        # try to fix trivial 'my city -> City' style? not auto-correcting here.

    reasons += check_reused_fields(profile)
    reasons += check_promotional_or_ad(profile)
    reasons += check_profanity(profile)
    reasons += ai_detect_fake_profile(profile.get("bio", ""))

    # Deduplicate reasons
    seen = set()
    dedup_reasons = []
    for r in reasons:
        if r not in seen:
            dedup_reasons.append(r)
            seen.add(r)

    result = "Valid Profile" if not dedup_reasons else "Spam Detected"
    return {
        "Result": result,
        "Reasons": dedup_reasons,
        "Suggested Correction": suggested
    }


# --- Example Flask endpoint (simple) ---
def create_flask_app():
    from flask import Flask, request, jsonify
    app = Flask(__name__)

    @app.route("/validate_profile", methods=["POST"])
    def validate_profile_route():
        data = request.json or {}
        # expected keys: name, email, phone, location, bio (optional)
        out = validate_profile(data, default_region=data.get("country_code", "IN"))
        return jsonify(out)

    return app


# --- Quick examples / self-test ---
if __name__ == "__main__":
    examples = [
        {
            "name": "Rohit😊 123",
            "email": "spam@example.com",
            "phone": "9999999999",
            "location": "near bus stand",
            "bio": "Contact me at 9999999999 or visit www.spammylink.com",
        },
        {
            "name": "Asha Sharma",
            "email": "asha.sharma@gmail.com",
            "phone": "+91 98765 43210",
            "location": "Bengaluru, Karnataka, India",
            "bio": "Experienced software engineer.",
        },
        {
            "name": "KingBoss",
            "email": "promo@10minutemail.com",
            "phone": "12345",
            "location": "somewhere",
            "bio": "Buy now! Visit https://buy.example",
        }
    ]
    for i, ex in enumerate(examples, 1):
        print(f"=== Example {i} ===")
        out = validate_profile(ex)
        print(out)
        print()
