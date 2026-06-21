"""Test environment setup.

Runs before test modules are imported, so settings (read at import time) pick up
these values. A dummy Clerk issuer lets the auth gate reach real JWT validation
(malformed tokens fail at header parsing — no network call) instead of erroring
out on missing configuration.
"""

import os

os.environ.setdefault("CLERK_JWT_ISSUER", "https://example.clerk.accounts.dev")
os.environ.setdefault("ENVIRONMENT", "test")
