#!/usr/bin/env python3
"""
Pushes local commits/files to GitHub using the GitHub Git Database REST API via gh CLI.
"""
import json
import os
import pathlib
import subprocess
import sys

OWNER = "wongsathornjames-Hub"
REPO = "wealth-say-website"
BRANCH = "main"

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent

def gh_api(endpoint: str, method: str = "GET", payload: dict = None) -> dict:
    cmd = ["gh", "api", "-X", method, endpoint]
    if payload is not None:
        cmd.extend(["--input", "-"])
        input_data = json.dumps(payload).encode("utf-8")
    else:
        input_data = None

    p = subprocess.run(cmd, input=input_data, capture_output=True, check=True)
    return json.loads(p.stdout.decode("utf-8"))

def main():
    # 1. Get current commit on main
    print(f"Fetching current ref for {BRANCH}...")
    ref_data = gh_api(f"repos/{OWNER}/{REPO}/git/ref/heads/{BRANCH}")
    current_commit_sha = ref_data["object"]["sha"]
    print(f"Current commit SHA: {current_commit_sha}")

    # 2. Get tree of current commit
    commit_data = gh_api(f"repos/{OWNER}/{REPO}/git/commits/{current_commit_sha}")
    base_tree_sha = commit_data["tree"]["sha"]
    print(f"Base tree SHA: {base_tree_sha}")

    # 3. Create blobs for modified/new files
    files_to_push = [
        "assets/data/live-a1.json",
        "assets/data/live-market.json",
        "scripts/update_a1_newsroom.py",
        "scripts/push_via_gh_api.py"
    ]
    tree_items = []
    for rel_path in files_to_push:
        full_path = ROOT_DIR / rel_path
        content = full_path.read_text(encoding="utf-8")
        blob_resp = gh_api(f"repos/{OWNER}/{REPO}/git/blobs", method="POST", payload={
            "content": content,
            "encoding": "utf-8"
        })
        blob_sha = blob_resp["sha"]
        print(f"Created blob for {rel_path} -> {blob_sha}")
        tree_items.append({
            "path": rel_path,
            "mode": "100644",
            "type": "blob",
            "sha": blob_sha
        })

    # 4. Create new tree
    print("Creating new tree...")
    tree_resp = gh_api(f"repos/{OWNER}/{REPO}/git/trees", method="POST", payload={
        "base_tree": base_tree_sha,
        "tree": tree_items
    })
    new_tree_sha = tree_resp["sha"]
    print(f"New tree SHA: {new_tree_sha}")

    # 5. Create new commit
    commit_msg = "feat(a1): update A1 Newsroom round 20:00, Global-6 quotes & daily quiz for 2 Jan 2027"
    print("Creating new commit...")
    author = {
        "name": "wongsathornjames-Hub",
        "email": "wongsathornjames@gmail.com"
    }
    commit_resp = gh_api(f"repos/{OWNER}/{REPO}/git/commits", method="POST", payload={
        "message": commit_msg,
        "tree": new_tree_sha,
        "parents": [current_commit_sha],
        "author": author,
        "committer": author
    })
    new_commit_sha = commit_resp["sha"]
    print(f"New commit created -> {new_commit_sha}")

    # 6. Update reference
    print(f"Updating refs/heads/{BRANCH} to {new_commit_sha}...")
    update_ref_resp = gh_api(f"repos/{OWNER}/{REPO}/git/refs/heads/{BRANCH}", method="PATCH", payload={
        "sha": new_commit_sha,
        "force": False
    })
    print("Successfully pushed commit to GitHub via GitHub API!")
    print(f"Commit URL: {commit_resp.get('html_url', f'https://github.com/{OWNER}/{REPO}/commit/{new_commit_sha}')}")

    # 7. Sync local repo
    subprocess.run(["git", "fetch", "origin", BRANCH], cwd=ROOT_DIR, check=True)
    subprocess.run(["git", "reset", "--hard", f"origin/{BRANCH}"], cwd=ROOT_DIR, check=True)
    print("Local git repository reset to origin/main successfully.")

if __name__ == "__main__":
    main()
