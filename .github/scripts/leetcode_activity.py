"""Writes the solved counts of one public LeetCode profile to a small JSON file that the home page draws.

The profile query is public, so no credential is involved. The username comes from LEETCODE_USERNAME.
"""
import datetime
import json
import os
import pathlib
import sys
import urllib.request

QUERY = """
query($username: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $username) {
    username
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
}
"""
LEVELS = ("Easy", "Medium", "Hard")


def main():
    username = os.environ["LEETCODE_USERNAME"].strip()
    request = urllib.request.Request(
        "https://leetcode.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"username": username}}).encode(),
        headers={"Content-Type": "application/json", "Referer": "https://leetcode.com", "User-Agent": "profile-stats/1.0"},
    )
    with urllib.request.urlopen(request, timeout=30) as reply:
        data = json.load(reply)["data"]

    user = data.get("matchedUser")
    if not user:
        sys.exit("LeetCode has no profile with that username, keeping the previous data")
    done = {row["difficulty"]: row["count"] for row in user["submitStatsGlobal"]["acSubmissionNum"]}
    total = {row["difficulty"]: row["count"] for row in data["allQuestionsCount"]}

    result = {
        "updated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d"),
        "username": user["username"],
        "solved": {level.lower(): [done[level], total[level]] for level in LEVELS},
    }
    target = pathlib.Path(sys.argv[1])
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(", ".join(f"{level} {done[level]}/{total[level]}" for level in LEVELS))


if __name__ == "__main__":
    main()
