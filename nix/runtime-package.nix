# This file is part of Compact.
# Copyright (C) 2026 Midnight Foundation
# SPDX-License-Identifier: Apache-2.0
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#  	http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

{ pkgs, runtime-v1, runtime-v2 }:
pkgs.runCommand "compact-runtime" { nativeBuildInputs = [ pkgs.jq ]; } ''
  ledger9=${runtime-v1.forPublish}/lib/node_modules/@midnightntwrk/compact-runtime-v1
  ledger10=${runtime-v2.forPublish}/lib/node_modules/@midnightntwrk/compact-runtime-v2
  dest="$out/lib/node_modules/@midnightntwrk/compact-runtime"
  mkdir -p "$dest/dist/ledger-10"
  cp -r "$ledger9/dist/." "$dest/dist/"
  cp -r "$ledger10/dist/." "$dest/dist/ledger-10/"
  cp ${../LICENSE} "$dest/LICENSE"

  jq -se '
    .[0] as $a | .[1] as $b |
    if $a.version != $b.version then error("runtime versions must match")
    elif any($a.dependencies | to_entries[];
             . as $dep | $b.dependencies[$dep.key] |
             . != null and . != $dep.value) then error("incompatible runtime dependencies")
    else $a | {name: "@midnightntwrk/compact-runtime", version, description, type,
      main, types, files, author, license, repository,
      dependencies: (.dependencies + $b.dependencies),
      exports: (.exports + {
        "./ledger-9": .exports["."],
        "./ledger-10": {types: "./dist/ledger-10/index.d.ts", default: "./dist/ledger-10/index.js"}
      })}
    end
  ' "$ledger9/package.json" "$ledger10/package.json" > "$dest/package.json"

  # Linked Nix consumers resolve dependencies next to the package. npm installs
  # these from the manifest when the package directory is packed separately.
  for modules in ${runtime-v1.node-modules}/node_modules ${runtime-v2.node-modules}/node_modules; do
    for dep in $(jq -r '.dependencies | keys[]' "$dest/package.json"); do
      link="$out/lib/node_modules/$dep"
      if [ -e "$modules/$dep" ] && [ ! -e "$link" ]; then
        mkdir -p "$(dirname "$link")"
        ln -s "$modules/$dep" "$link"
      fi
    done
  done
''
