#! /usr/bin/env -S scheme --compile-imported-libraries --program
#!chezscheme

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

(import (except (chezscheme) errorf)
        (config-params)
        (utils)
        (fixup)
        (command-line-parsing)
        (program-common))

(define (print-help)
  (print-usage #f)
  (fprintf (current-output-port) "
This program processes the Compact source program in the file specified by
<source-pathname>, attempts to update it to account for recent changes in the
Compact language, formats it, and writes the updated and reformatted program to
<target-pathname>, if specified, otherwise to standard output.  <target-pathname>
may be the same as <source-pathname>, in which case the source program is replaced
with the reformatted equivalent.  (Though we recommend that you direct the output
to a different file and compare it with the original, to verify that the changes
make sense.)

The following flags, if present, affect the tool's behavior as follows:
  --help prints help text and exits.

  --version prints the compiler version and exits.  Builds that recorded a
    commit follow the version with that commit and its date in parentheses.

  --language-version prints the language version and exits.

  --feature-ledger-10 causes the tool to treat the program as one written for
    ledger 10, overriding the default (ledger 9): it uses ledger 10's standard
    library, ledger operations and table of renamed identifiers.

  --vscode causes error messages to be printed on a single line so they are
    rendered properly within the VS Code extension for Compact.

  --update-Uint-ranges adjusts the end point of each Uint whose size is given by
    a range with a constant end point and issues a warning for each Uint whose
    size is given by a range when the end point is a generic-variable reference.

  --compact-path <search list> sets the compact path, overriding the default
    value, which is the value of the environment variable COMPACT_PATH, if
    it is set, and empty otherwise.  <search list> should be a colon-separated
    (semicolon-separated under Windows) sequence of directory pathnames.
    The compact path controls where the compiler looks for include and external
    module files with non-absolute pathnames.  It always looks first relative
    to the directory of the including or importing file, then in each directory
    in the compact path from left to right.

  --trace-search causes the compiler to print a sequence of messages saying
    where it is looking for each included file and imported module source file.

  --line-length <n> sets the target line length to <n> (default ~d)
" (format-line-length)))

(usage "<flag> ... <source-pathname> [ <target-pathname> ]")

(define (string->line-length s)
  (or (cond
        [(string->number s) => (lambda (x) (and (fixnum? x) (fx>= x 0) x))]
        [else #f])
      (external-errorf "specified line length ~a is not a nonnegative integer" s)))

(parameterize ([reset-handler abort])
  (command-line-case (command-line)
    [((flags [(--help) $ (begin (print-help) (exit))]
             [(--version) $ (begin (print-compiler-version) (exit))]
             [(--language-version) $ (begin (print-language-version) (exit))]
             [(--feature-ledger-10)]
             [(--vscode)]
             [(--update-Uint-ranges)]
             [(--compact-path) (string search-list)]
             [(--trace-search)]
             [(--line-length) (line-length line-length)])
      (string source-pathname)
      (optional string target-pathname #f))
     (check-pathname source-pathname)
     (when target-pathname (check-pathname target-pathname))
     (handle-exceptions ?--vscode
       (let ([s (parameterize ([feature-ledger-10 ?--feature-ledger-10]
                               [update-Uint-ranges ?--update-Uint-ranges]
                               [relative-path (path-parent source-pathname)]
                               [compact-path (if ?--compact-path (split-search-path search-list) (compact-path))]
                               [trace-search ?--trace-search]
                               [format-line-length (or line-length (format-line-length))])
                  (parse-file/fixup/format source-pathname))])
         (if target-pathname
             (let ([op (guard (c [else (error-accessing-file c "creating output file")])
                         (open-output-file target-pathname 'replace))])
               (guard (c [else (error-accessing-file c "writing output file")])
                 (put-string op s)
                 (close-output-port op)))
             (put-string (current-output-port) s))))]
    [((flags [(--help) $ (begin (print-help) (exit))]
             [(--version) $ (begin (print-compiler-version) (exit))]
             [(--language-version) $ (begin (print-language-version) (exit))])
      (string arg) ...)
     (print-usage #t)
     (exit 1)]))
