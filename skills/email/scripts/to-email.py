#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["markdown>=3.5"]
# ///
"""Convert a markdown draft to an email body, show it with its subject, and copy the body to the clipboard.

Usage: to-email.py --subject "<subject>" [--style rich|plain] [--no-copy] < draft.md
       fathom message <view.html> --record <dir> | to-email.py --subject "$(fathom message <view.html> --record <dir> --subject)"

The draft is what the session said, or a checked view that `fathom message`
turned into Markdown: one converter for both, so an email is held to the same
rules whichever it came from.

--style rich (the default) copies the body as rich text a mail client renders:
headings, bold, lists, and links survive the paste. --style plain copies plain
text, with each link written out after its text, for a client or a list that
strips formatting.

Refuses, anywhere in the subject or the draft, a value shaped like a secret or a
path under a home directory, the same lines a chat post refuses.

Copies with pbcopy (rich text through textutil, so macOS only); --no-copy only
prints, for a session whose clipboard isn't the user's (a remote host).

Exit codes:
  0  converted and copied; stdout is the subject and the body
  1  pbcopy or textutil missing or failed
  2  stderr names each line to rewrite; nothing was copied
"""
import argparse
import html
import re
import shutil
import subprocess
import sys
from pathlib import Path

import markdown

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "scripts"))
from exposure import exposure  # noqa: E402

FENCE = re.compile(r"^(```|~~~)")
STYLE = ("font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.5;")


def rich(text):
    body = markdown.markdown(text, extensions=["fenced_code", "sane_lists"])
    return f'<!doctype html><html><head><meta charset="utf-8"></head><body style="{STYLE}">{body}</body></html>'


def plain(text):
    """Markdown read as a person would type it in a plain-text email: no markers, every link spelled out."""
    out, fence = [], False
    for line in text.splitlines():
        if FENCE.match(line):
            fence = not fence
            continue
        if fence:
            out.append("    " + line)
            continue
        line = re.sub(r"^#{1,6}\s+(.*?)\s*#*\s*$", lambda m: m.group(1).upper(), line)
        line = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r"\1 (\2)", line)
        line = re.sub(r"(\*\*|__)(?=\S)(.+?)(?<=\S)\1", r"\2", line)
        line = re.sub(r"(?<![\w*])[*_](?=\S)([^*_\n]+?)(?<=\S)[*_](?![\w*])", r"\1", line)
        line = re.sub(r"`([^`\n]+)`", r"\1", line)
        line = re.sub(r"^(\s*)[*+]\s+", r"\1- ", line)
        out.append(line)
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip() + "\n"


def copy(body, style):
    if not shutil.which("pbcopy"):
        sys.exit("pbcopy not found; rerun with --no-copy")
    if style == "plain":
        subprocess.run(["pbcopy"], input=body.encode(), check=True)
        return
    if not shutil.which("textutil"):
        sys.exit("textutil not found (rich text needs macOS); rerun with --style plain or --no-copy")
    rtf = subprocess.run(["textutil", "-stdin", "-format", "html", "-convert", "rtf", "-stdout"],
                         input=body.encode(), capture_output=True, check=True).stdout
    subprocess.run(["pbcopy"], input=rtf, check=True)  # pbcopy keeps input that opens with an RTF header as rich text


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--subject", required=True, help="the subject line: the message's bottom line")
    p.add_argument("--style", choices=("rich", "plain"), default="rich")
    p.add_argument("--no-copy", action="store_true", help="print only")
    args = p.parse_args()
    draft = sys.stdin.read()
    problems = [f"subject: {why.split(': ', 1)[1]}" for why in exposure(0, args.subject)]
    for n, line in enumerate(draft.splitlines(), 1):
        problems += exposure(n, line)
    if problems:
        print("\n".join(problems), file=sys.stderr)
        sys.exit(2)
    subject = " ".join(args.subject.split())
    text = plain(draft)
    if not args.no_copy:
        copy(rich(draft) if args.style == "rich" else text, args.style)
    sys.stdout.write(f"Subject: {subject}\n\n{text}")


if __name__ == "__main__":
    main()
