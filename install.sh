#!/usr/bin/env bash
# pshot installer: clone (or update) pshot, install its toolchain, link the `pshot` command,
# and install the Claude Code skill. Safe to re-run; it updates in place.
#
# Install (asks what you want: photos, video, or both):
#   curl -fsSL https://pshot.dev/install | bash
# Or choose up front (no prompt; for agents and scripts):
#   curl -fsSL https://pshot.dev/install | bash -s -- --photos   # product shots only
#   curl -fsSL https://pshot.dev/install | bash -s -- --video    # product videos only (Remotion)
#   curl -fsSL https://pshot.dev/install | bash -s -- --all      # both (the default)
# Or straight from GitHub:
#   curl -fsSL https://raw.githubusercontent.com/brijr/pshot/main/install.sh | bash
# Or via your gh login:
#   gh api repos/brijr/pshot/contents/install.sh -H "Accept: application/vnd.github.raw" | bash
#
# Options (env vars):
#   PSHOT_INSTALL=photos|video|all   same as the flags above
#   PSHOT_DIR=~/Projects/pshot   where to install
#   PSHOT_SKIP_BEZELS=1          skip downloading Apple's device bezels (CSS frames are used instead)
#   PSHOT_SKIP_LINK=1            don't link the global `pshot` command or the skill
set -euo pipefail

REPO="brijr/pshot"
DIR="${PSHOT_DIR:-$HOME/Projects/pshot}"

say() { printf '\033[1m▸ %s\033[0m\n' "$*"; }
warn() { printf '\033[33m! %s\033[0m\n' "$*"; }
die() { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# What to install: --photos / --video / --all, PSHOT_INSTALL, or ask (both if there's no terminal to ask on).
PARTS="${PSHOT_INSTALL:-}"
for arg in "$@"; do
  case "$arg" in
    --photos) PARTS=photos ;;
    --video) PARTS=video ;;
    --all|--both) PARTS=all ;;
    *) die "Unknown option: $arg (use --photos, --video, or --all)" ;;
  esac
done
if [ -z "$PARTS" ] && [ -r /dev/tty ] && [ -t 1 ]; then
  printf '\n\033[1mWhat do you want to install?\033[0m\n'
  printf '  1) Photos and video (default)\n'
  printf '  2) Photos: product shots of sites, Figma, Mac and iOS apps\n'
  printf '  3) Video: product videos (Remotion: cursor, camera, beat-synced loops)\n'
  printf 'Choose [1]: '
  read -r choice < /dev/tty || choice=""
  case "$choice" in 2) PARTS=photos ;; 3) PARTS=video ;; *) PARTS=all ;; esac
fi
PARTS="${PARTS:-all}"
case "$PARTS" in photos|video|all) ;; *) die "PSHOT_INSTALL must be photos, video, or all" ;; esac

[ "$(uname -s)" = "Darwin" ] || warn "pshot is built for macOS; web capture works elsewhere, but Mac/iOS capture won't."
command -v git >/dev/null || die "git is required (xcode-select --install)"

# Bun
if ! command -v bun >/dev/null; then
  say "Installing Bun"
  curl -fsSL https://bun.sh/install | bash
  export BUN_INSTALL="$HOME/.bun"
  export PATH="$BUN_INSTALL/bin:$PATH"
fi

# ffmpeg (motion videos)
if ! command -v ffmpeg >/dev/null; then
  if command -v brew >/dev/null; then
    say "Installing ffmpeg"
    brew install ffmpeg
  else
    warn "ffmpeg not found (needed for videos): install it, e.g. brew install ffmpeg"
  fi
fi

# Clone or update
if [ -d "$DIR/.git" ]; then
  say "Updating $DIR"
  git -C "$DIR" pull --ff-only || die "Could not fast-forward $DIR (local changes?). Commit/stash them, or move custom videos into your own project with \`pshot video init\`."
else
  say "Cloning $REPO into $DIR"
  mkdir -p "$(dirname "$DIR")"
  if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
    gh repo clone "$REPO" "$DIR"
  else
    git clone "https://github.com/$REPO.git" "$DIR"
  fi
fi
cd "$DIR"

say "Installing dependencies"
bun install --frozen-lockfile 2>/dev/null || bun install

# Photos: Playwright's Chromium + Apple bezels. Video: the Remotion packages (their own package in
# remotion/, so a photos-only install skips ~250 MB) + Remotion's headless Chrome.
say "Setting up $PARTS"
bun src/cli.ts setup "$PARTS"

if [ -z "${PSHOT_SKIP_LINK:-}" ]; then
  say "Linking the pshot command"
  chmod +x src/cli.ts
  bun link >/dev/null

  say "Installing the agent skill (Claude Code, ~/.agents, Codex)"
  mkdir -p "$HOME/.claude/skills" "$HOME/.agents/skills"
  ln -sfn "$DIR/skills/pshot" "$HOME/.claude/skills/pshot"
  ln -sfn "$DIR/skills/pshot" "$HOME/.agents/skills/pshot"
  if [ -d "$HOME/.codex" ]; then
    mkdir -p "$HOME/.codex/skills"
    ln -sfn "$DIR/skills/pshot" "$HOME/.codex/skills/pshot"
  fi
fi

[ -f .env ] || cp .env.example .env

echo
say "pshot ($PARTS) is installed in $DIR"
if command -v pshot >/dev/null; then
  echo "  pshot --help          see commands"
else
  echo "  Add ~/.bun/bin to your PATH, then: pshot --help"
fi
if [ "$PARTS" != video ]; then
  echo "  pshot init <url>      start a recipe in any project"
  echo "  Optional: add FIGMA_TOKEN to $DIR/.env for Figma exports."
  echo "  Mac app capture needs Screen Recording for your terminal (System Settings → Privacy & Security)."
fi
if [ "$PARTS" != photos ]; then
  echo "  pshot video --list    product video compositions (docs/video.md)"
fi
if [ "$PARTS" = photos ]; then echo "  Add video later:      pshot setup video"; fi
if [ "$PARTS" = video ]; then echo "  Add photos later:     pshot setup photos"; fi
echo "  pshot doctor          check what's installed and how to fix anything missing"
