#!/usr/bin/env bash
# Full-history clones pinned to the published releases in scope/manifest.json, plus shipped first-party code and .NET.
set -euo pipefail; cd "$(dirname "$0")/.."; [ -e src ] || mkdir src; S="$(cd src && pwd -P)"; mkdir -p "$S/_deps" "$S/_tools"; M="$PWD/scope/manifest.json"
get(){ [ -d "$2/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q "https://github.com/$1" "$2"; git -C "$2" rev-parse -q --verify "refs/tags/$3" >/dev/null || git -C "$2" fetch -q --tags origin
  [ "$(git -C "$2" rev-parse HEAD)" = "$(git -C "$2" rev-parse "refs/tags/$3^{commit}")" ] || git -C "$2" checkout -q --detach "refs/tags/$3"; echo "$(basename "$2") $3 $(git -C "$2" rev-parse --short HEAD)"; }
while read -r repo dir tag wdir wtag; do get "$repo" "$S/$dir" "$tag"; if [ "$wdir" != - ] && [ ! -d "$S/$wdir" ]; then git -C "$S/$dir" worktree add -q --detach "$S/$wdir" "$wtag"; fi; done < <(node -p "require('$M').in_scope.map(x=>[x.repo,x.dir,x.tag,x.worktree?.dir||'-',x.worktree?.tag||'-'].join(' ')).join('\n')")
while read -r repo dir tag; do get "$repo" "$S/_deps/$dir" "$tag"; done < <(node -p "require('$M').shipped_dependencies_git.map(x=>[x.repo,x.dir,x.tag].join(' ')).join('\n')")
cd "$S/_deps"
for a in $(node -p "require('$M').shipped_dependencies_maven.join(' ')"); do n=${a%%:*}; v=${a##*:}; [ -d "$n-$v" ] || { curl -sfo "$n.jar" "https://repo1.maven.org/maven2/com/auth0/$n/$v/$n-$v-sources.jar"; mkdir "$n-$v"; unzip -qo "$n.jar" -d "$n-$v"; rm "$n.jar"; }; echo "$n $v"; done
for a in $(node -p "const m=require('$M');[...m.shipped_dependencies_npm,...m.named_in_brief_docs_table_but_not_targets_npm].join(' ')"); do d=$(echo "${a#@}" | tr '/@' '--'); [ -d "$d" ] || { t=$(npm pack --silent "$a"); mkdir "$d"; tar xzf "$t" -C "$d" --strip-components=1; rm "$t"; }; echo "$a"; done
if ! "$S/_tools/dotnet/dotnet" --list-sdks 2>/dev/null | grep -q '^10\.'; then curl -sSLo "$S/_tools/dotnet-install.sh" https://dot.net/v1/dotnet-install.sh; bash "$S/_tools/dotnet-install.sh" --channel 10.0 --install-dir "$S/_tools/dotnet" --no-path >/dev/null; fi; echo "dotnet $("$S/_tools/dotnet/dotnet" --version)"
