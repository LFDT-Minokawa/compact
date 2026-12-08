;;; This file is part of Compact.
;;; Copyright (C) 2026 Minokawa project contributors
;;; SPDX-License-Identifier: Apache-2.0
;;; Licensed under the Apache License, Version 2.0 (the "License");
;;; you may not use this file except in compliance with the License.
;;; You may obtain a copy of the License at
;;;
;;; 	http://www.apache.org/licenses/LICENSE-2.0
;;;
;;; Unless required by applicable law or agreed to in writing, software
;;; distributed under the License is distributed on an "AS IS" BASIS,
;;; WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
;;; See the License for the specific language governing permissions and
;;; limitations under the License.

#!chezscheme

;;; A target is what generated code is compiled for: a Compact runtime package, the
;;; on-chain runtime that package is built on, and a ZKIR version.  Each supported ledger
;;; has one target.  Ledger 9's is the default, and --feature-ledger-10 selects ledger 10's.
;;; A pass whose output depends on the ledger reads the fields of (current-target), so
;;; what differs between ledgers is listed here and not spread over tests of the flag.
;;; The standard library, the ledger ADTs, the natives and the old-name aliases differ by
;;; more than a field, so each ledger has its own files in compiler/<target name>/ and
;;; target-case chooses between what they define.

(library (target)
  (export current-target target-case
          target-name
          target-runtime-package target-runtime-version
          target-onchain-runtime-version
          target-zkir-version target-zkir-ir-major target-zkir-ir-minor
          target-zkir-binary
          target-ledger-version)
  (import (chezscheme)
          (config-params)
          (ledger-version)
          (runtime-version))

  (define-record-type target
    (nongenerative)
    (fields
      name                     ; "ledger-9" or "ledger-10"
      runtime-package          ; the npm package generated code imports
      runtime-version          ; the version of that package generated code requires
      onchain-runtime-version  ; major.minor of the on-chain runtime that package is built on
      zkir-version             ; major.minor of the zkir release that generates the keys
      zkir-ir-major            ; the version written into each .zkir file,
      zkir-ir-minor            ;   which need not be the zkir release's
      zkir-binary              ; the key-generation program, found on PATH
      ledger-version))         ; the tag flake.nix pins for that zkir, printed by --ledger-version

  (define (zkir-tag key)
    (cdr (assert (assoc key ledger-version-strings))))

  ;; flake.nix may pin an input to a commit or a branch, which names no version, so the
  ;; on-chain runtime and zkir versions are stated here and not read from the pins.
  ;; Change them when a pin moves to another major.minor.
  (define ledger-9-target
    (make-target "ledger-9"
      "@midnightntwrk/compact-runtime/ledger-9" runtime-v1-version-string
      "4.0"
      "3.2" 3 1
      "zkir-v3"
      (zkir-tag "zkir-v3")))

  (define ledger-10-target
    (make-target "ledger-10"
      "@midnightntwrk/compact-runtime/ledger-10" runtime-v2-version-string
      "5.0"
      "4.0" 4 0
      "zkir-v4"
      (zkir-tag "zkir-v4")))

  (define (current-target)
    (if (feature-ledger-10) ledger-10-target ledger-9-target))

  ;; (target-case [ledger-9 e ...] [ledger-10 e ...]) evaluates the clause for the current
  ;; target.  A clause is required for each target, so adding a target is a syntax error
  ;; wherever its clause is missing.
  (define-syntax target-case
    (lambda (x)
      (syntax-case x ()
        [(_ [ledger-9 e9 e9* ...] [ledger-10 e10 e10* ...])
         (and (eq? (datum ledger-9) 'ledger-9) (eq? (datum ledger-10) 'ledger-10))
         #'(if (eq? (current-target) ledger-10-target)
               (let () e10 e10* ...)
               (let () e9 e9* ...))])))
)
