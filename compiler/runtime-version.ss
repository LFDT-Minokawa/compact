;;; This file is part of Compact.
;;; Copyright (C) 2025 Midnight Foundation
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

(library (runtime-version)
  (export runtime-v1-version-string runtime-v2-version-string)
  (import (chezscheme))

  ;; (package-version fn) is the version in the package.json file fn, read when this
  ;; library is compiled.
  (define-syntax package-version
    (lambda (x)
      (syntax-case x ()
        [(_ fn)
         (string? (datum fn))
         (begin
           (#%$require-include (datum fn))
           ((include "runtime/compact-runtime-v1/extract-version.ss") (datum fn)))])))

  (define runtime-v1-version-string (package-version "runtime/compact-runtime-v1/package.json"))
  (define runtime-v2-version-string (package-version "runtime/compact-runtime-v2/package.json"))
)
