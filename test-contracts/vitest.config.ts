// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//  	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// How many tests Vitest runs at once.
const maxConcurrency = 5;

export default defineConfig({
    resolve: {
        alias: {
            '@test/compact-test': fileURLToPath(
                new URL('./compact-test.ts', import.meta.url),
            ),
            '@test/contract': fileURLToPath(
                new URL('./support/contract.ts', import.meta.url),
            ),
            '@test/crypto': fileURLToPath(
                new URL('./support/crypto/index.ts', import.meta.url),
            ),
            '@test/inner-proofs': fileURLToPath(
                new URL('./support/inner-proofs/index.ts', import.meta.url),
            ),
            '@test/serialization': fileURLToPath(
                new URL('./support/serialization/index.ts', import.meta.url),
            ),
            '@test/zkir': fileURLToPath(
                new URL('./support/zkir.ts', import.meta.url),
            ),
        },
    },
    test: {
        include: ['compact-test-orchestrator.test.ts'],
        exclude: [
            '**/.build/**',
            '**/.compact-test-build/**',
            'node_modules/**',
        ],
        environment: 'node',
        reporters: ['./compact-test-fixture-reporter.ts'],
        maxConcurrency,
        // The orchestrator uses this to size slow fixture timeouts.
        provide: { maxConcurrency },
        testTimeout: 300_000,
    },
});

declare module 'vitest' {
    export interface ProvidedContext {
        maxConcurrency: number;
    }
}
