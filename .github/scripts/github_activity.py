"""Writes the last year of GitHub contributions to a small JSON file that the home page draws.

The query runs through the GitHub CLI, which reads its token from GH_TOKEN, so no credential
passes through this script.
"""
import datetime
import json
import os
import pathlib
import subprocess
import sys

QUERY = """
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}
"""


def main():
    login = os.environ.get("GH_LOGIN") or "aansensei"
    reply = subprocess.run(
        ["gh", "api", "graphql", "-f", f"query={QUERY}", "-f", f"login={login}"],
        capture_output=True, text=True, check=True,
    ).stdout
    calendar = json.loads(reply)["data"]["user"]["contributionsCollection"]["contributionCalendar"]
    days = [day for week in calendar["weeks"] for day in week["contributionDays"]]
    counts = [day["contributionCount"] for day in days]
    if not any(counts):
        sys.exit("GitHub returned no contributions, keeping the previous data")

    data = {
        "updated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d"),
        "start": days[0]["date"],
        "counts": counts,
    }
    target = pathlib.Path(sys.argv[1])
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print(f"{len(days)} days, {sum(counts)} contributions")


if __name__ == "__main__":
    main()
