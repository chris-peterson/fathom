"""What no message may carry, whatever its format: a value shaped like a secret, or a path under a home directory.

Shared by the message converters (skills/slack/scripts/to-slack.py, skills/email/scripts/to-email.py),
so a chat post and an email refuse the same lines. A path names its user and opens for no reader;
a secret is named by where it is stored, never by its value.
"""
import re

SECRET = re.compile(
    r"\bAKIA[0-9A-Z]{16}\b"
    r"|\bgh[pousr]_[A-Za-z0-9]{36,}"
    r"|\bglpat-[A-Za-z0-9_-]{20,}"
    r"|\bxox[abporse]-[A-Za-z0-9-]{10,}"
    r"|\bsk-[A-Za-z0-9_-]{20,}"
    r"|-----BEGIN [A-Z ]*PRIVATE KEY-----"
)
HOME_PATH = re.compile(r"(?<![\w.~])(?:/Users/|/home/|[A-Za-z]:\\Users\\)[^/\\\s`'\"]+")


def exposure(n, line):
    """Why line n can't go out, one reason per problem; empty when it can."""
    found = []
    if SECRET.search(line):
        found.append(f"line {n}: looks like a secret value (name the secret instead)")
    if HOME_PATH.search(line):
        found.append(f"line {n}: a path under a home directory (link the forge file or drop it)")
    return found
