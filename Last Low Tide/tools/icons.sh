#!/usr/bin/env bash
# Collects the icons the game uses (libs/icons) into src/icon-data.js. Run it after using a new one, then build.
cd "$(dirname "$0")/../.." && G="Last Low Tide" && NAMES=$( (grep -ohE "\bi(con)?: '[a-z0-9-]+'" "$G/src/items.js" "$G/src/sites.js" | sed -E "s/.*'(.*)'/\1/"; sed -n '/^const NAMES/p' "$G/src/items.js" | grep -oE "', '[a-z0-9-]+'\]" | sed -E "s/', '(.*)'\]/\1/"; grep -ohE "\bic\('[a-z0-9-]+'" "$G"/src/*.js | sed -E "s/ic\('(.*)'/\1/"; sed -nE "s/.*\/\/ icons: (.*)/\1/p" "$G"/src/*.js | tr ' ' '\n') | sort -u | tr '\n' ' ')
node libs/icons/pick.mjs --out "$G/src/icon-data.js" --scan "$G/src" $NAMES
