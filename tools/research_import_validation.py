"""Reject malformed incoming research before publication; preserve originals separately."""
import datetime as dt
import json
import pathlib
from urllib.parse import urlsplit

def valid(record, today=None):
    today = today or dt.date.today()
    try:
        u = urlsplit(record["source"])
        return (u.scheme == "https" and bool(u.hostname) and "." in u.hostname
                and not u.username and not u.password
                and isinstance(record["value"], str) and bool(record["value"].strip())
                and dt.date.fromisoformat(record["date"]) <= today)
    except (KeyError, TypeError, ValueError, AttributeError):
        return False

def partition(accounts, today=None):
    import copy
    clean = copy.deepcopy(accounts)
    rejected = []
    for cid, account in clean.items():
        for field, record in list(account["fields"].items()):
            if not valid(record, today):
                rejected.append(dict(cid=cid, field=field, record=record))
                del account["fields"][field]
    return clean, rejected

def main():
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("file", type=pathlib.Path)
    args = p.parse_args()
    _, rejected = partition(json.loads(args.file.read_text())["accounts"])
    for item in rejected:
        print(item["cid"], item["field"], "invalid evidence")
    if rejected:
        raise SystemExit(1)
    print("PASS all active research evidence structurally eligible")
if __name__ == "__main__":
    main()
