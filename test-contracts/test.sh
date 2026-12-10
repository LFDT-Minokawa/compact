#!/usr/bin/env bash
# This file is part of Compact.
# Copyright (C) 2025 Midnight Foundation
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

set -euo pipefail

# With CDPATH set, cd can print the directory it changes to, which would corrupt the paths
# captured below, and can pick a directory other than the one named.
unset CDPATH

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# A caller may choose the runtimes to link by setting COMPACT_RUNTIME_PKG (runtime v1) or
# COMPACT_RUNTIME_V2_PKG (runtime v2). The .#test-contracts shell sets both to its Nix-built
# runtimes, which would replace the caller's values, so they cross nix develop under other names.
# They are made absolute here, while relative paths still mean what the caller meant.
resolve_override() {
  if [ -z "$2" ]; then
    return 0
  fi
  if [ ! -d "$2" ]; then
    echo "test.sh: $1=$2 is not a directory" >&2
    exit 1
  fi
  (cd "$2" && pwd)
}
COMPACT_TEST_RUNTIME_V1_OVERRIDE="$(resolve_override COMPACT_RUNTIME_PKG "${COMPACT_RUNTIME_PKG:-}")"
COMPACT_TEST_RUNTIME_V2_OVERRIDE="$(resolve_override COMPACT_RUNTIME_V2_PKG "${COMPACT_RUNTIME_V2_PKG:-}")"
export COMPACT_TEST_RUNTIME_V1_OVERRIDE COMPACT_TEST_RUNTIME_V2_OVERRIDE

cd "$repo_root"

nix develop --no-warn-dirty .#test-contracts --command bash -c '
  set -euo pipefail
  cd test-contracts
  # The runtime the caller chose, otherwise the Nix-built runtime of the shell.
  ln -sfn "${COMPACT_TEST_RUNTIME_V1_OVERRIDE:-$COMPACT_RUNTIME_PKG}" .compact-runtime
  # The ledger 10 runtime, for fixtures compiled with --feature-ledger-10.
  ln -sfn "${COMPACT_TEST_RUNTIME_V2_OVERRIDE:-$COMPACT_RUNTIME_V2_PKG}" .compact-runtime-v2
  echo "test.sh: runtime v1: $(readlink .compact-runtime)"
  echo "test.sh: runtime v2: $(readlink .compact-runtime-v2)"
  # The fixtures typecheck their generated contracts against these runtimes, so they have to be
  # built: there is no local stub standing in for their declarations. The Nix packages always
  # are; a working tree at ../runtime/compact-runtime-v1 or ../runtime/compact-runtime-v2 may
  # not be.
  # require_built <link> <runtime directory under ../runtime>
  require_built() {
    if [ ! -f "$1/dist/index.d.ts" ]; then
      echo "test.sh: $(readlink "$1") has no dist/index.d.ts, so the generated" >&2
      echo "         contracts cannot be typechecked against the runtime they were compiled for." >&2
      echo "         Build it: nix develop .#runtime --command bash -c \"cd runtime/$2 && npm run build\"" >&2
      exit 1
    fi
  }
  require_built .compact-runtime compact-runtime-v1
  require_built .compact-runtime-v2 compact-runtime-v2
  export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  corepack yarn install --immutable
  COMPACT_BINARY=compactc corepack yarn lint
  COMPACT_BINARY=compactc corepack yarn test "$@"
' bash "$@"
