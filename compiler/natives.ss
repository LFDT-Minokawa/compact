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

(library (natives) 
  (export native-declarations)
  (import (except (chezscheme) errorf)
          (utils)
          (field)
          (datatype)
          (nanopass)
          (langs)
          (target))

  (define (native-declarations)
    (define ndecl*)
    (define native-src (make-source-object (get-stdlib-sfd) 0 0 1 1))

    (define-syntax declare-native-type
      (lambda (q)
        (syntax-case q ()
          [(_ name type-kind modifier ...)
           #`(set! ndecl*
               (cons
                 (with-output-language (Lpreexpand Native-Type-Declaration)
                   `(native-type ,native-src #t name
                      (type-kind ,native-src modifier ...)))
                 ndecl*))])))

    (define-syntax declare-native-entry
      (lambda (q)
        (define (f class name type-param* function argument-name* argument-type* disclosure* result-type constructor-ok?)
          (define (convert-outer-type type)
            (define (convert-native-type type)
              (define (convert-native-targ targ)
                #`(targ-type ,native-src #,(convert-native-type targ)))
              (syntax-case type (TypeRef Boolean Bytes Field Void)
                [(TypeRef id targ ...) #`(type-ref ,native-src id #,@(map convert-native-targ #'(targ ...)))]
                [Boolean #'(tboolean ,native-src)]
                [(Bytes nat) (field? (datum nat)) #`(tbytes ,native-src (type-size ,native-src ,nat))]
                [Field #'(tfield ,native-src (field-native))]
                [Void #`(ttuple ,native-src)]
                [other (syntax-error #'other "unrecognized native type")]))
            (syntax-case type ()
              [id (memq (datum id) (map syntax->datum type-param*)) #'(type-ref ,native-src id)]
              [else (convert-native-type type)]))
          (define (convert-native-argument name type)
            #`(,native-src #,name #,(convert-outer-type type)))
          (define (convert-type-param tvar-name)
            #`(type-valued ,native-src #,tvar-name))
          (define (maybe-type-param type)
            (syntax-case type ()
              [id (memq (datum id) (map syntax->datum type-param*)) #'id]
              [else #f]))
          (define (parse-disclosure disclosure)
            (syntax-case disclosure (discloses nothing)
              [(discloses nothing) #f]
              [(discloses what) (string? (datum what)) #'what]
              [other (syntax-error #'other "invalid discloses syntax")]))
          (unless (identifier? name) (syntax-error name "non-identifier name"))
          (for-each
            (lambda (type-param)
              (unless (identifier? type-param) (syntax-error type-param "non-identifier type-param")))
            type-param*)
          (unless (string? (syntax->datum function)) (syntax-error function "non-string function"))
          #`(set! ndecl*
              (cons
                (with-output-language (Lpreexpand Native-Declaration)
                  ;; a private-circuit is a circuit visible only inside the standard
                  ;; library, e.g. to the expansion of a native keyword
                  `(native ,native-src #,(not (eq? (syntax->datum class) 'private-circuit)) #,name
                     ,(make-native-entry
                        #,function
                        '#,(case (syntax->datum class)
                             [(circuit private-circuit) (datum->syntax class 'circuit)]
                             [(witness) class]
                             [else (syntax-error class "invalid class")])
                        '#,(map parse-disclosure disclosure*)
                        '#,(map maybe-type-param (append argument-type* (list result-type)))
                        #,constructor-ok?)
                     (#,@(map convert-type-param type-param*))
                     (#,@(map convert-native-argument argument-name* argument-type*))
                     #,(convert-outer-type result-type)))
                ndecl*)))
        (define (check-boolean x) (unless (boolean? (syntax->datum x)) (syntax-error x "not a boolean")))
        (syntax-case q (allowed-in-constructor)
          [(_ class name [type-param ...] function (allowed-in-constructor constructor-ok?) ([argument-name argument-type disclosure] ...) result-type)
           (f #'class #'name #'(type-param ...) #'function #'(argument-name ...) #'(argument-type ...) #'(disclosure ...) #'result-type #'constructor-ok?)]
          [(_ class name function (allowed-in-constructor constructor-ok?) ([argument-name argument-type disclosure] ...) result-type)
           (f #'class #'name '() #'function #'(argument-name ...) #'(argument-type ...) #'(disclosure ...) #'result-type #'constructor-ok?)])))
    (values
      (fluid-let ([ndecl* '()])
        (target-case
          [ledger-9 (include "ledger-9/midnight-natives.ss")]
          [ledger-10 (include "ledger-10/midnight-natives.ss")])
        (reverse ndecl*))))
)
