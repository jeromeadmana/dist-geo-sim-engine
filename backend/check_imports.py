"""Quick import check — run before Daphne to surface any missing packages."""
import sys

checks = [
    ("django", "django"),
    ("rest_framework", "djangorestframework"),
    ("channels", "channels"),
    ("channels_redis", "channels-redis"),
    ("daphne", "daphne"),
    ("celery", "celery"),
    ("redis", "redis"),
    ("numpy", "numpy"),
    ("scipy", "scipy"),
    ("scipy.linalg", "scipy"),
    ("scipy.sparse", "scipy"),
    ("dj_database_url", "dj-database-url"),
    ("psycopg2", "psycopg2-binary"),
]

ok = True
for module, package in checks:
    try:
        __import__(module)
        print(f"  OK  {module}")
    except ImportError as e:
        print(f"  FAIL  {module} (pip install {package}) — {e}")
        ok = False

if not ok:
    print("\nSome imports failed! Backend will not start.")
    sys.exit(1)

print("\nAll imports OK.")
