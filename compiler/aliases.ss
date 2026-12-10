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

;;; The old names of standard-library circuits, types and struct fields and of ledger
;;; operations, which fixup-compact renames and the compiler reports.  A name one ledger
;;; lacks cannot be the new name of an alias there, so each ledger has its own tables.

(library (aliases)
  (export stdlib-circuit-aliases stdlib-type-aliases stdlib-struct-field-aliases ledger-op-aliases)
  (import (chezscheme)
          (target)
          (prefix (ledger-9 standard-library-aliases) ledger-9:)
          (prefix (ledger-10 standard-library-aliases) ledger-10:))

  (define (stdlib-circuit-aliases)
    (target-case
      [ledger-9 ledger-9:stdlib-circuit-aliases]
      [ledger-10 ledger-10:stdlib-circuit-aliases]))

  (define (stdlib-type-aliases)
    (target-case
      [ledger-9 ledger-9:stdlib-type-aliases]
      [ledger-10 ledger-10:stdlib-type-aliases]))

  (define (stdlib-struct-field-aliases)
    (target-case
      [ledger-9 ledger-9:stdlib-struct-field-aliases]
      [ledger-10 ledger-10:stdlib-struct-field-aliases]))

  (define (ledger-op-aliases)
    (target-case
      [ledger-9 ledger-9:ledger-op-aliases]
      [ledger-10 ledger-10:ledger-op-aliases]))
)
