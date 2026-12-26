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

(library (ledger)
  (export ledger-adt-definitions)
  (import (except (chezscheme) errorf)
          (utils)
          (field)
          (nanopass)
          (langs)
          (vm)
          (language-version)
          (compiler-version)
          (target))

  (define (ledger-adt-definitions)
    (define ledger-adt* '())
    (define ledger-type-src (make-source-object (get-stdlib-sfd) 0 0 1 1))

    (meta define ledger-type-marker (cons 'ledger 'type))

    (define-syntax declare-ledger-type
      (syntax-rules ()
        [(_ type-name (type-formal ...) abstract-type rust-type)
         (define-syntax type-name
           (make-compile-time-value
             (list ledger-type-marker
                   #'(type-formal ...)
                   #'abstract-type)))]))

    (define-syntax declare-ledger-adt
      (lambda (q)
        (define (check-identifier x) (unless (identifier? x) (syntax-error x "not an identifier")))
        (define (non-negative-fixnum? x) (and (fixnum? x) (fx>= x 0)))
        (define (check-string x) (unless (string? (syntax->datum x)) (syntax-error x "not a string")))
        (define (check-boolean x) (unless (boolean? (syntax->datum x)) (syntax-error x "not a boolean")))
        (define (check-class x)
          (syntax-case x ()
            [class-name
             (identifier? #'class-name)
             (unless (memq (syntax->datum #'class-name) '(read update write remove))
               (syntax-error x "unrecognized class"))]
            [(class-name coin-idx recipient-idx)
             (identifier? #'class-name)
             (begin
               (unless (memq (syntax->datum #'class-name) '(update-with-coin-check))
                 (syntax-error x "unrecognized class"))
               (unless (non-negative-fixnum? (syntax->datum #'coin-idx))
                 (syntax-error #'coin-idx "coin index must be a non-negative integer"))
               (unless (non-negative-fixnum? (syntax->datum #'recipient-idx))
                 (syntax-error #'recipient-idx "recipient index must be a non-negative integer")))]))
        (module (expand-formatting expand-formatting-multiple)
          (define (expand-one formal-param* qs)
            (let ([s (syntax->datum qs)])
              (let ([n (string-length s)])
                (define (s0 i rc* rarg*)
                  (if (fx= i n)
                      (if (null? rarg*)
                          qs
                          #`(format #,(list->string (reverse rc*)) #,@(reverse rarg*)))
                      (let ([c (string-ref s i)] [i (fx+ i 1)])
                        (case c
                          [(#\$) (s1 i rc* rarg*)]
                          [(#\~) (s0 i (cons* #\~ #\~ rc*) rarg*)]
                          [else (s0 i (cons c rc*) rarg*)]))))
                (define (s1 i rc* rarg*)
                  (if (fx= i n)
                      (syntax-error qs "string ended with $")
                      (let ([c (string-ref s i)] [i (fx+ i 1)])
                        (case c
                          [(#\$) (s0 i (cons c rc*) rarg*)]
                          [(#\{) (s2 i rc* rarg* '())]
                          [else (syntax-error qs "string has $ not followed by $ or {")]))))
                (define (s2 i rc* rarg* rc2*)
                  (if (fx= i n)
                      (syntax-error qs "string ended before } found after ${")
                      (let ([c (string-ref s i)] [i (fx+ i 1)])
                        (case c
                          [(#\}) (let ([name (list->string (reverse rc2*))])
                                   (let lookup ([formal-param* formal-param*])
                                     (if (null? formal-param*)
                                         (syntax-error qs (format "unbound substitution ${~a}" name))
                                         (let ([formal-param (car formal-param*)])
                                           (if (string=? (symbol->string (syntax->datum formal-param)) name)
                                               (s0 i (cons* #\a #\~ rc*) (cons formal-param rarg*))
                                               (lookup (cdr formal-param*)))))))]
                          [else (s2 i rc* rarg* (cons c rc2*))]))))
                (s0 0 '() '()))))
          (define (expand-formatting formal-param* qs)
            #`(lambda (#,@formal-param*) #,(expand-one formal-param* qs)))
          (define (expand-formatting-multiple formal-param* qs*)
            #`(lambda (#,@formal-param*) (list #,@(map (lambda (qs) (expand-one formal-param* qs)) qs*)))))
        (lambda (ct-env)
          (define (do-clauses adt-formal* clause*)
            (define (expand-type x)
              (define (handle-ledger-type id args)
                (let ([ledger-type (ct-env id)])
                  (unless (and (pair? ledger-type) (eq? (car ledger-type) ledger-type-marker))
                    (syntax-error id "unrecognized ledger type"))
                  (let-values ([(type-formal* type) (apply values (cdr ledger-type))])
                    (let ([n-expected (length type-formal*)] [n-received (length args)])
                      (unless (= n-received n-expected)
                        (syntax-error id (format "expected ~s parameter~:*~p, received ~s for" n-expected n-received))))
                    (let ([alist (map cons type-formal* (map expand-type args))])
                      (let replace-type ([type type])
                        (syntax-case type (primitive-type type-ref)
                          [name
                            (identifier? #'name)
                            (cond
                              [(assp (lambda (x) (free-identifier=? x #'name)) alist) => cdr]
                              [else (syntax-error #'name)])]
                          [(primitive-type ?Boolean) (eq? (datum ?Boolean) 'Boolean) #'(tboolean ,ledger-type-src)]
                          [(primitive-type ?Field) (eq? (datum ?Field) 'Field) #'(tfield ,ledger-type-src (field-native))]
                          [(primitive-type ?Void) (eq? (datum ?Void) 'Void) #'(ttuple ,ledger-type-src)]
                          [(primitive-type ?Bytes n) (eq? (datum ?Bytes) 'Bytes) #'(tbytes ,ledger-type-src (type-size ,ledger-type-src n))]
                          [(primitive-type ?Uint n) (eq? (datum ?Uint) 'Uint) #'(tunsigned ,ledger-type-src (type-size ,ledger-type-src n))]
                          [(type-ref type-name type ...)
                           #`(type-ref ,ledger-type-src type-name
                               #,@(map (lambda (type)
                                         #`(targ-type ,ledger-type-src #,(replace-type type)))
                                       #'(type ...)))]
                          [else (syntax-error type)]))))))
              (if (and (identifier? x)
                       (memp (lambda (y) (free-identifier=? x y)) adt-formal*))
                  #`(type-ref ,ledger-type-src #,x)
                  (syntax-case x ()
                    [id
                     (identifier? #'id)
                     (handle-ledger-type #'id '())]
                    [(id x ...)
                     (identifier? #'id)
                     (handle-ledger-type #'id #'(x ...))]
                    [_ (syntax-error x "expand-type: malformed type")])))
            (define (parse-disclosure disclosure)
              (syntax-case disclosure (discloses nothing)
                [() ""]
                [((discloses nothing)) #f]
                [((discloses what)) (string? (datum what)) #'what]
                [other (syntax-error #'other "invalid discloses syntax")]))
            (let loop ([clause* clause*] [radt-op* '()] [radt-rt-op* '()])
              (if (null? clause*)
                  (list (reverse radt-op*) (reverse radt-rt-op*))
                  (let ([clause (car clause*)] [clause* (cdr clause*)])
                    (let add-cond ([clause clause] [adt-op-cond* '()])
                      (syntax-case clause (when function js-only results = allowed-in-constructor)
                        [(function js-only op-name ([input-name input-type] ...) result-type-string doc-string (runtime-string ...))
                         (begin
                           (check-identifier #'op-name)
                           (for-each check-identifier #'(input-name ...))
                           (check-string #'result-type-string)
                           (for-each check-string #'(runtime-string ...))
                           (loop clause*
                                 radt-op*
                                 (cons
                                   (with-syntax ([(input-type ...) (map expand-type #'(input-type ...))]
                                                 [result-type (expand-formatting #`(rtlib #,@adt-formal*) #'result-type-string)]
                                                 [runtime-code (expand-formatting-multiple #`(rtlib this input-name ... #,@adt-formal*) #'(runtime-string ...))])
                                     #'(op-name ((input-name input-type) ...)
                                         ,result-type
                                         ,runtime-code))
                                   radt-rt-op*)))]
                        [(function class op-name (allowed-in-constructor constructor-ok?) ([input-name input-type . disclosure] ...) result-type
                           (results (popeq-name0 popeq-type0) (popeq-name1 popeq-type1)
                             (popeq-name* popeq-type*) ...)
                           doc-string
                           (vm-op ...))
                         (begin
                           (check-class #'class)
                           (check-identifier #'op-name)
                           (check-boolean #'constructor-ok?)
                           (for-each check-identifier #'(input-name ...))
                           (for-each check-identifier #'(popeq-name0 popeq-name1 popeq-name* ...))
                           (check-vm-code
                             (syntax->datum #`(input-name ... popeq-name0 popeq-name1 popeq-name* ... #,@adt-formal*))
                             #'(vm-op ...))
                           (loop clause*
                             (cons
                               (with-syntax ([(input-type ...) (map expand-type #'(input-type ...))]
                                             [result-type (expand-type #'result-type)]
                                             [(popeq-name* ...) #'(popeq-name0 popeq-name1 popeq-name* ...)]
                                             [(popeq-type* ...)
                                              (map expand-type #'(popeq-type0 popeq-type1 popeq-type* ...))]
                                             [(adt-op-cond ...) adt-op-cond*]
                                             [(discloses? ...) (map parse-disclosure #'(disclosure ...))]
                                             [constructor-ok? #'constructor-ok?])
                                 #'(op-name class ((input-name input-type discloses?) ...)
                                     result-type
                                     ((popeq-name* popeq-type*) ...)
                                     ,(make-vm-code #'(vm-op ...))
                                     ,constructor-ok?
                                     adt-op-cond ...))
                               radt-op*)
                             radt-rt-op*))]
                        [(function class op-name (allowed-in-constructor constructor-ok?) ([input-name input-type . disclosure] ...) result-type
                           doc-string
                           (vm-op ...))
                         (begin
                           (check-class #'class)
                           (check-identifier #'op-name)
                           (check-boolean #'constructor-ok?)
                           (for-each check-identifier #'(input-name ...))
                           (check-vm-code (syntax->datum #`(input-name ... #,@adt-formal*)) #'(vm-op ...))
                           (loop clause*
                             (cons
                               (with-syntax ([(input-type ...) (map expand-type #'(input-type ...))]
                                             [result-type (expand-type #'result-type)]
                                             [(adt-op-cond ...) adt-op-cond*]
                                             [(discloses? ...) (map parse-disclosure #'(disclosure ...))]
                                             [constructor-ok? #'constructor-ok?])
                                 #'(op-name class ((input-name input-type discloses?) ...)
                                     result-type
                                     ()
                                     ,(make-vm-code #'(vm-op ...))
                                     ,constructor-ok?
                                     adt-op-cond ...))
                               radt-op*)
                             radt-rt-op*))]
                        [(when (= tvar-name tvar-name^) clause)
                         (begin
                           (check-identifier #'tvar-name)
                           (check-identifier #'tvar-name^)
                           (unless (memp (lambda (adt-formal) (free-identifier=? adt-formal #'tvar-name)) adt-formal*)
                             (syntax-error #'tvar-name "unrecognized adt formal"))
                           (add-cond #'clause (cons #'(= tvar-name (type-ref ,ledger-type-src tvar-name^)) adt-op-cond*)))]
                        [else (syntax-error clause)]))))))
          (syntax-case q (initial-value)
            [(_ adt-name ([meta-type adt-formal] ...) doc-string (initial-value vm-expr) clause ...)
             (let ()
               (check-identifier #'adt-name)
               (for-each check-identifier #'(adt-formal ...))
               (check-string #'doc-string)
               (with-syntax ([(kind ...) (map (lambda (meta-type)
                                                (case (syntax->datum meta-type)
                                                  [(ADT/Type) #`type-valued]
                                                  [(Type) #`non-adt-type-valued]
                                                  [(Nat) #'nat-valued]
                                                  [else (syntax-error meta-type "invalid meta type")]))
                                              #'(meta-type ...))]
                             [((adt-op ...) (adt-rt-op ...)) (do-clauses #'(adt-formal ...) #'(clause ...))])
                   #'(set! ledger-adt*
                       (cons
                         (with-output-language (Lpreexpand ADT-Definition)
                           `(define-adt ,ledger-type-src #t adt-name
                              ((kind ,ledger-type-src adt-formal) ...)
                              ,(make-vm-expr #'vm-expr)
                              (adt-op ...)
                              (adt-rt-op ...)))
                         ledger-adt*))))]))))
    
    (define-syntax emit-documentation
      (lambda (q)
        (define (expand-formatting qs)
          (let ([s (syntax->datum qs)])
            (let ([n (string-length s)])
              (define (s0 i rc*)
                (if (fx= i n)
                    (list->string (reverse rc*))
                    (let ([c (string-ref s i)] [i (fx+ i 1)])
                      (case c
                        [(#\$) (s1 i rc*)]
                        [(#\~) (s0 i (cons* #\~ #\~ rc*))]
                        [else (s0 i (cons c rc*))]))))
              (define (s1 i rc*)
                (if (fx= i n)
                    (syntax-error qs "string ended with $")
                    (let ([c (string-ref s i)] [i (fx+ i 1)])
                      (case c
                        [(#\$) (s0 i (cons c rc*))]
                        [(#\{) (s2 i rc* '())]
                        [else (syntax-error qs "string has $ not followed by $ or {")]))))
              (define (s2 i rc* rc2*)
                (if (fx= i n)
                    (syntax-error qs "string ended before } found after ${")
                    (let ([c (string-ref s i)] [i (fx+ i 1)])
                      (case c
                        [(#\}) (s0 i
                                   (if (string=? (list->string (reverse rc2*)) "rtlib")
                                       rc*
                                       (append rc2* rc*)))]
                        [else (s2 i rc* (cons c rc2*))]))))
              (s0 0 '()))))
        (syntax-case q ()
          [(k)
           (let ()
             (define ledger-9-only
               "**not available when compiling for ledger 10 (`--feature-ledger-10`)**")
             (define ledger-10-only
               "**available only when compiling for ledger 10 (`--feature-ledger-10`)**")
             ;; adt9 and adt10 are an ADT's definitions for each ledger, or #f for a ledger that
             ;; lacks it.  An entry both ledgers print alike is printed once.  An entry only one
             ;; prints is followed by that ledger's note, unless the other ledger lacks the
             ;; whole ADT, which emit-adt notes once.
             (define (emit-adt-clauses kernel? adt9 adt10)
               (define (expand-when clause*)
                 (let f ([clause* clause*] [rexpr* '()] [new-clause* '()])
                   (fold-right
                     (lambda (clause new-clause*)
                       (syntax-case clause (when)
                         [(when expr clause)
                          (f #'(clause) (cons #'expr rexpr*) new-clause*)]
                         [else (cons #`(when #,(reverse rexpr*) #,clause) new-clause*)]))
                     new-clause*
                     clause*)))
               (define (clause<? c1 c2)
                 (define (id<? x y)
                   (define (id->string x) (symbol->string (syntax->datum x)))
                   (string<? (id->string x) (id->string y)))
                 (syntax-case c1 (when function js-only)
                   [(when (expr ...) (function js-only op-name1 . stuff))
                    (syntax-case c2 (when function js-only)
                      [(when (expr ...) (function js-only op-name2 . stuff))
                       (id<? #'op-name1 #'op-name2)]
                      [(when (expr ...) (function class op-name2 . stuff))
                       #f]
                      [else (syntax-error c2 "unhandled case")])]
                   [(when (expr ...) (function class op-name1 . stuff))
                    (syntax-case c2 (when function js-only)
                      [(when (expr ...) (function js-only op-name2 . stuff))
                       #t]
                      [(when (expr ...) (function class op-name2 . stuff))
                       (id<? #'op-name1 #'op-name2)]
                      [else (syntax-error c2 "unhandled case")])]
                   [else (syntax-error c1 "unhandled case")]))
               ;; document only the last definition of an operation (see ledger-op-base-name)
               (define (documented clause*)
                 (define (op-name clause)
                   (syntax-case clause (when function)
                     [(when (expr ...) (function class op-name . stuff)) (datum op-name)]
                     [else (syntax-error clause "unhandled case")]))
                 (define (later-definition? clause)
                   (not (eq? (ledger-op-base-name (op-name clause)) (op-name clause))))
                 (let f ([clause* clause*])
                   (if (null? clause*)
                       '()
                       (let* ([clause (car clause*)]
                              [clause* (cdr clause*)]
                              [base (ledger-op-base-name (op-name clause))])
                         (if (exists
                               (lambda (clause)
                                 (and (later-definition? clause)
                                      (eq? (ledger-op-base-name (op-name clause)) base)))
                               clause*)
                             (f clause*)
                             (cons
                               (syntax-case clause (when function)
                                 [(when (expr ...) (function class op-name . stuff))
                                  #`(when (expr ...)
                                      (function class #,(datum->syntax #'op-name base) . stuff))])
                               (f clause*)))))))
               (define (entries adt ledger-type*)
                 (if adt
                     (let-values ([(adt-name adt-formal* doc-string clause*) (apply values adt)])
                       (let* ([clause* (sort clause<? (documented (expand-when clause*)))]
                              [read-op* (if kernel? '() (read-ops clause*))]
                              [read-getter? (and (memq 'read read-op*) (not (has-js-only? clause*)))])
                         (map (lambda (clause)
                                (cons clause
                                      (with-output-to-string
                                        (lambda ()
                                          (emit-adt-clause adt-formal* clause read-op* read-getter? ledger-type*)))))
                              clause*)))
                     '()))
               (define (in? entry entry*)
                 (exists (lambda (entry^) (string=? (cdr entry) (cdr entry^))) entry*))
               (let ([entry9* (entries adt9 ledger-9-type*)]
                     [entry10* (entries adt10 ledger-10-type*)])
                 (for-each
                   (lambda (entry+note)
                     (display (cdar entry+note))
                     (when (cdr entry+note) (paragraph (cdr entry+note))))
                   (sort (lambda (x y) (clause<? (caar x) (caar y)))
                         (append
                           (map (lambda (entry)
                                  (cons entry (and adt10 (not (in? entry entry10*)) ledger-9-only)))
                                entry9*)
                           (map (lambda (entry) (cons entry (and adt9 ledger-10-only)))
                                (remp (lambda (entry) (in? entry entry9*)) entry10*)))))))
             ;; Mirrors print-typescript's read-getter?: a field whose ADT has a read
             ;; operation is exposed in TypeScript as a getter for that operation
             ;; alone, unless the ADT also has JS-only operations, which would then
             ;; be unreachable.
             (define (has-js-only? clause*)
               (ormap (lambda (clause)
                        (syntax-case clause (function js-only)
                          [(when (expr ...) (function js-only . stuff)) #t]
                          [else #f]))
                      clause*))
             (define (read-ops clause*)
               (let ([op* (fold-left
                            (lambda (op* clause)
                              (syntax-case clause (function js-only results allowed-in-constructor)
                                [(when (expr ...)
                                   (function js-only op-name ([input-name input-type] ...)
                                     result-type-string doc-string (runtime-string ...)))
                                 op*]
                                [(when (expr ...)
                                   (function class op-name (allowed-in-constructor constructor-ok?) ([input-name input-type . disclosure] ...)
                                     result-type (results . _) doc-string (vm-instruction ...)))
                                 (if (eq? (datum class) 'read)
                                     (cons (datum op-name) op*)
                                     op*)]
                                [(when (expr ...)
                                   (function class op-name (allowed-in-constructor constructor-ok?) ([input-name input-type . disclosure] ...)
                                     result-type doc-string (vm-instruction ...)))
                                 (if (eq? (datum class) 'read)
                                     (cons (datum op-name) op*)
                                     op*)]
                                [else (syntax-error clause)]))
                            '()
                            clause*)])
                 (if (and (memq 'read op*) (not (has-js-only? clause*)))
                     (list 'read)
                     op*)))
             ;; Ensure a blank line between formatted markdown text lines.
             (define (paragraph str . args)
               (printf "~?\n\n" str args))
             ;; Wrap the body expressions in a markdown code block for `language`.
             (define-syntax code-block
               (syntax-rules ()
                 [(_ language body1 body2 ...)
                  (begin
                    (printf "```~a\n" language)
                    (let () body1 body2 ...)
                    (printf "\n```\n\n"))]))
             (define (emit-adt-clause adt-formal* clause read-op* read-getter? ledger-type*)
               (define (expand-type x)
                 (define (handle-ledger-type id args)
                   (let ([ledger-type (assq (syntax->datum id) ledger-type*)])
                     (unless ledger-type
                       (syntax-error id "unrecognized ledger type"))
                     (let-values ([(type-formal* type) (apply values (cdr ledger-type))])
                       (let ([n-expected (length type-formal*)] [n-received (length args)])
                         (unless (= n-received n-expected)
                           (syntax-error id (format "expected ~s parameter~:*~p, received ~s for" n-expected n-received))))
                       (let ([alist (map cons (map syntax->datum type-formal*) (map expand-type args))])
                         (let replace-type ([type type])
                           (syntax-case type (primitive-type type-ref)
                             [name (identifier? #'name) (cond [(assq (datum name) alist) => cdr] [else (syntax-error #'name)])]
                             [(primitive-type ?Boolean) (eq? (datum ?Boolean) 'Boolean) `(tboolean)]
                             [(primitive-type ?Field) (eq? (datum ?Field) 'Field) `(tfield)]
                             [(primitive-type ?Void) (eq? (datum ?Void) 'Void) `(ttuple)]
                             [(primitive-type ?Bytes n) (eq? (datum ?Bytes) 'Bytes) `(tbytes ,#'n)]
                             [(primitive-type ?Uint n) (eq? (datum ?Uint) 'Uint) `(tunsigned ,#'n)]
                             [(type-ref type-name type ...) `(type-ref ,#'type-name ,@(map replace-type #'(type ...)))]
                             [else (syntax-error type)]))))))
                 (if (and (identifier? x)
                          (memp (lambda (y) (free-identifier=? x y)) adt-formal*))
                     x
                     (syntax-case x ()
                       [id
                        (identifier? #'id)
                        (handle-ledger-type #'id '())]
                       [(id x ...)
                        (identifier? #'id)
                        (handle-ledger-type #'id #'(x ...))]
                       [_ (syntax-error x "expand-type: malformed type")])))
               (define (format-compact-type type)
                 (let ([type (expand-type type)])
                   (let f ([type type])
                     (syntax-case type (tboolean tfield tunsigned type-ref tbytes ttuple)
                       [name (symbol? (datum name)) (format "~a" (datum name))]
                       [nat (field? (datum nat)) (format "~d" (datum nat))]
                       [(tboolean) "Boolean"]
                       [(tfield) "Field"]
                       [(tunsigned n) (format "Uint<~d>" (datum n))]
                       [(type-ref name) (format "~a" (datum name))]
                       [(type-ref name tvar ...) (format "~a<~{~a~^, ~}>" (datum name) (map f (datum (tvar ...))))]
                       [(tbytes n) (format "Bytes<~d>" (datum n))]
                       [(ttuple) "[]"]
                       [else (syntax-error type "format-compact-type is missing a case for type")]))))
               (define (format-typescript-type type)
                 (let ([type (expand-type type)])
                   (let f ([type type])
                     (syntax-case type (tfield tboolean tunsigned type-ref tbytes)
                       [name (symbol? (datum name)) (format "~a" (datum name))]
                       [nat (field? (datum nat)) (format "~d" (datum nat))]
                       [(tboolean) "boolean"]
                       [(tfield) "bigint"]
                       [(tunsigned n) "bigint"]
                       [(type-ref name) (format "~a" (datum name))]
                       [(type-ref name tvar ...) (format "~a<~{~a~^, ~}>" (datum name) (map f (datum (tvar ...))))]
                       [(tbytes n) "Uint8Array"]
                       ; add cases tboolean, etc., as needed
                       [else (syntax-error type "format-typescript-type is missing a case for type")]))))
               (define (emit-js-function op-name input-name* input-type* result-type-string doc-string cond-str)
                 (let ([js-name (if (eq? op-name 'iter)
                                    "[Symbol.iterator]"
                                    (to-camel-case (symbol->string op-name) #f))])
                   (paragraph "### ~a" js-name)
                   (paragraph "*callable only from TypeScript*")
                   (code-block "typescript"
                     (printf "~a(~{~a~^, ~}): ~a" js-name
                       (map (lambda (input-name input-type)
                              (format "~a: ~a"
                                (syntax->datum input-name)
                                (format-typescript-type input-type)))
                         input-name*
                         input-type*)
                       (expand-formatting (syntax->datum result-type-string))))
                   (paragraph (expand-formatting (syntax->datum doc-string)))))
               (define (emit-function op-name input-name* input-type* result-type doc-string constructor-ok? cond-str)
                 (paragraph "### ~a" op-name)
                 (code-block "compact"
                   (printf "~a(~{~a~^, ~}): ~a" op-name
                     (map (lambda (input-name input-type)
                            (format "~a: ~a"
                              (syntax->datum input-name)
                              (format-compact-type input-type)))
                       input-name*
                       input-type*)
                     (format-compact-type result-type)))
                 (paragraph "~a~:[ It cannot be called in a contract's constructor.~;~]"
                   (expand-formatting (syntax->datum doc-string))
                   constructor-ok?)
                 (when cond-str
                   (paragraph "**~a**" cond-str))
                 (when (memq op-name read-op*)
                   (if (and (eq? op-name 'read) read-getter?)
                       (paragraph "*available from Typescript as a getter on the ledger field*")
                       (paragraph "*available from Typescript as `~a(~{~a~^, ~}): ~a`*"
                         (to-camel-case op-name #f)
                         (map (lambda (input-name input-type)
                                (format "~a: ~a"
                                  (syntax->datum input-name)
                                  (format-typescript-type input-type)))
                           input-name*
                           input-type*)
                         (format-typescript-type result-type)))))
               (define (predicate-id? x)
                 (and (identifier? x)
                      (let ([str (symbol->string (syntax->datum x))])
                        (and (fx>= (string-length str) 0)
                             (char=? (string-ref str (fx1- (string-length str))) #\?)))))
               (define (function-clause clause cond-str)
                 (syntax-case clause (function js-only results allowed-in-constructor)
                   [(function js-only op-name ([input-name input-type] ...) result-type-string
                      doc-string (runtime-string ...))
                    (emit-js-function (datum op-name) (datum (input-name ...)) #'(input-type ...)
                      (datum result-type-string) (datum doc-string) cond-str)]
                   [(function class op-name (allowed-in-constructor constructor-ok?) ([input-name input-type . disclosure] ...) result-type
                      (results . _) doc-string (vm-instruction ...))
                    (emit-function (datum op-name) (datum (input-name ...)) #'(input-type ...)
                      #'result-type (datum doc-string) (datum constructor-ok?) cond-str)]
                   [(function class op-name (allowed-in-constructor constructor-ok?) ([input-name input-type . disclosure] ...) result-type
                      doc-string (vm-instruction ...))
                    (emit-function (datum op-name) (datum (input-name ...)) #'(input-type ...)
                      #'result-type (datum doc-string) (datum constructor-ok?) cond-str)]
                   [else (syntax-error clause)]))
               (syntax-case clause (when)
                 [(when () clause) (function-clause #'clause #f)]
                 [(when ((= tvar-name tvar-name^)) clause)
                  (function-clause #'clause
                    (let ([str (symbol->string (datum pred))])
                      (format "available only for ~a ~a"
                              (datum tvar-name^)
                              (datum tvar-name))))]
                 [else (syntax-error clause "unhandled case")]))
             ;; (read-definitions path) is the ledger types and the ADTs that the file at path
             ;; declares, each ADT as (name formal* doc-string clause*).
             (define (read-definitions path)
               (let ([ledger-type* '()] [adt* '()])
                 (load path
                   (lambda (x)
                     (let ([q (datum->syntax #'k x)])
                       (syntax-case q (declare-ledger-type declare-ledger-adt initial-value)
                         [(declare-ledger-type type-name (type-formal ...) type rust-type)
                          (set! ledger-type*
                            (cons (list (datum type-name) #'(type-formal ...) #'type) ledger-type*))]
                         [(declare-ledger-adt adt-name ([meta-type adt-formal] ...) doc-string (initial-value vm-expr) clause ...)
                          (string? (datum doc-string))
                          (set! adt*
                            (cons (list (datum adt-name) #'(adt-formal ...) (datum doc-string) #'(clause ...)) adt*))]
                         [else (syntax-error q "unexpected form found by emit-documentation")]))))
                 (values ledger-type* (reverse adt*))))
             (define-values (ledger-9-type* ledger-9-adt*)
               (read-definitions "ledger-9/midnight-ledger.ss"))
             (define-values (ledger-10-type* ledger-10-adt*)
               (read-definitions "ledger-10/midnight-ledger.ss"))
             (define (emit-adt adt-name)
               (let ([adt9 (assq adt-name ledger-9-adt*)] [adt10 (assq adt-name ledger-10-adt*)])
                 (let-values ([(adt-name adt-formal* doc-string clause*) (apply values (or adt9 adt10))])
                   (let ([adt-formal* (syntax->datum adt-formal*)])
                     (if (null? adt-formal*)
                         (paragraph "## ~a" adt-name)
                         (paragraph "## ~a\\<~{~a~^, ~}>" adt-name adt-formal*)))
                   (paragraph "This ADT is ~a." doc-string)
                   (unless adt10 (paragraph ledger-9-only))
                   (unless adt9 (paragraph ledger-10-only))
                   (emit-adt-clauses (eq? adt-name 'Kernel) adt9 adt10))))
             (unless (file-exists? "doc") (mkdir "doc"))
             (with-output-to-file "doc/ledger-adt.mdx"
               (lambda ()
                 (printf "---\n")
                 (printf "SPDX-License-Identifier: Apache-2.0\n")
                 (printf "copyright: This file is part of midnight-docs. Copyright (C) 2025 Midnight Foundation. Licensed under the Apache License, Version 2.0 (the \"License\"); You may not use this file except in compliance with the License. You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0 Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an \"AS IS\" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.\n")
                 (printf "title: Ledger data types\n")
                 (printf "sidebar_position: 15\n")
                 (printf "DO NOT EDIT: This file is automatically generated.\n")
                 (printf "---\n\n")
                 (paragraph "# Ledger data types")
                 (paragraph "Compact language version ~a, compiler version ~a."
                   language-version-string
                   compiler-version-triple-string)
                 (for-each emit-adt
                   (append
                     (map car ledger-9-adt*)
                     (remp (lambda (adt-name) (assq adt-name ledger-9-adt*)) (map car ledger-10-adt*))))
                 (newline))
               'replace)
             #'(void))])))

      (emit-documentation)
      (target-case
        [ledger-9
         (include "ledger-9/midnight-ledger.ss")
         ledger-adt*]
        [ledger-10
         (include "ledger-10/midnight-ledger.ss")
         ledger-adt*]))
)
