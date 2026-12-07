// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// 	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const testFiles = ["**/*.test.ts", "test.ts"];
// the ts directory contents are included in the test.ts file
const nonTestFiles = [
  "midnight-example-applications",
  "node_modules",
  "test-contracts",
  "ts/**/!(*.test).ts",
];

// The helpers and tests here import the ledger 9 packages by name.  A run for ledger 10
// points those names at the ledger 10 packages, here and in its tsconfig, so the same
// helpers and tests serve both.
const ledger10 = process.env.COMPACT_TARGET === 'ledger-10';

export default defineConfig({
  resolve: {
    alias: {
      // One zkir-v4 for test-center and compact-runtime-v2 alike, so
      // stub-inner-proof-check.ts mocks the copy compact-runtime-v2 uses too.
      '@midnightntwrk/zkir-v4': fileURLToPath(
        new URL('./node_modules/@midnightntwrk/zkir-v4/midnight_zkir_wasm_fs.js', import.meta.url),
      ),
      ...(ledger10
        ? {
            '@midnightntwrk/compact-runtime-v1': '@midnightntwrk/compact-runtime-v2',
            '@midnightntwrk/onchain-runtime-v4': '@midnightntwrk/onchain-runtime-v5',
          }
        : {}),
    },
  },
  test: {
    setupFiles: ['./stub-inner-proof-check.ts'],
    // Load compact-runtime-v2 through Vite, so its import of zkir-v4 is aliased and mocked.
    server: { deps: { inline: ['@midnightntwrk/compact-runtime-v2'] } },
    include: testFiles,
    exclude: nonTestFiles,
    typecheck: {
      enabled: true,
      tsconfig: ledger10 ? 'tsconfig.test.ledger-10.json' : 'tsconfig.test.json',
      include: testFiles,
      exclude: nonTestFiles
    },
    testTimeout: 180_000,
    hookTimeout: 20_000
  },
})
