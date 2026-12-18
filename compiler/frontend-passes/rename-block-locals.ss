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

;; rename-block-locals gives every block-bound local a fresh name, a gensym whose
;; name is the source name.
(define-pass rename-block-locals : Lhoisted (ir) -> Lhoisted ()
  (definitions
    ;; each renamed local in scope -> its new name; scopes update and restore it
    (define renamed (make-hashtable symbol-hash eq?))
    (define (rename name) (hashtable-ref renamed name name))
    (define (in-scope name* new-name* th)
      (let ([saved* (map (lambda (name) (hashtable-ref renamed name name)) name*)])
        (define (bind! name new-name)
          (if (eq? new-name name)
              (hashtable-delete! renamed name)
              (hashtable-set! renamed name new-name)))
        (for-each bind! name* new-name*)
        (let ([result (th)])
          (for-each bind! name* saved*)
          result))))
  (Block : Block (ir) -> Block ()
    [(block ,src (,var-name* ...) ,stmt* ...)
     (let ([new-name* (map (lambda (var-name) (gensym (symbol->string var-name))) var-name*)])
       (in-scope var-name* new-name*
         (lambda ()
           `(block ,src (,new-name* ...) ,(map Statement stmt*) ...))))])
  (Statement : Statement (ir) -> Statement ()
    [(= ,src ,var-name ,[type] ,[expr])
     `(= ,src ,(rename var-name) ,type ,expr)]
    [(for ,src ,var-name ,[tsize0] ,[tsize1] ,stmt)
     `(for ,src ,var-name ,tsize0 ,tsize1
        ,(in-scope (list var-name) (list var-name) (lambda () (Statement stmt))))]
    [(for ,src ,var-name ,[expr] ,stmt)
     `(for ,src ,var-name ,expr
        ,(in-scope (list var-name) (list var-name) (lambda () (Statement stmt))))])
  ;; a local shadows functions and types of the same name too, so every kind of
  ;; reference to it is renamed, which keeps expand-modules-and-types' errors for
  ;; a local used as a function or type
  (Expression : Expression (ir) -> Expression ()
    [(var-ref ,src ,var-name) `(var-ref ,src ,(rename var-name))])
  (Function : Function (ir) -> Function ()
    [(fref ,src ,function-name) `(fref ,src ,(rename function-name))]
    [(fref ,src ,function-name (,[targ*] ...))
     `(fref ,src ,(rename function-name) (,targ* ...))]
    [(circuit ,src (,[arg*] ...) ,[type] ,blck)
     (let ([name* (map (lambda (arg)
                         (nanopass-case (Lhoisted Argument) arg
                           [(,src ,var-name ,type) var-name]))
                       arg*)])
       `(circuit ,src (,arg* ...) ,type
          ,(in-scope name* name* (lambda () (Block blck)))))])
  (Type-Ref : Type-Ref (ir) -> Type-Ref ()
    [(type-ref ,src ,tvar-name ,[targ*] ...) `(type-ref ,src ,(rename tvar-name) ,targ* ...)])
  (Type-Size : Type-Size (ir) -> Type-Size ()
    [(type-size-ref ,src ,tsize-name) `(type-size-ref ,src ,(rename tsize-name))]))
