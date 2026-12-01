#!/bin/bash
cd -- "$(dirname -- "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

installed_version=$(node --version 2>/dev/null)
if [[ "$installed_version" =~ ^v([0-9]+)\. ]] && (( BASH_REMATCH[1] >= 22 )); then
  exec node src/main.js "$@"
fi

case "$(uname -m)" in
  arm64) runtime_arch=arm64 ;;
  x86_64) runtime_arch=x64 ;;
  *) printf '%s\n' 'Clicker requires an Intel or Apple silicon Mac.' >&2; exit 1 ;;
esac

manifest=platform/node-runtime.txt
IFS= read -r runtime_version < "$manifest" || exit 1
runtime_folder="$HOME/Library/Caches/Clicker/$runtime_version/darwin-$runtime_arch"
runtime_package="node-$runtime_version-darwin-$runtime_arch"
runtime_binary="$runtime_folder/node"

download_node() (
  mkdir -p "$runtime_folder" || exit 1
  work_dir=$(mktemp -d "$runtime_folder/.download.XXXXXX") || exit 1
  trap 'rm -rf -- "$work_dir"' EXIT

  artifact="$runtime_package.tar.gz"
  expected=$(awk -v name="$artifact" '$2 == name { print $1 }' "$manifest")
  if [[ ! "$expected" =~ ^[[:xdigit:]]{64}$ ]]; then
    printf '%s\n' 'Clicker is missing the Node.js checksum for this Mac.' >&2
    exit 1
  fi

  printf '%s\n' 'Downloading Node.js for Clicker. This only happens on first launch.'
  curl --fail --location --retry 2 --connect-timeout 15 --max-time 180 \
    --output "$work_dir/$artifact" "https://nodejs.org/dist/$runtime_version/$artifact" || exit 1
  printf '%s  %s\n' "$expected" "$work_dir/$artifact" | shasum -a 256 -c >/dev/null || {
    printf '%s\n' 'The Node.js checksum did not match. Download stopped.' >&2
    exit 1
  }

  tar -xOf "$work_dir/$artifact" "$runtime_package/bin/node" > "$work_dir/node" &&
    chmod 700 "$work_dir/node" && mv -f -- "$work_dir/node" "$runtime_binary"
)

if [[ ! -x "$runtime_binary" ]] && ! download_node; then
  printf '%s\n' 'Clicker could not set up Node.js. Check your internet connection and try again.' >&2
  exit 1
fi

exec "$runtime_binary" src/main.js "$@"
