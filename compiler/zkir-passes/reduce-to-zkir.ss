;;; This file is part of Compact.
;;; Copyright (C) 2025 Midnight Foundation
;;; SPDX-License-Identifier: Apache-2.0
;;; Licensed under the Apache License, Version 2.0 (the "License");
;;; you may not use this file except in compliance with the License.
;;; You may obtain a copy of the License at
;;;
;;;  	http://www.apache.org/licenses/LICENSE-2.0
;;;
;;; Unless required by applicable law or agreed to in writing, software
;;; distributed under the License is distributed on an "AS IS" BASIS,
;;; WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
;;; See the License for the specific language governing permissions and
;;; limitations under the License.

#!chezscheme

(define-pass reduce-to-zkir : Lflattened (ir) -> Lzkir ()
  (definitions
    ;; ==== Per-program state ====
    ;; Mapping IR circuit names to their export name(s).
    (define export-ht (make-eq-hashtable))

    ;; Mapping each foreign field variable that holds a constant to `(ftype . value)`.  A
    ;; variable is unique in the program, therefore the table is never cleared.
    ;; This is used to eliminate `ec_mul_generator(1)`.
    (define constant-ht (make-eq-hashtable))

    (define (exported-circuit? pelt)
      (nanopass-case (Lflattened Program-Element) pelt
        [(circuit ,src ,function-name (,arg* ...) ,type ,stmt* ... (,triv* ...))
         (hashtable-contains? export-ht function-name)]
        [else #f]))

    ;; Handling calls (to witnesses and natives) in the IR.  There is a table of code generators
    ;; for witness-like callables and natives.
    (define callable-ht (make-eq-hashtable))

    ;; The `anative` alignment atom is a "pseudo-alignment" that the ledger does no know about.
    ;; We translate each occurrence into a sequence of real ledger alignment atoms.  This
    ;; translation mirrors the alignment defined in each runtime's `src/compact-types.ts`.
    (define (circuit-alignment-for src alignment* triv* instr*)
      (let loop ([alignment* alignment*] [triv* triv*] [instr* instr*]
                 [new-alignment* '()] [new-triv* '()])
        (if (null? alignment*)
            (begin
              (assert (null? triv*))
              (values (reverse new-alignment*) (reverse new-triv*) instr*))
            (let ([atom (car alignment*)])
              (nanopass-case (Lflattened Alignment) atom
                [(abytes ,nat)
                 (let ([n (ceiling (/ nat (field-bytes)))])
                   (loop (cdr alignment*) (list-tail triv* n) instr*
                     (cons atom new-alignment*)
                     (append (reverse (list-head triv* n)) new-triv*)))]
                [(anative ,zkir-type)
                 (cond
                   [(string=? zkir-type "JubjubScalar")
                    (let ([fld (make-temp-id src 'fld)])
                      (loop (cdr alignment*) (cdr triv*)
                        (with-output-language (Lzkir Instruction)
                          (cons `(encode (,fld) ,(car triv*)) instr*))
                        (with-output-language (Lflattened Alignment)
                          (cons `(afield) new-alignment*))
                        (cons fld new-triv*)))]
                   [(string=? zkir-type "JubjubPoint")
                    (let* ([pt0 (make-temp-id src 'pt)] [pt1 (make-temp-id src 'pt)])
                      (loop (cdr alignment*) (cdr triv*)
                        (with-output-language (Lzkir Instruction)
                          (cons `(encode (,pt0 ,pt1) ,(car triv*)) instr*))
                        (with-output-language (Lflattened Alignment)
                          (cons* `(afield) `(afield) new-alignment*))
                        (cons* pt1 pt0 new-triv*)))]
                   [(assoc zkir-type foreign-field-alist) =>
                    (lambda (entry)
                      (let* ([field (cdr entry)]
                             [fld0 (make-temp-id src 'fld)]
                             [fld1 (make-temp-id src 'fld)])
                        (loop (cdr alignment*) (cdr triv*)
                          (with-output-language (Lzkir Instruction)
                            (cons `(encode (,fld0 ,fld1) ,(car triv*)) instr*))
                          (append (reverse (foreign-field-alignment field))
                            new-alignment*)
                          (cons* fld1 fld0 new-triv*))))]
                   [(assoc zkir-type foreign-curve-alist) =>
                    (lambda (entry)
                      (let* ([curve (cdr entry)]
                             [point-alignment* (foreign-curve-alignment curve)]
                             [fld* (maplr (lambda (ignore) (make-temp-id src 'fld)) point-alignment*)])
                        (loop (cdr alignment*) (cdr triv*)
                          (with-output-language (Lzkir Instruction)
                            (cons `(encode (,fld* ...) ,(car triv*)) instr*))
                          (append (reverse point-alignment*) new-alignment*)
                          (append (reverse fld*) new-triv*))))]
                   [else
                     ;; Other ZKIR native types (e.g. Accumulator) can't reach here because they
                     ;; aren't hashed, stored in the ledger, or emitted.
                     (assertf cannot-happen "unexpected ZKIR native type ~s" zkir-type)])]
                [else (loop (cdr alignment*) (cdr triv*) instr*
                        (cons atom new-alignment*)
                        (cons (car triv*) new-triv*))])))))

    (define (make-private-input test var-name primitive-type)
      ;; The ZKIR v2 backend has this special case for literal true guards.
      (with-output-language (Lzkir Instruction)
        (if (eq? test 1)
            `(private_input ,(type->string primitive-type) ,var-name)
            `(private_input ,(type->string primitive-type) ,var-name ,test))))

    (define (make-public-input test var-name type-string)
      (with-output-language (Lzkir Instruction)
        (if (eq? test 1)
            `(public_input ,type-string ,var-name)
            `(public_input ,type-string ,var-name ,test))))

    (define (make-witness alignment* primitive-type*)
      (lambda (var-name* src test triv* instr*)
        (fold-left
          (lambda (instr* var-name primitive-type)
            ;; NB: the public inputs are 0 if a conditionally executed witness
            ;; call is not executed, and at present emit-constraints-for is always
            ;; okay with zero
              (emit-constraints-for var-name primitive-type
                (cons (make-private-input test var-name primitive-type) instr*)))
            instr* var-name* primitive-type*)))

    ;; fields in an Accumulator's public-input encoding (transient-crypto's accumulator_pi_len)
    (define accumulator-encoding-length 12)

    ;; accumulate is n-ary in ZKIR, so an accumulate whose output only another accumulate
    ;; uses is folded into that one.  Each Accumulator has one consumer, except a carried
    ;; one, which is also encoded and so is left alone.
    (define (merge-accumulates instr*)
      (let ([encoded-ht (make-eq-hashtable)]  ; the Accumulators that are encoded
            [input-ht (make-eq-hashtable)]    ; an accumulate's output -> its inputs as written
            [merged-ht (make-eq-hashtable)])  ; the outputs of the accumulates folded away
        ;; the inputs inp stands for, ahead of rest
        (define (flatten inp rest)
          (cond
            [(and (id? inp) (hashtable-ref input-ht inp #f)) =>
             (lambda (inp*) (fold-right flatten rest inp*))]
            [else (cons inp rest)]))
        (for-each
          (lambda (instr)
            (nanopass-case (Lzkir Instruction) instr
              [(encode (,outp* ...) ,inp) (when (id? inp) (hashtable-set! encoded-ht inp #t))]
              [else (void)]))
          instr*)
        (for-each
          (lambda (instr)
            (nanopass-case (Lzkir Instruction) instr
              [(accumulate ,outp ,inp* ...)
               (unless (hashtable-ref encoded-ht outp #f)
                 (hashtable-set! input-ht outp inp*))]
              [else (void)]))
          instr*)
        (for-each
          (lambda (instr)
            (nanopass-case (Lzkir Instruction) instr
              [(accumulate ,outp ,inp* ...)
               (for-each
                 (lambda (inp)
                   (when (and (id? inp) (hashtable-ref input-ht inp #f))
                     (hashtable-set! merged-ht inp #t)))
                 inp*)]
              [else (void)]))
          instr*)
        (fold-right
          (lambda (instr instr*)
            (nanopass-case (Lzkir Instruction) instr
              [(accumulate ,outp ,inp* ...)
               (if (hashtable-ref merged-ht outp #f)
                   instr*
                   (cons
                     (with-output-language (Lzkir Instruction)
                       `(accumulate ,outp ,(fold-right flatten '() inp*) ...))
                     instr*))]
              [else (cons instr instr*)]))
          '() instr*)))

    ;; Track unguarded byte references to checked unsigned arguments or
    ;; native digest bytes.  For arguments, require an exact whole-byte
    ;; range so bytes_from_natives adds no new restriction.
    (define arg-widths)
    (define digest-limbs)
    (define byte-refs)
    (define projections)
    (define sliced?)
    (define (record-arg! name type)
      (nanopass-case (Lflattened Primitive-Type) type
        [(tunsigned ,nat)
         (let ([bits (integer-length nat)])
           (when (and (<= 8 bits (* 8 (field-bytes))) (zero? (modulo bits 8))
                      (= (1+ nat) (expt 2 bits)))
             (hashtable-set! arg-widths name (quotient bits 8))))]
        [else (void)]))
    (define (arg-width x) (hashtable-ref arg-widths x 0))

    ;; Keep the original byte vector behind an unconditional 32-byte digest.
    ;; Compact lists the high limb first, bytes_into_natives produces it last.
    (define (split-digest test names bytes)
      (with-output-language (Lzkir Instruction)
        (let ([split `(bytes_into_natives (,(reverse names) ...) ,bytes)])
          (when (eqv? test 1)
            (hashtable-set! digest-limbs (cadr names) (cons bytes 0))
            (hashtable-set! digest-limbs (car names) (cons bytes (field-bytes)))
            (hashtable-set! projections split names))
          split)))

    (define (byte-origin x i)
      (cond
        [(< i (arg-width x)) (cons x i)]
        [(hashtable-ref digest-limbs x #f) =>
         (lambda (ref)
           (and (< i (field-bytes)) (< (+ (cdr ref) i) 32)
                (cons (car ref) (+ (cdr ref) i))))]
        [else #f]))

    ;; Look for 2..31 consecutive bytes from one digest or from arguments
    ;; in byte order.  Only a full first argument may be followed by byte
    ;; zero of another argument.  Never mix two distinct digests.
    (define (byte-slice triv triv*)
      (let ([first (hashtable-ref byte-refs triv #f)])
        (and first (pair? triv*) (< (length triv*) (field-bytes))
             (let loop ([ls triv*] [limbs (list (car first))] [i (1+ (cdr first))])
               (cond
                 [(null? ls) (cons (cdr first) (reverse limbs))]
                 [(hashtable-ref byte-refs (car ls) #f) =>
                  (lambda (ref)
                    (if (eq? (car ref) (car limbs))
                        (and (= (cdr ref) i) (loop (cdr ls) limbs (1+ i)))
                        ;; Only arguments may be joined across different sources.
                        (and (= i (field-bytes)) (= i (arg-width (car limbs)))
                             (positive? (arg-width (car ref))) (zero? (cdr ref))
                             (loop (cdr ls) (cons (car ref) limbs) 1))))]
                 [else #f])))))

    ;; Track each division pair by the final byte, and a digest split by both
    ;; results.  A guard, impact or return can keep either projection live.
    (define-pass mark-inputs! : (Lzkir Instruction) (ir live) -> (Lzkir Instruction) ()
      (Instruction : Instruction (ir live) -> Instruction ())
      (Output : Output (ir live) -> Output ())
      (Input : Input (ir live) -> Input ()
        [,fr ir]
        [,var-name (hashtable-set! live var-name #t) ir]))
    (define (finish-body body)
      (if (not sliced?)
          (reverse body)
          (let ([live (make-eq-hashtable)])
            ;; body is in reverse execution order.
            (fold-left
              (lambda (kept instr)
                (let ([outs (hashtable-ref projections instr #f)])
                  (if (and outs (not (ormap (lambda (x) (hashtable-contains? live x)) outs)))
                      kept
                      (begin
                        (mark-inputs! instr live)
                        (cons instr kept)))))
              '() body))))

    (define (make-native name arg*)
      ;; Get the list of alignment atoms for a 0-based arg index.
      (define (arg->alignment arg* index)
        (nanopass-case (Lflattened Argument) (list-ref arg* index)
          [(argument (,var-name ...) (ty (,alignment* ...) (,primitive-type* ...)))
           alignment*]))
      (lambda (var-name* src test triv* instr*)
        (with-output-language (Lzkir Instruction)
          ;; Generally assume that the arity is correct here.
          (case name
            [(__compact_accumulate)
             (assert (= (length var-name*) 1))
             (cons `(accumulate ,(car var-name*) ,(car triv*) ,(cadr triv*)) instr*)]
            [(verifyAccumulator)
             ;; verify_accumulator has no guard: a guarded-off Accumulator is the
             ;; trivial one, which verifies
             (assert (= (length var-name*) 0))
             (cons `(verify_accumulator ,(car triv*)) instr*)]
            [(constructJubjubPoint)
             (assert (= (length var-name*) 1))
             (let-values
                 ([(x y instr*)
                   (if (eqv? test 1)
                       (values (car triv*) (cadr triv*) instr*)
                       ;; Missing guard workaround:
                       ;; The coordinates might not be valid, so use the identity (0, 1).
                       (let* ([x (make-temp-id src 'x)]
                              [y (make-temp-id src 'y)])
                         (values x y
                           (cons*
                             `(cond_select ,y ,test ,(cadr triv*) 1)
                             `(cond_select ,x ,test ,(car triv*) 0)
                             instr*))))])
               (cons `(from_coordinates ,(car var-name*) ,x ,y) instr*))]
            [(degradeToTransient)
             (assert (= (length var-name*) 1))
             (cons `(copy ,(car var-name*) ,(cadr triv*)) instr*)]
            [(ecAdd)
             (assert (= (length var-name*) 1))
             (cons `(add ,(car var-name*) ,(car triv*) ,(cadr triv*)) instr*)]
            [(ecNeg)
             (assert (= (length var-name*) 1))
             (let ([tmp-x (make-temp-id src 'x)]
                   [tmp-y (make-temp-id src 'y)]
                   [tmp-neg-x (make-temp-id src 'neg)])
               (cons*
                 `(from_coordinates ,(car var-name*) ,tmp-neg-x ,tmp-y)
                 `(neg ,tmp-neg-x ,tmp-x)
                 `(into_coordinates ,tmp-x ,tmp-y ,(car triv*))
                 instr*))]
            [(ecMul)
             (assert (= (length var-name*) 1))
             (cons `(ec_mul ,(car var-name*) ,(car triv*) ,(cadr triv*)) instr*)]
            [(ecMulGenerator)
             (assert (= (length var-name*) 1))
             ;; The generator multiplied by a constant 0 or 1 is itself a constant.
             (let ([constant (hashtable-ref constant-ht (car triv*) #f)])
               (if (and constant (memv (cdr constant) '(0 1)))
                   ;; The hashtable has the scalar field record.  Each record is created once so we
                   ;; can `eq?` to find the curve whose field it is.
                   (let ([curve
                           (cdr (assert (find
                                          (lambda (entry)
                                            (eq? (foreign-curve-scalar-field (cdr entry)) (car constant)))
                                          foreign-curve-alist)))])
                     (load-foreign-curve-point curve (car var-name*) (eqv? (cdr constant) 0) instr*))
                   (cons `(ec_mul_generator ,(car var-name*) ,(car triv*)) instr*)))]
            [(hashToCurve)
             (assert (= (length var-name*) 1))
             ;; The hash_to_curve gate takes no alignment but its inputs must be field values,
             ;; therefore native values are encoded first, as for the persistent_hash gate.
             (let-values ([(alignment* triv* instr*)
                           (circuit-alignment-for src (arg->alignment arg* 0) triv* instr*)])
               (cons `(hash_to_curve ,(car var-name*) ,triv* ...) instr*))]
            [(inv)
             (assert (= (length var-name*) 1))
             (let-values
                 ([(v instr*)
                   (if (eqv? test 1)
                       (values (car triv*) instr*)
                       ;; Missing guard workaround:
                       ;; The operand might be 0 which has no inverse, so use 1.
                       (let* ([field (nanopass-case (Lflattened Alignment) (car (arg->alignment arg* 0))
                                       [(anative ,zkir-type)
                                        (cdr (assert (assoc zkir-type foreign-field-alist)))]
                                       [else
                                         ;; The standard library's `inv` is only defined for foreign fields.
                                         (assert cannot-happen)])]
                              [one (make-temp-id src 'one)]
                              [v (make-temp-id src 'v)])
                         (values v
                           (cons*
                             `(cond_select ,v ,test ,(car triv*) ,one)
                             `(load_constant ,(foreign-field->zkir-type-name field) ,one
                                ,(encode-foreign-field field 1) ...)
                             instr*))))])
               (cons `(inv ,(car var-name*) ,v) instr*))]
            [(jubjubPointX)
             (assert (= (length var-name*) 1))
             (let ([y (make-temp-id src 'ignore)])
               (cons `(into_coordinates ,(car var-name*) ,y ,(car triv*)) instr*))]
            [(jubjubPointY)
             (assert (= (length var-name*) 1))
             (let ([x (make-temp-id src 'ignore)])
               (cons `(into_coordinates ,x ,(car var-name*) ,(car triv*)) instr*))]
            [(keccak256)
             (assert (= (length var-name*) 2))
             (let ([alignment* (arg->alignment arg* 0)]
                   [bytes (make-temp-id src 'bytes)])
               (let-values ([(alignment* triv* instr*)
                             (circuit-alignment-for src alignment* triv* instr*)])
                 (cons*
                   (split-digest test var-name* bytes)
                   `(keccak256 ,bytes (,alignment* ...) ,triv* ...)
                   instr*)))]
            [(mul)
             (assert (= (length var-name*) 1))
             (cons `(mul, (car var-name*) ,(car triv*) ,(cadr triv*)) instr*)]
            [(neg)
             (assert (= (length var-name*) 1))
             (cons `(neg ,(car var-name*) ,(car triv*)) instr*)]
            [(persistentCommit)
             (assert (= (length var-name*) 2))
             ;; The two source arguments are swapped for the persistent_hash gate.  We assume
             ;; that the second argument is `(tbytes 32)` so it consumes two variables and we
             ;; know its alignment is `(abytes 32)`.
             (let ([var* (syntax-case triv* ()
                           [(a ... b c) #'(b c a ...)])]
                   [alignment* (append (arg->alignment arg* 1) (arg->alignment arg* 0))]
                   [bytes (make-temp-id src 'bytes)])
               (let-values ([(alignment* triv* instr*)
                             (circuit-alignment-for src alignment* var* instr*)])
                 (cons*
                   `(bytes_into_natives (,(reverse var-name*) ...) ,bytes)
                   `(persistent_hash ,bytes (,alignment* ...) ,triv* ...)
                   instr*)))]
            [(persistentHash)
             (assert (= (length var-name*) 2))
             (let ([alignment* (arg->alignment arg* 0)]
                   [bytes (make-temp-id src 'bytes)])
               (let-values ([(alignment* triv* instr*)
                             (circuit-alignment-for src alignment* triv* instr*)])
                 (cons*
                   (split-digest test var-name* bytes)
                   `(persistent_hash ,bytes (,alignment* ...) ,triv* ...)
                   instr*)))]
            [(secp256k1PointX secp256r1PointX secp256k1PointY secp256r1PointY)
             (assert (= (length var-name*) 1))
             (let-values
                 ([(pt instr*)
                   (if (eqv? test 1)
                       (values (car triv*) instr*)
                       ;; Missing guard workaround:
                       ;; The point might be the identity, which has no affine coordinates, so use
                       ;; the generator.
                       (let* ([curve (nanopass-case (Lflattened Alignment) (car (arg->alignment arg* 0))
                                       [(anative ,zkir-type)
                                        (cdr (assert (assoc zkir-type foreign-curve-alist)))]
                                       [else (assert cannot-happen)])]
                              [g (make-temp-id src 'g)]
                              [pt (make-temp-id src 'pt)])
                         (values pt
                           (cons
                             `(cond_select ,pt ,test ,(car triv*) ,g)
                             (load-foreign-curve-point curve g #f instr*)))))])
               (let ([ignore (make-temp-id src 'ignore)])
                 (cons (if (or (eq? name 'secp256k1PointX) (eq? name 'secp256r1PointX))
                           `(into_coordinates ,(car var-name*) ,ignore ,pt)
                           `(into_coordinates ,ignore ,(car var-name*) ,pt))
                       instr*)))]
            [(curve25519PointX)
             (assert (= (length var-name*) 1))
             (let ([y (make-temp-id src 'ignore)])
               (cons `(into_coordinates ,(car var-name*) ,y ,(car triv*)) instr*))]
            [(curve25519PointY)
             (assert (= (length var-name*) 1))
             (let ([x (make-temp-id src 'ignore)])
               (cons `(into_coordinates ,x ,(car var-name*) ,(car triv*)) instr*))]
            [(sha512)
             (assert (= (length var-name*) 3))
             (let ([alignment* (arg->alignment arg* 0)]
                   [bytes (make-temp-id src 'bytes)])
               (let-values ([(alignment* triv* instr*)
                             (circuit-alignment-for src alignment* triv* instr*)])
                 (cons*
                   `(bytes_into_natives (,(reverse var-name*) ...) ,bytes)
                   `(sha512 ,bytes (,alignment* ...) ,triv* ...)
                   instr*)))]
            [(transientCommit)
             (assert (= (length var-name*) 1))
             ;; The last input needs to be moved first.  The transient_hash gate takes no
             ;; alignment but its inputs must be field values, therefore native values are
             ;; encoded first, as for the persistent_hash gate.
             (let ([var* (syntax-case triv* ()
                           [(a ... b) #'(b a ...)])]
                   [alignment* (append (arg->alignment arg* 1) (arg->alignment arg* 0))])
               (let-values ([(alignment* triv* instr*)
                             (circuit-alignment-for src alignment* var* instr*)])
                 (cons `(transient_hash ,(car var-name*) ,triv* ...) instr*)))]
            [(transientHash)
             (assert (= (length var-name*) 1))
             (let-values ([(alignment* triv* instr*)
                           (circuit-alignment-for src (arg->alignment arg* 0) triv* instr*)])
               (cons `(transient_hash ,(car var-name*) ,triv* ...) instr*))]
            [(upgradeFromTransient)
             (assert (= (length var-name*) 2))
             (cons*
               `(div_mod_power_of_two
                  ,(make-temp-id src 'tmp) ,(cadr var-name*) ,(car triv*) ,248)
               `(copy ,(car var-name*) ,0)
               instr*)]
            [else
              (fprintf (current-error-port) "unknown native: ~s\n" name)
              (assert not-implemented)]))))

    (define (declare-callable pelt)
      (nanopass-case (Lflattened Program-Element) pelt
        [(witness ,src ,function-name (,arg* ...) (ty (,alignment* ...)
                                                    (,primitive-type* ...)))
         (assert (not (hashtable-contains? callable-ht function-name)))
         (hashtable-set! callable-ht function-name (make-witness alignment* primitive-type*))]
        [(native ,src ,function-name ,native-entry (,arg* ...) (ty (,alignment* ...)
                                                                   (,primitive-type* ...)))
         (assert (not (hashtable-contains? callable-ht function-name)))
         (hashtable-set! callable-ht function-name
           (if (eq? (native-entry-class native-entry) 'witness)
               (make-witness alignment* primitive-type*)
               (make-native (id-sym function-name) arg*)))]
        [else (void)]))

    ;; ==== Impact Assembler ====
    (define (assert-byte n)
      (assert (and (fixnum? n) (fx<= 0 n #xff))))

    (define (assert-nibble n)
      (assert (and (fixnum? n) (fx<= 0 n #xf))))

    ;; Impact opcodes are one byte, sometimes with an operand encoded in the low nibble.  It's
    ;; convenient to combine high and low nibbles.
    (define (combine hi lo)
      (assert-nibble hi)
      (assert-nibble lo)
      (fxlogor (fxsll hi 4) lo))

    ;; Rather that threading a state through the assembler, we allow the assembly of an Impact
    ;; instruction to side-effect these parameters.
    (define zkir-instr* (make-parameter '()))
    (define multi-popeq-type* (make-parameter '()))
    (define result-var-name* (make-parameter '()))

    ;; Encode a VM operand, collecting codes in reverse.
    (define (assemble-operand-acc code* rand)
      ;; Encode a string in a field, return the immediate and the length of the UTF-8 encoding
      (define (domain-separator str)
        (let* ([bytes (string->utf8 str)]
               [length (bytevector-length bytes)]
               [field
                 ;; "Little-endian" encoding of the byte array into a field, assumed to fit.
                 (begin
                   (assert (<= length (field-bytes)))
                   (let loop ([i (1- length)] [acc 0])
                     (if (< i 0)
                         acc
                         (loop (1- i) (+ (* acc 256) (bytevector-u8-ref bytes i))))))])
          (values field length)))
      ;; Emit a ZKIR persistent_hash gate and accumulate the result operand encoding.
      (define (persistent-hash alignment* var* code*)
        (with-output-language (Lzkir Instruction)
          (let* ([bytes (make-temp-id default-src 'bytes)]
                 [hash0 (make-temp-id default-src 'hash)]
                 [hash1 (make-temp-id default-src 'hash)])
            (let-values ([(alignment* triv* instr*)
                          (circuit-alignment-for default-src alignment* var* (zkir-instr*))])
              (zkir-instr*
                (cons*
                  `(bytes_into_natives (,hash1 ,hash0) ,bytes)
                  `(persistent_hash ,bytes (,alignment* ...) ,triv* ...)
                  instr*)))
            ;; Note that the operand encoding (1 32 hash0 hash1) is reversed.
            (cons* hash1 hash0 32 1 code*))))
      ;; The number of zeros and alignment for the default value of an Lflattened type.
      (define (default-for type)
        (nanopass-case (Lflattened Type) type
          [(ty (,alignment* ...) (,primitive-type* ...))
           (let ([count (fold-left
                          (lambda (count atom)
                            (nanopass-case (Lflattened Alignment) atom
                              [(abytes ,nat) (+ count (ceiling (/ nat (field-bytes))))]
                              [else (1+ count)]))
                          0 alignment*)])
             (values count alignment*))]))

      ;; Operands can be one of:
      ;;   - zkir-val, typed Lzkir outputs consisting of a list of
      ;;     alignment atoms and a list of instruction outputs
      ;;   - integer literals
      ;;   - VMop, whose datatype definition is in vm.ss
      (cond
        [(zkir-val? rand)
         (let-values ([(alignment* var* instr*)
                       (circuit-alignment-for default-src
                         (zkir-val-alignment* rand)
                         (zkir-val-input* rand)
                         (zkir-instr*))])
           (zkir-instr* instr*)
           (append (reverse var*)
                   (reverse (map assemble-alignment-atom alignment*))
                   (cons (length alignment*) code*)))]
        [(not (VMop? rand)) (cons rand code*)]
        [else
          (VMop-case rand
            [(VMstack) (cons -1 code*)]
            [(VM+ x0 x1)
             (let ([op0 (assemble-operand x0)] [op1 (assemble-operand x1)])
               ;; Expects a pair of singleton immediates.
               (assert (and (null? (cdr op0)) (null? (cdr op1))))
               (assert (and (zkir-field-rep? (car op0)) (zkir-field-rep? (car op1))))
               (cons (+ (car op0) (car op1)) code*))]
            [(VMalign value bytes)
             (assert-byte bytes)
             ;; Encoding is length=1 bytes value (in reverse).
             (assemble-operand-acc (cons* bytes 1 code*) value)]
            [(VMaligned-concat x*)
             (let ([op* (maplr assemble-operand x*)])
               ;; Each element of op* consists of the length, and then a tail that needs to be
               ;; split into alignment* and var*.
               (let outer ([op* op*] [count 0] [alignment* '()] [var* '()])
                 (if (null? op*)
                     ;; Encoding in code* is in reversed order.
                     (append (reverse var*) alignment* (cons count code*))
                     (let ([len (caar op*)])
                       (assert (zkir-field-rep? len))
                       (let inner ([i len] [tail (cdar op*)] [alignment* alignment*])
                         (if (zero? i)
                             (outer (cdr op*) (+ count len) alignment* (append var* tail))
                             (inner (1- i) (cdr tail) (cons (car tail) alignment*))))))))]
            [(VMnull type)
             (let-values ([(count alignment*) (default-for type)])
               ;; Encoding in code* is in reversed order.
               (append (make-list count 0)
                 (map assemble-alignment-atom (reverse alignment*))
                 (cons (length alignment*) code*)))]
            [(VMvalue->int x)
             (let ([var* (zkir-val-input* x)])
               (assert (and (list? var*) (= 1 (length var*))))
               (cons (car var*) code*))]
            [(VMcoin-commit coin recipient)
             ;; A coin-commit operand is like a call to `coinCommitment` in the standard library.
             ;; It's implemented by generating the same ZKIR code that would be generated.
             (assert (and (zkir-val? coin) (zkir-val? recipient)))
             (with-output-language (Lzkir Instruction)
               (let ([rvar* (zkir-val-input* recipient)]
                     [data0 (make-temp-id default-src 'data)]
                     [data1 (make-temp-id default-src 'data)])
                 (zkir-instr*
                   (cons*
                     `(cond_select ,data1 ,(car rvar*)
                        ,(list-ref rvar* 2)
                        ,(list-ref rvar* 4))
                     `(cond_select ,data0 ,(car rvar*)
                        ,(list-ref rvar* 1)
                        ,(list-ref rvar* 3))
                     (zkir-instr*)))
                 (let-values ([(sep-val sep-length) (domain-separator "midnight:zswap-cc[v1]")])
                   (persistent-hash
                     (with-output-language (Lflattened Alignment)
                       (list `(abytes ,sep-length) `(abytes ,32) `(abytes ,32) `(abytes ,16)
                         `(abytes ,1) `(abytes ,32)))
                     (append (cons sep-val (zkir-val-input* coin)) (list (car rvar*) data0 data1))
                     code*))))]
            [(VMleaf-hash val)
             (let*-values
                 ([(val* alignment*)
                   ;; The operand is either a ZKIR instruction ouput or the default value of a
                   ;; type.
                   (cond
                     [(zkir-val? val)
                      (values (zkir-val-input* val) (zkir-val-alignment* val))]
                     [(VMop? val)
                      (VMop-case val
                        [(VMnull type)
                         (let-values ([(count alignment*) (default-for type)])
                           (values (make-list count 0) alignment*))]
                        [else (assert cannot-happen)])]
                     [else (assert cannot-happen)])])
               (let-values ([(sep-val sep-length) (domain-separator "mdn:lh")])
                 (persistent-hash
                   (with-output-language (Lflattened Alignment)
                     (cons `(abytes ,sep-length) alignment*))
                   (cons sep-val val*)
                   code*)))]
            [(VMstate-value-null) (cons 0 code*)]
            [(VMstate-value-cell val)
             (assemble-operand-acc (cons 1 code*) val)]
            [(VMstate-value-ADT val type)
             (or (nanopass-case (Lflattened Type) type
                   [(ty (,alignment* ...) ((tadt ,src ,adt-name ([,adt-formal* ,adt-arg*] ...) ,vm-expr (,adt-op* ...))))
                    (assemble-operand-acc code*
                      (expand-vm-expr src
                        (map cons adt-formal* adt-arg*)
                        (vm-expr-expr vm-expr)))]
                   [else #f])
                 (assemble-operand-acc (cons 1 code*) val))]
            [(VMstate-value-map key* val*)
             (fold-left assemble-operand-acc
               (fold-left assemble-operand-acc
                 (cons (combine (length key*) 2) code*)
                 key*)
               val*)]
            [(VMstate-value-merkle-tree nat key* val*)
             (fold-left assemble-operand-acc
               (fold-left assemble-operand-acc
                 ;; 4 | depth << 4 | length(key*) << 12
                 (cons (fxlogor 4 (fxsll nat 4) (fxsll (length key*) 12)) code*)
                 key*)
               val*)]
            [(VMstate-value-array val*)
             (fold-left assemble-operand-acc
               (cons (combine (length val*) 3) code*)
               val*)]
            [else
              (fprintf (current-error-port) "rand: ~s\n" rand)
              (assert not-implemented)])]))

    (define (assemble-operand rand)
      (reverse (assemble-operand-acc '() rand)))

    ;; The ZKIR representation of a Minokawa value.  It consists of a sequence of Lflattened
    ;; alignment atoms and a parallel sequence of Lzkir input operands (variables or immediates).
    (define-record-type zkir-val
      (nongenerative)
      (fields primitive-type* alignment* input*))

    ;; Encode a path.
    (define (assemble-path path)
      (reverse (fold-left assemble-operand-acc '() path)))

    ;; Map an Impact VM alignment to a ZKIR operand (which might be negative).
    (define (assemble-alignment-atom atom)
      (nanopass-case (Lflattened Alignment) atom
        [(abytes ,nat) nat]
        [(acompress) -1]
        [(afield) -2]
        [(aadt) -3]
        [(anative ,zkir-type)
         ;; These are handled specially because (1) they assemble into a sequence of alignment
         ;; atoms and (2) they need ZKIR instructions to be emitted.
         (assert cannot-happen)]))

    ;; Map an impact instruction to a list of ZKIR Impact operands.
    (define (assemble1 impact-instr test-val)
      (define (suppress? rand)
        (and (VMop? rand)
             (VMop-case rand [(VMsuppress) #t] [else #f])))
      ;; The arguments are an association list with string keys.
      (let ([rands (vminstr-arg* impact-instr)])
        (case (vminstr-op impact-instr)
          ;; lt --> 0x01
          [("lt") (list #x01)]

          ;; eq --> 0x02
          [("eq") (list #x02)]

          ;; type --> 0x03
          [("type") (list #x03)]

          ;; size --> 0x04
          [("size") (list #x04)]

          ;; neg --> 0x08
          [("neg") (list #x08)]

          ;; log/emit --> 0x09
          [("log") (list #x09)]

          ;; root --> 0x0a
          [("root") (list #x0a)]

          ;; pop --> 0x0b
          [("pop") (list #x0b)]

          ;; popeq  --> 0x0c result
          ;; popeqc --> 0x0d result
          [("popeq")
           ;; The head of `(multi-popeq-type*)` describes this `popeq`.
           (assert (not (null? (multi-popeq-type*))))
           (nanopass-case (Lflattened Type) (car (multi-popeq-type*))
             [(ty (,alignment* ...) (,primitive-type* ...))
              (let* ([len (length primitive-type*)]
                     [var-name* (list-head (result-var-name*) len)])
                (multi-popeq-type* (cdr (multi-popeq-type*)))
                (result-var-name* (list-tail (result-var-name*) len))
                ;; The public inputs are not yet bound in ZKIR.  Insert `public_input` instructions for
                ;; them.
                (for-each
                  (lambda (var-name primitive-type)
                    (zkir-instr*
                      (cons
                        (make-public-input test-val var-name (type->string primitive-type))
                        (zkir-instr*))))
                  var-name*
                  primitive-type*)
                (let-values ([(alignment* var-name* instr*)
                              (circuit-alignment-for default-src alignment* var-name* (zkir-instr*))])
                  (zkir-instr* instr*)
                  (cons*
                    (if (cdr (assoc "cached" rands)) #xd #xc)
                    (length alignment*)
                    (append (map assemble-alignment-atom alignment*) var-name*))))])]

          ;; addi --> 0x0e state
          [("addi")
           (cons #xe (assemble-operand (cdr (assoc "immediate" rands))))]

          ;; subi --> 0x0f state
          [("subi")
           (cons #xf (assemble-operand (cdr (assoc "immediate" rands))))]

          ;; push  --> 0x10 state
          ;; pushs --> 0x11 state
          [("push")
           (let ([code* (assemble-operand (cdr (assoc "value" rands)))])
             (cons (if (cdr (assoc "storage" rands)) #x11 #x10) code*))]

          ;; branch --> 0x12 u21
          [("branch")
           ;; TODO(kmillikin): Is skip guaranteed to be in range?
           (cons #x12 (assemble-operand (cdr (assoc "skip" rands))))]

          ;; jmp --> 0x13 u21
          [("jmp")
           ;; TODO(kmillikin): Is skip guaranteed to be in range?
           (cons #x13 (assemble-operand (cdr (assoc "skip" rands))))]

          ;; add --> 0x14
          [("add") (list #x14)]

          ;; concat  --> 0x16 u21
          ;; concatc --> 0x17 u21
          [("concat")
           ;; TODO(kmillikin): Is n guaranteed to be in range?
           (cons (if (cdr (assoc "cached" rands)) #x17 #x16)
             (assemble-operand (cdr (assoc "n" rands))))]

          ;; member --> 0x18
          [("member") (list #x18)]

          ;; rem  --> 0x19
          ;; remc --> 0x1a
          [("rem") (list (if (cdr (assoc "cached" rands)) #x1a #x19))]

          ;; dup n --> 0x3n
          [("dup") (list (combine #x3 (cdr (assoc "n" rands))))]

          ;; swap n --> 0x4n
          [("swap") (list (combine #x4 (cdr (assoc "n" rands))))]

          ;; idx path   --> 0x5n [path], where n is length(path)-1
          ;; idxc path  --> 0x6n [path]
          ;; idxp path  --> 0x7n [path]
          ;; idxpc path --> 0x8n [path]
          [("idx")
           (let ([hi (if (cdr (assoc "pushPath" rands))
                         (if (cdr (assoc "cached" rands)) #x8 #x7)
                         (if (cdr (assoc "cached" rands)) #x6 #x5))]
                 [path (cdr (assoc "path" rands))])
             (if (suppress? path)
                 '()
                 (begin
                   (assert (not (null? path)))
                   (cons (combine hi (1- (length path))) (assemble-path path)))))]

          ;; ins n  --> 0x9n
          ;; insc n --> 0xan
          [("ins")
           (let ([hi (if (cdr (assoc "cached" rands)) #xa #x9)]
                 [n (cdr (assoc "n" rands))])
             (if (suppress? n)
                 '()
                 (list (combine hi n))))]

          ;; ckpt --> 0xff
          [("ckpt") (list #xff)]

          [else
            (fprintf (current-error-port) "unimplemented in zkir-v3: ~s\n" impact-instr)
            (assert not-implemented)])))

    ;; We patch up popeq and popeqc instructions.
    (define (popeq? code*)
      (and (pair? code*)
           (zkir-field-rep? (car code*))
           (<= #xc (car code*) #xd)))

    (define (assemble test-val primitive-type* alignment* popeq-type* var-name* src path env vm-code instr*)
      (let ([result-type (with-output-language (Lflattened Type)
                           `(ty (,alignment* ...) (,primitive-type* ...)))])
        (parameterize ([zkir-instr* instr*]
                       [multi-popeq-type* (if (null? popeq-type*)
                                              (list result-type)
                                              popeq-type*)]
                       [result-var-name* var-name*])
          (let* ([code (expand-vm-code src path #f
                         (cons (cons 'result_type result-type) env)
                         (vm-code-code vm-code))]
                 [op** (maplr (lambda (c) (assemble1 c test-val)) code)])
            (assert (null? (result-var-name*)))
            (with-output-language (Lzkir Instruction)
              (fold-left
                (lambda (acc op*)
                  (if (null? op*)
                      acc
                      (cons `(impact ,test-val ,op* ...) acc)))
                (zkir-instr*)
                op**))))))

    ;; ==== The foreign fields and curves ====
    (define-record-type foreign-field
      (nongenerative)
      ;; `kind` is the string "Base" or "Scalar".
      (fields curve-name kind modulus low-limb-bits high-limb-bits))

    (define (foreign-field->compact-type-name f)
      (format "~a~a" (foreign-field-curve-name f) (foreign-field-kind f)))
    (define (foreign-field->zkir-type-name f)
      (format "~a<~a>" (foreign-field-kind f) (foreign-field-curve-name f)))

    (define-record-type foreign-curve
      (nongenerative)
      ;; `generator` is the pair `(x . y)` of affine coordinates.
      (fields name base-field scalar-field edwards? generator))

    (define (foreign-curve->compact-type-name c)
      (format "~aPoint" (foreign-curve-name c)))
    (define (foreign-curve->zkir-type-name c)
      (format "Point<~a>" (foreign-curve-name c)))

    (module (foreign-field-alist foreign-curve-alist)
      (define foreign-curves
        (let ([make-curve
                (lambda (name base-max scalar-max scalar-low-limb-bits scalar-high-limb-bits
                          edwards?
                          generator)
                  (let ([base (make-foreign-field name "Base" (1+ (base-max)) 192 64)]
                        [scalar (make-foreign-field name "Scalar" (1+ (scalar-max))
                                  scalar-low-limb-bits scalar-high-limb-bits)])
                    (make-foreign-curve name base scalar edwards? generator)))])
          (list
            (make-curve "Secp256k1" max-secp256k1-base max-secp256k1-scalar 192 64 #f
              (cons
                #x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798
                #x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8))
            (make-curve "Secp256r1" max-secp256r1-base max-secp256r1-scalar 192 64 #f
              (cons
                #x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296
                #x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5))
            (make-curve "Curve25519" max-curve25519-base max-curve25519-scalar 204 51 #t
              (cons
                #x216936d3cd6e53fec0a4e231fdd6dc5c692cc7609525a7b2c9562d608f25d51a
                #x6666666666666666666666666666666666666666666666666666666666666658)))))

      (define foreign-field-alist
        (fold-right (lambda (c alist)
                      (let ([base (foreign-curve-base-field c)]
                            [scalar (foreign-curve-scalar-field c)])
                        (cons*
                          (cons (foreign-field->compact-type-name base) base)
                          (cons (foreign-field->compact-type-name scalar) scalar)
                          alist)))
          '() foreign-curves))

      (define foreign-curve-alist
        (map (lambda (c) (cons (foreign-curve->compact-type-name c) c)) foreign-curves)))

    (define field-type->foreign-field
      (let ([lookup (lambda (name) (cdr (assert (assoc name foreign-field-alist))))])
        (lambda (ftype)
          (strict-nanopass-case (Lflattened Field-Type) ftype
            [(field-native) #f]
            [(field-base ,ctype)
             (strict-nanopass-case (Lflattened Curve-Type) ctype
               [(curve-curve25519) (lookup "Curve25519Base")]
               [(curve-jubjub) (assert cannot-happen)]
               [(curve-secp256k1) (lookup "Secp256k1Base")]
               [(curve-secp256r1) (lookup "Secp256r1Base")])]
            [(field-scalar ,ctype)
             (strict-nanopass-case (Lflattened Curve-Type) ctype
               [(curve-curve25519) (lookup "Curve25519Scalar")]
               [(curve-jubjub) #f]
               [(curve-secp256k1) (lookup "Secp256k1Scalar")]
               [(curve-secp256r1) (lookup "Secp256r1Scalar")])]))))

    ;; The ledger alignment of a foreign field value's encoding, low limb first.
    (define foreign-field-alignment
      (let ([bytes (lambda (bits) (quotient (+ bits 7) 8))])
        (lambda (field)
          (with-output-language (Lflattened Alignment)
            (list
              `(abytes ,(bytes (foreign-field-low-limb-bits field)))
              `(abytes ,(bytes (foreign-field-high-limb-bits field))))))))

    ;; The ledger alignment of a foreign curve point's encoding.  A Weierstrass point is encoded
    ;; as its coordinates and an identity flag, but an Edwards point as its coordinates alone.
    (define (foreign-curve-alignment curve)
      (let ([coordinate (foreign-field-alignment (foreign-curve-base-field curve))])
        (append
          coordinate
          coordinate
          (if (foreign-curve-edwards? curve)
              '()
              (with-output-language (Lflattened Alignment) (list `(afield)))))))

    ;; ==== Constants of the foreign fields and curves ====
    ;; A ZKIR immediate is a native field value, therefore a constant of a foreign field or curve
    ;; is loaded with `load_constant`, which takes the encoding of the value.

    ;; ZKIR encodes a foreign field value `x` as the low and high limbs of `x - 1`.
    (define (encode-foreign-field field x)
      (let-values ([(high low)
                    (div-and-mod (modulo (1- x) (foreign-field-modulus field))
                                 (expt 2 (foreign-field-low-limb-bits field)))])
        (list low high)))

    ;; Accumulate an instruction that loads the foreign field constant `x` reduced modulo the field
    ;; order.
    (define (load-foreign-field field var-name x instr*)
      (let ([x (modulo x (foreign-field-modulus field))])
        ;; Put the canonical (reduced) value in the hashtable.
        (hashtable-set! constant-ht var-name (cons field x))
        (with-output-language (Lzkir Instruction)
          (cons `(load_constant ,(foreign-field->zkir-type-name field) ,var-name
                   ,(encode-foreign-field field x) ...)
            instr*))))

    ;; Accumulate an instruction that loads the identity of a foreign curve, or its generator.
    ;; The identity of a Weierstrass curve is encoded at (0, 0) with its flag set, but the
    ;; identity of an Edwards curve is the point (0, 1).
    (define (load-foreign-curve-point curve var-name identity? instr*)
      (let* ([edwards? (foreign-curve-edwards? curve)]
             [coordinates (if identity?
                              (cons 0 (if edwards? 1 0))
                              (foreign-curve-generator curve))]
             [base (foreign-curve-base-field curve)])
        (with-output-language (Lzkir Instruction)
          (cons `(load_constant ,(foreign-curve->zkir-type-name curve) ,var-name
                   ,(append (encode-foreign-field base (car coordinates))
                            (encode-foreign-field base (cdr coordinates))
                            (if edwards?
                                '()
                                (list (if identity? 1 0))))
                   ...)
            instr*))))

    ;; ==== Per-circuit state ====
    (define default-src)

    ;; Accumulate a list of instructions to constrain an output index given an expected primitive
    ;; type.
    (define (emit-constraints-for var-name type instr*)
      (nanopass-case (Lflattened Primitive-Type) type
        [(topaque ,opaque-type) instr*]
        [(tfield ,ftype) instr*]
        [(tunsigned ,nat)
         (with-output-language (Lzkir Instruction)
           (cond
             [(zero? nat)
              (cons `(constrain_eq ,var-name ,0) instr*)]
             [(= 1 nat)
              (cons `(constrain_to_boolean ,var-name) instr*)]
             ;; nat is one less than a power of 2.
             [(zero? (bitwise-and nat (1+ nat)))
              (cons `(constrain_bits ,var-name ,(integer-length nat)) instr*)]
             [else
               ;; Compute the bits required to represent nat.  Plonk requires this to be a
               ;; multiple of two, so instead of ⌈log_2(nat + 1)⌉, we compute k = ⌈log_4(nat +
               ;; 1)⌉: the smallest exponent for which nat + 1 <= 4^k, and therefore nat <
               ;; 2^(2k) with 2k being guaranteed to be even.  Note that we need need nat + 1,
               ;; at nat itself is a valid assignment, and the final check is a less-than check.
               (let ([bits (* 2 (quotient (+ (integer-length (+ 1 nat)) 1) 2))]
                     [tmp (make-temp-id default-src 'tmp)])
                 (cons*
                   `(assert ,tmp)
                   `(less_than ,tmp ,var-name ,(1+ nat) ,bits)
                   instr*))]))]
        [(tpoint ,ctype) instr*]
        [(taccumulator) instr*]
        [else (assert cannot-happen)]))

    ;; Turn an Lflattened argument list into a list of names, a parallel list of types, and
    ;; conversion instructions.
    (define (unzip-arguments arg*)
      (if (null? arg*)
          (values '() '())
          (let-values ([(name* type*) (unzip-arguments (cdr arg*))])
            (nanopass-case (Lflattened Argument) (car arg*)
              [(argument (,var-name* ...) (ty (,alignment* ...) (,primitive-type* ...)))
               (values (append var-name* name*) (append primitive-type* type*))]))))

    (define (curve-type->string ctype)
      (strict-nanopass-case (Lflattened Curve-Type) ctype
        [(curve-curve25519) "Curve25519"]
        [(curve-jubjub) "Jubjub"]
        [(curve-secp256k1) "Secp256k1"]
        [(curve-secp256r1) "Secp256r1"]))

    (define (field-type->string ftype)
      (strict-nanopass-case (Lflattened Field-Type) ftype
        [(field-native) "Scalar<BLS12-381>"]
        [(field-base ,ctype)
         ;; Base<Jubjub> is not a ZKIR type, it's not produced by the compiler.
         (format "Base<~a>" (curve-type->string ctype))]
        [(field-scalar ,ctype) (format "Scalar<~a>" (curve-type->string ctype))]))

    (define (type->string primitive-type)
      (nanopass-case (Lflattened Primitive-Type) primitive-type
        [(tfield ,ftype) (field-type->string ftype)]
        [(tpoint ,ctype) (format "Point<~a>" (curve-type->string ctype))]
        [(taccumulator) "Accumulator"]
        [(tunsigned ,nat) "Scalar<BLS12-381>"]
        [(topaque ,opaque-type) "Scalar<BLS12-381>"]
        [else (assert cannot-happen)]))

    (define (zero-sized? primitive-type)
      (nanopass-case (Lflattened Primitive-Type) primitive-type
        [(tunsigned ,nat) (zero? nat)]
        [else #f]))

    ;; Guard the inputs by `test`: when test may be false, the inputs may have been computed by code
    ;; that was not executed off circuit.  Select 0 for them instead.
    (define (guard-inputs src test triv* instr*)
      (if (eqv? test 1)
          (values triv* instr*)
          (let ([var* (maplr (lambda (triv) (make-temp-id src 'inp)) triv*)])
            (values var*
              (with-output-language (Lzkir Instruction)
                (fold-left
                  (lambda (instr* var triv) (cons `(cond_select ,var ,test ,triv 0) instr*))
                  instr* var* triv*))))))
    )

  (Program : Program (ir) -> Program ()
    [(program ,src ((,export-name* ,name*) ...) ,pelt* ...)
     ;; The mapping from input language circuit names to exported names is one to many, the same
     ;; circuit can be exported under different names.  Build a hashtable from circuit name to
     ;; exported names.
     (for-each (lambda (export-name name)
                 (hashtable-set! export-ht name
                   (cons export-name (hashtable-ref export-ht name '()))))
       export-name* name*)

     ;; Process witness and native declarations in a separate pass over the program elements
     ;; because we don't assume that they precede their uses (that's not enforced by the syntax).
     (for-each declare-callable pelt*)
     
     ;; TODO(kmillikin): this will compile exported pure circuits.  If there is no difference in
     ;; error behavior, we could consider skipping them here or even eliminating them earlier.
     `(program ,src
        ,(fold-right
           (lambda (pelt cdefn*)
             (if (exported-circuit? pelt)
                 (cons (Circuit-Definition pelt) cdefn*)
                 cdefn*))
           '() pelt*) ...)])

  (Circuit-Definition : Circuit-Definition (ir) -> Circuit-Definition ()
    [(circuit ,src ,function-name (,arg* ...) (ty (,alignment* ...) (,primitive-type* ...))
       ,stmt* ... (,triv* ...))
     ;; - Replace the internal name with the exported ones
     ;; - Insert type constraints for inputs
     ;; - Translate the statements in the body
     ;; - Emit an (output ...) terminator with the result trivs as operands.
     (fluid-let ([default-src src] [arg-widths (make-eq-hashtable)]
                 [digest-limbs (make-eq-hashtable)]
                 [byte-refs (make-eq-hashtable)] [projections (make-eq-hashtable)] [sliced? #f])
       (let-values ([(var-name* arg-type*) (unzip-arguments arg*)])
         (for-each record-arg! var-name* arg-type*)
         (let* ([constraint*
                  (fold-left (lambda (constraint* var-name type)
                               (emit-constraints-for var-name type constraint*))
                    '() var-name* arg-type*)]
                [instr*
                  (fold-left (lambda (instr* stmt) (Statement stmt instr*))
                    constraint* stmt*)])
           (let ([body
                   (if (null? triv*)
                       instr*
                       (cons
                         (with-output-language (Lzkir Instruction)
                           `(output ,triv* ...))
                         instr*))])
             `(circuit ,src (,(hashtable-ref export-ht function-name '()) ...)
                ((,var-name* ,(map type->string arg-type*)) ...)
                (,(map type->string primitive-type*) ...)
                ,(merge-accumulates (finish-body body)) ...)))))])

  (Statement : Statement (ir instr*) -> * (instr*)
    [(= ,test (,var-name* ...) (call ,src ,function-name ,triv* ...))
     (let ([code-generator (hashtable-ref callable-ht function-name #f)])
       (assert code-generator)
       (code-generator var-name* src test triv* instr*))]
    [(= ,test (,var-name* ...) (contract-call ,src ,elt-name ((,recv* ...) ,primitive-type) ,triv* ...))
     (nanopass-case (Lflattened Primitive-Type) primitive-type
       [(tcontract ,contract-name (,elt-name* ,pure-dcl* (,type** ...) ,type*) ...)
        (let loop ([elt-name* elt-name*] [type** type**] [type* type*])
          (cond
            [(null? elt-name*)
             (internal-errorf 'reduce-to-zkir
               "contract-call references unknown circuit ~s on contract ~s"
               elt-name contract-name)]
            [(eq? (car elt-name*) elt-name)
             (let ([callee-arg-type* (car type**)])
               (let ([callee-input-primitive-type*
                      (apply append
                        (map (lambda (arg-ty)
                               (nanopass-case (Lflattened Type) arg-ty
                                 [(ty (,alignment* ...) (,primitive-type* ...))
                                  primitive-type*]))
                             callee-arg-type*))])
                 (unless (fx= (length callee-input-primitive-type*) (length triv*))
                   (internal-errorf 'reduce-to-zkir
                     "contract-call argument arity mismatch for ~s.~s: ~s expected, ~s actual"
                     contract-name elt-name
                     (length callee-input-primitive-type*) (length triv*)))
                 (nanopass-case (Lflattened Type) (car type*)
                   [(ty (,alignment* ...) (,primitive-type* ...))
                    (unless (fx= (length primitive-type*) (length var-name*))
                      (internal-errorf 'reduce-to-zkir
                        "contract-call result arity mismatch for ~s.~s: ~s expected, ~s var-names"
                        contract-name elt-name
                        (length primitive-type*) (length var-name*)))
                    ;; The `desugar-contract-calls` circuit pass has already rewritten this
                    ;; cross-contract call into an extended contract-call whose result
                    ;; vector carries cc-rand as an extra witnessed value, plus an explicit
                    ;; transientCommit `call` and a kernel.claimContractCall
                    ;; `public-ledger`. So all that remains here is to witness the
                    ;; (extended) result vector — the transient hash and the claim are
                    ;; lowered by the generic call / public-ledger handlers.
                    ((make-witness alignment* primitive-type*) var-name* src test triv* instr*)])))]
            [else (loop (cdr elt-name*) (cdr type**) (cdr type*))]))]
       [else
        (internal-errorf 'reduce-to-zkir
          "contract-call primitive-type is not a tcontract")])]
    [(= ,test (,var-name* ...) (serialize ,src ,version ,len ,type ,triv* ...))
     (with-output-language (Lzkir Instruction)
       (nanopass-case (Lflattened Type) type
         [(ty (,alignment* ...) (,primitive-type* ...))
          ;; The version bytes, if any, are the first part.
          (let-values ([(size part* instr*)
                        (if (not version)
                            (values 0 '() instr*)
                            (let ([part (make-temp-id src 'version)])
                              (values 2 (list part)
                                (cons `(bytes_from_natives ,part 2
                                         ,(+ (bytevector-u8-ref version 0)
                                            (* 256 (bytevector-u8-ref version 1))))
                                  instr*))))])
            ;; Walk the alignment atoms and the inputs `triv*` in parallel to build serialized parts.
            (let loop ([alignment* alignment*] [primitive-type* primitive-type*] [triv* triv*]
                       [size size] [part* part*] [instr* instr*])
              (if (null? alignment*)
                  (begin
                    (assert (null? triv*))
                    ;; Padded with zeros out to `len`.
                    (let-values ([(part* instr*)
                                  (if (eqv? size len)
                                      (values part* instr*)
                                      (let ([padding (make-temp-id src 'padding)]
                                            [n (- len size)])
                                        (values
                                          (cons padding part*)
                                          (cons `(bytes_from_natives ,padding ,n
                                                   ,(make-list (ceiling (/ n (field-bytes))) 0) ...)
                                            instr*))))])
                      (cond
                        [(null? part*) instr*]
                        [(null? (cdr part*))
                         (cons `(bytes_into_natives (,(reverse var-name*) ...) ,(car part*)) instr*)]
                        [else
                          (let ([bytes (make-temp-id src 'bytes)])
                            (cons*
                              `(bytes_into_natives (,(reverse var-name*) ...) ,bytes)
                              `(concat ,bytes ,(reverse part*) ...)
                              instr*))])))
                  (let ([part (make-temp-id src 'part)])
                    (nanopass-case (Lflattened Alignment) (car alignment*)
                      [(afield)
                       (loop (cdr alignment*) (cdr primitive-type*) (cdr triv*)
                         (+ size 32)
                         (cons part part*)
                         (cons `(to_bytes ,part ,(car triv*)) instr*))]
                      [(anative ,zkir-type)
                       (guard (not (member zkir-type '("JubjubPoint" "Secp256k1Point" "Secp256r1Point" "Curve25519Point"))))
                       ;; JubjubScalar and foreign field types.
                       (loop (cdr alignment*) (cdr primitive-type*) (cdr triv*)
                         (+ size 32)
                         (cons part part*)
                         (cons `(to_bytes ,part ,(car triv*)) instr*))]
                      [(abytes ,nat)
                       (cond
                         [(zero? nat)
                          ;; Bytes<0> has no inputs.
                          (loop (cdr alignment*) primitive-type* triv* size part* instr*)]
                         [(zero-sized? (car primitive-type*))
                          ;; In format 0.0 Uint<0..1> and single-element enumerations take no bytes.
                          (loop (cdr alignment*) (cdr primitive-type*) (cdr triv*) size part* instr*)]
                         [else
                           (let ([n (ceiling (/ nat (field-bytes)))])
                             ;; bytes_from_natives can fail for invalid inputs.
                             (let-values ([(inp* instr*) (guard-inputs src test (list-head triv* n) instr*)])
                               (loop (cdr alignment*) (list-tail primitive-type* n) (list-tail triv* n)
                                 (+ size nat)
                                 (cons part part*)
                                 ;; Reverse because `flatten-datatypes` and ZKIR use opposite chunk orders.
                                 (cons `(bytes_from_natives ,part ,nat ,(reverse inp*) ...) instr*))))])]
                      [else (assert cannot-happen)])))))]))]
    [(= ,test (,var-name* ...) (deserialize ,src ,version ,len ,type ,triv* ...))
     (with-output-language (Lzkir Instruction)
       (nanopass-case (Lflattened Type) type
         [(ty (,alignment* ...) (,primitive-type* ...))
          (let* ([bytes (make-temp-id src 'bytes)]
                 [part (make-temp-id src 'part)]
                 [actual (make-temp-id src 'version)]
                 [expected (+ (bytevector-u8-ref version 0) (* 256 (bytevector-u8-ref version 1)))]
                 ;; Convert the inputs to a ZKIR byte string.  When test is false, the inputs may
                 ;; have been computed by code that is not executed, so they may be out of range for
                 ;; bytes_from_natives or encode an invalid value.  Guarding them makes the byte
                 ;; string all zeros, which is a valid encoding of every type in format 0.0.
                 [instr*
                   (let-values ([(triv* instr*) (guard-inputs src test triv* instr*)])
                     (append
                       ;; Check the version bytes, guarded by test.
                       (if (eqv? test 1)
                           (list `(constrain_eq ,actual ,expected))
                           (let ([v (make-temp-id src 'version)])
                             (list `(constrain_eq ,v ,expected)
                                   `(cond_select ,v ,test ,actual ,expected))))
                       (list
                         `(bytes_into_natives (,actual) ,part)
                         `(slice ,part ,bytes 0 2)
                         ;; Reverse because `flatten-datatypes` and ZKIR use opposite chunk orders.
                         `(bytes_from_natives ,bytes ,len ,(reverse triv*) ...))
                       instr*))])
            ;; Walk the alignment atoms and the outputs `var-name*` in parallel to decode each part.
            (let loop ([alignment* alignment*] [primitive-type* primitive-type*] [var-name* var-name*]
                       [offset 2] [instr* instr*])
              (if (null? alignment*)
                  (begin (assert (null? var-name*)) instr*)
                  (let ([part (make-temp-id src 'part)])
                    (nanopass-case (Lflattened Alignment) (car alignment*)
                      [(afield)
                       ;; Format 0.0 rejects integers not less than the field order, which
                       ;; reconstitute_field enforces.
                       (let ([lo (make-temp-id src 'lo)] [hi (make-temp-id src 'hi)])
                         (loop (cdr alignment*) (cdr primitive-type*) (cdr var-name*) (+ offset 32)
                           (cons*
                             `(reconstitute_field ,(car var-name*) ,hi ,lo ,(* 8 (field-bytes)))
                             `(bytes_into_natives (,lo ,hi) ,part)
                             `(slice ,part ,bytes ,offset 32)
                             instr*)))]
                      [(anative ,zkir-type)
                       (guard (not (member zkir-type '("JubjubPoint" "Secp256k1Point" "Secp256r1Point" "Curve25519Point"))))
                       ;; JubjubScalar and the foreign field types: reduced modulo the field order.
                       (loop (cdr alignment*) (cdr primitive-type*) (cdr var-name*) (+ offset 32)
                         (cons*
                           `(from_bytes ,(type->string (car primitive-type*)) ,(car var-name*) ,part)
                           `(slice ,part ,bytes ,offset 32)
                           instr*))]
                      [(abytes ,nat)
                       (cond
                         [(zero? nat)
                          ;; Bytes<0>: no outputs.
                          (loop (cdr alignment*) primitive-type* var-name* offset instr*)]
                         [(zero-sized? (car primitive-type*))
                          ;; Format 0.0: Uint<0..1> and single-element enumerations take no bytes.
                          (loop (cdr alignment*) (cdr primitive-type*) (cdr var-name*) offset
                            (cons `(copy ,(car var-name*) 0) instr*))]
                         [else
                           (let* ([n (ceiling (/ nat (field-bytes)))]
                                  [out* (list-head var-name* n)])
                             (loop (cdr alignment*) (list-tail primitive-type* n) (list-tail var-name* n)
                               (+ offset nat)
                               (let ([instr* (cons*
                                               `(bytes_into_natives (,(reverse out*) ...) ,part)
                                               `(slice ,part ,bytes ,offset ,nat)
                                               instr*)])
                                 ;; A Boolean, Uint or enumeration whose maximum is below 256^nat
                                 ;; needs a range check; bytes_into_natives already bounds the rest.
                                 (if (and (eqv? n 1)
                                          (nanopass-case (Lflattened Primitive-Type) (car primitive-type*)
                                            [(tunsigned ,nat^) (< nat^ (- (expt 256 nat) 1))]
                                            [else #f]))
                                     (emit-constraints-for (car out*) (car primitive-type*) instr*)
                                     instr*))))])]
                      [else (assert cannot-happen)])))))]))]
    [(= ,test () (emit ,src ,event-version ,event-tag ,len ,triv* ... ,vm-code))
     (let* ([payload-primitive-type*
              (map (lambda (_)
                     (with-output-language (Lflattened Primitive-Type)
                       `(tfield (field-native))))
                   triv*)]
            [payload-alignment*
              (with-output-language (Lflattened Alignment)
                (list `(abytes ,len)))]
            [env (list (cons 'emit-version event-version)
                       (cons 'emit-tag     event-tag)
                       (cons 'emit-payload (make-zkir-val payload-primitive-type* payload-alignment* triv*)))])
       (assemble test '() '() '() '() src '() env vm-code instr*))]
    [(= ,test (,var-name) (default ,zkir-type))
     (with-output-language (Lzkir Instruction)
       (cond
         [(string=? zkir-type "JubjubPoint") (cons `(from_coordinates ,var-name 0 1) instr*)]
         [(assoc zkir-type foreign-field-alist) =>
          (lambda (entry) (load-foreign-field (cdr entry) var-name 0 instr*))]
         [(assoc zkir-type foreign-curve-alist) =>
          (lambda (entry) (load-foreign-curve-point (cdr entry) var-name #t instr*))]
         [else (assert cannot-happen)]))]
    [(= ,test (,var-name0 ,var-name1) (field->bytes ,src ,len ,ftype ,triv))
     (with-output-language (Lzkir Instruction)
       ;; Handle a 24-byte low / 8-byte high field encoding.
       (define (handle-bytes32-field)
         (let ([tmp (make-temp-id src 'tmp)])
           (cons*
             `(bytes_into_natives (,var-name1 ,var-name0) ,tmp)
             `(to_bytes ,tmp ,triv)
             instr*)))
       (strict-nanopass-case (Lflattened Field-Type) ftype
         [(field-native)
          ;; TODO(kmillikin): this needs to respect test because `constrain_bits` can fail.
          ;; NB: missing-guard-workarounds now implements a workaround that ensures
          ;; field->bytes receives a large enough length that it won't produce
          ;; constrain_bits when the test might be false
          (if (<= len (field-bytes))
              (cons*
                `(constrain_bits ,var-name1 ,(* len 8))
                `(copy ,var-name1 ,triv)
                instr*)
              (cons `(div_mod_power_of_two ,var-name0 ,var-name1 ,triv ,(* (field-bytes) 8))
                instr*))]
         [(field-base ,ctype)
          (strict-nanopass-case (Lflattened Curve-Type) ctype
            [(curve-curve25519) (handle-bytes32-field)]
            [(curve-jubjub) (assert cannot-happen)]
            [(curve-secp256k1) (handle-bytes32-field)]
            [(curve-secp256r1) (handle-bytes32-field)])]
         [(field-scalar ,ctype)
          (strict-nanopass-case (Lflattened Curve-Type) ctype
            [(curve-curve25519) (handle-bytes32-field)]
            [(curve-jubjub) (handle-bytes32-field)]
            [(curve-secp256k1) (handle-bytes32-field)]
            [(curve-secp256r1) (handle-bytes32-field)])]))]
    [(= ,test (,var-name0 ,var-name1) (div-mod-power-of-two ,triv ,bits))
     (with-output-language (Lzkir Instruction)
       (cons
         `(div_mod_power_of_two ,var-name0 ,var-name1 ,triv ,bits)
         instr*))]
    [(= ,test (,var-name* ...) (bytes->vector ,triv))
     (assert (not (null? var-name*)))
     (with-output-language (Lzkir Instruction)
       (let loop ([var-name* var-name*] [var triv] [instr* instr*])
         (if (null? (cdr var-name*))
             (cons `(copy ,(car var-name*) ,var) instr*)
             (let ([quo (make-temp-id default-src 'quo)])
               (loop (cdr var-name*) quo
                 (cons `(div_mod_power_of_two ,quo ,(car var-name*) ,var ,8) instr*))))))]
    [(= ,test (,var-name* ...) (public-ledger ,src ,ledger-field-name ,sugar? (,path-elt* ...)
                           ,src^ ,adt-op ,triv* ...))
     (nanopass-case (Lflattened ADT-Op) adt-op
       [(,ledger-op ,op-class (,adt-name (,adt-formal* ,adt-arg*) ...) (,ledger-op-formal* ...)
          (,type* ...) (ty (,alignment* ...) (,primitive-type* ...)) ((,popeq-name* ,popeq-type*) ...)
          ,vm-code)
        (let (;; Expansion of the Impact code needs an environment mapping the formals to their
              ;; values.  The arguments triv* are flat but they need to be nested according to the
              ;; structure of type*.
              [env
                ;; Walk in lockstep down type* and formal*, peeling off triv*s.
                (let outer ([type* type*] [formal* ledger-op-formal*] [triv* triv*]
                            ;; Start with an environment that has the ADT formals and the `results`
                            ;; declaration.
                            [env (append (map cons popeq-name* popeq-type*)
                                         (map cons adt-formal* adt-arg*))])
                  (if (null? type*)
                      (begin
                        (assert (and (null? formal*) (null? triv*)))
                        env)
                      (nanopass-case (Lflattened Type) (car type*)
                        ;; primitive-type* tells us how many triv*s to peel off.
                        [(ty (,alignment* ...) (,primitive-type* ...))
                         (let-values
                             ([(var* triv*)
                               (let inner ([pt* primitive-type*] [triv* triv*] [var* '()])
                                 (if (null? pt*)
                                     (values (reverse var*) triv*)
                                     (inner (cdr pt*) (cdr triv*) (cons (car triv*) var*))))])
                           ;; Pair the alignment* atoms with the triv*s, bind to the formal,
                           ;; and loop.
                           (outer (cdr type*) (cdr formal*) triv*
                             (cons (cons (car formal*)
                                     (make-zkir-val primitive-type* alignment* var*))
                               env)))])))])
          (assemble test primitive-type* alignment* popeq-type* var-name* src
            (map Path-Element path-elt*)
            env
            vm-code
            instr*))])]
    ;; prepare_verification and its inner_proof take the statement's test as guard; the
    ;; proof triv is TypeScript's and has no use in the circuit.  An accumulator among
    ;; the public inputs is encoded in place and accumulated into the result.
    [(= ,test ,var-name (prepare-verification ,src ,vk ,triv ,pubin* ...))
     (let ([proof (make-temp-id src 'proof)])
       (with-output-language (Lzkir Instruction)
         (let loop ([pubin* pubin*] [rinput* '()] [acc* '()] [instr* instr*])
           (if (null? pubin*)
               (let ([input* (reverse rinput*)])
                 (if (null? acc*)
                     (cons*
                       `(prepare_verification ,var-name ,vk ,test ,proof ,input* ...)
                       `(inner_proof ,proof ,test)
                       instr*)
                     (let ([acc (make-temp-id src 'acc)])
                       (cons*
                         `(accumulate ,var-name ,acc ,(reverse acc*) ...)
                         `(prepare_verification ,acc ,vk ,test ,proof ,input* ...)
                         `(inner_proof ,proof ,test)
                         instr*))))
               (nanopass-case (Lflattened Public-Input) (car pubin*)
                 [(pi-fields ,triv* ...)
                  (loop (cdr pubin*) (append (reverse triv*) rinput*) acc* instr*)]
                 [(pi-accumulator ,triv)
                  (let ([enc* (map (lambda (i) (make-temp-id src 'carried)) (iota accumulator-encoding-length))])
                    (loop (cdr pubin*)
                          (append (reverse enc*) rinput*)
                          (cons triv acc*)
                          (cons `(encode (,enc* ...) ,triv) instr*)))])))))]
    [(= ,test ,var-name ,single)
     (Single single test var-name instr*)]
    [(assert ,src ,test ,mesg)
     (with-output-language (Lzkir Instruction)
       (cons `(assert ,test) instr*))]
    [else
      (fprintf (current-error-port) "unimplemented: ~s\n" (unparse-Lflattened ir))
      (assert cannot-happen)])

  (Single : Single (ir test var-name instr*) -> * (instr*)
    [(+ ,primitive-type ,triv0 ,triv1)
     (with-output-language (Lzkir Instruction)
       (cons `(add ,var-name ,triv0 ,triv1) instr*))]
    [(- ,primitive-type ,triv0 ,triv1)
     (with-output-language (Lzkir Instruction)
       (let ([neg (make-temp-id default-src 'neg)])
         (cons*
           `(add ,var-name ,triv0 ,neg)
           `(neg ,neg ,triv1)
           instr*)))]
    [(* ,primitive-type ,triv0 ,triv1)
     (with-output-language (Lzkir Instruction)
       (cons `(mul ,var-name ,triv0 ,triv1) instr*))]
    [(< ,bits ,triv0 ,triv1)
     (with-output-language (Lzkir Instruction)
       (cons `(less_than ,var-name ,triv0 ,triv1 ,bits) instr*))]
    [(== ,triv0 ,triv1)
     (with-output-language (Lzkir Instruction)
       (cons `(test_eq ,var-name ,triv0 ,triv1) instr*))]
    [(select ,triv0 ,triv1 ,triv2)
     (with-output-language (Lzkir Instruction)
       (cons `(cond_select ,var-name ,triv0 ,triv1 ,triv2) instr*))]
    [(bytes-ref ,triv ,nat)
     (with-output-language (Lzkir Instruction)
       (let* ([quo (make-temp-id default-src 'quo)]
              [ig0 (make-temp-id default-src 'ignore)]
              [ig1 (make-temp-id default-src 'ignore)]
              [shift `(div_mod_power_of_two ,quo ,ig0 ,triv ,(* nat 8))]
              [extract `(div_mod_power_of_two ,ig1 ,var-name ,quo ,8)])
         (let ([ref (and (eqv? test 1) (byte-origin triv nat))])
           (when ref
             (hashtable-set! byte-refs var-name ref)
             (hashtable-set! projections shift (list var-name))
             (hashtable-set! projections extract (list var-name))))
         (cons* extract shift instr*)))]
    [(bytes->field ,src ,ftype ,len ,triv* ...)
     (with-output-language (Lzkir Instruction)
       ;; Handle a Bytes<32> field.  The bytes are little-endian in two chunks, the high one
       ;; first, and `from_bytes` reduces them modulo the field order.
       (define (handle-bytes32-field)
         (assert (= (length triv*) 2))
         (cond
           [(and (andmap field? triv*) (field-type->foreign-field ftype)) =>
            (lambda (field)
              (load-foreign-field field var-name
                (+ (cadr triv*) (* (car triv*) (expt 256 (field-bytes))))
                instr*))]
           [else
             (let ([tmp (make-temp-id src 'tmp)])
               (cons*
                 `(from_bytes ,(field-type->string ftype) ,var-name ,tmp)
                 `(bytes_from_natives ,tmp 32 ,(cadr triv*) ,(car triv*))
                 instr*))]))
       (strict-nanopass-case (Lflattened Field-Type) ftype
         [(field-native)
          ;; TODO(kmillikin): This should respect test and be conditional in the ZKIR output.
          ;; NB: missing-guard-workarounds now implements a workaround that ensures
          ;; bytes->field receives inputs that can't cause reconstitute_field
          ;; to fail when test turns out to be false

          ;; flatten-datatype takes care of this case.
          (assert (> len (field-bytes)))
          (cons
            `(reconstitute_field ,var-name ,(car triv*) ,(cadr triv*) ,(* 8 (field-bytes)))
            instr*)]
         [(field-base ,ctype)
          (strict-nanopass-case (Lflattened Curve-Type) ctype
            [(curve-curve25519) (handle-bytes32-field)]
            [(curve-jubjub) (assert cannot-happen)]
            [(curve-secp256k1) (handle-bytes32-field)]
            [(curve-secp256r1) (handle-bytes32-field)])]
         [(field-scalar ,ctype)
          (strict-nanopass-case (Lflattened Curve-Type) ctype
            [(curve-curve25519)
             (cond
               [(eqv? len 32) (handle-bytes32-field)]
               [(eqv? len 64)
                (assert (= (length triv*) 3))
                (let ([tmp (make-temp-id src 'tmp)])
                  (cons*
                    `(from_bytes ,(field-type->string ftype) ,var-name ,tmp)
                    `(bytes_from_natives ,tmp 64 ,(reverse triv*) ...)
                    instr*))]
               [else (assert cannot-happen)])]
            [(curve-jubjub) (handle-bytes32-field)]
            [(curve-secp256k1) (handle-bytes32-field)]
            [(curve-secp256r1) (handle-bytes32-field)])]))]
    [(vector->bytes ,triv ,triv* ...)
     (with-output-language (Lzkir Instruction)
       (cond
         [(null? triv*) (cons `(copy ,var-name ,triv) instr*)]
         [(and (eqv? test 1) (byte-slice triv triv*)) =>
          (lambda (cut)
            (let* ([start (car cut)] [limbs (cdr cut)]
                   [n (apply + (map arg-width limbs))]
                   ;; A digest already names a byte vector. Only arguments need unpacking.
                   [bytes (if (zero? n) (car limbs) (make-temp-id default-src 'bytes))]
                   [part (make-temp-id default-src 'part)])
              (set! sliced? #t)
              (cons*
                `(bytes_into_natives (,var-name) ,part)
                `(slice ,part ,bytes ,start ,(1+ (length triv*)))
                (if (zero? n)
                    instr*
                    (cons `(bytes_from_natives ,bytes ,n ,limbs ...) instr*)))))]
         [else
           (let recur ([result var-name] [current triv] [triv+ triv*] [instr* instr*])
             (let-values ([(div instr*)
                           (if (null? (cdr triv+))
                               (values (car triv+) instr*)
                               (let ([div (make-temp-id default-src 'div)])
                                 (values div (recur div (car triv+) (cdr triv+) instr*))))])
                 ; TODO: use of reconstitute_field should be conditioned on test
                 ; NB: missing-guard-workarounds now implements a workaround that ensures
                 ; vector->bytes gets valid inputs when test turns out to be false
                 (cons `(reconstitute_field ,result ,div ,current ,8) instr*)))]))]
    [(cast-to-field ,ftype ,primitive-type ,triv)
     ;; The types are distinct, which means that the source for a Scalar<Jubjub> target must be
     ;; Scalar<BLS12-381> (Compact `Field` or `Uint` types) and the source for a Scalar<BLS12-381>
     ;; target must be Scalar<Jubjub> (`Uint` sources are `safe-cast`s).
     (with-output-language (Lzkir Instruction)
       (cons (nanopass-case (Lflattened Field-Type) ftype
               [(field-native) `(encode (,var-name) ,triv)]
               [(field-scalar (curve-jubjub)) `(jubjub_scalar_from_native ,var-name ,triv)])
         instr*))]
    [(cast-from-field ,src ,safe ,nat ,ftype ,triv)
     ;; TODO(kmillikin): This needs to be conditional on test.
     ;; NB: missing-guard-workarounds now implements a workaround that ensures
     ;; cast-from-field's safe flag is #t whenever the test might be false.
     (let ([instr* (cons (with-output-language (Lzkir Instruction)
                           (nanopass-case (Lflattened Field-Type) ftype
                             [(field-native)
                              ;; TODO(kmillikin): The `copy` here is unnecessary.  Remove it.
                              `(copy ,var-name ,triv)]
                             [(field-scalar (curve-jubjub))
                              `(encode (,var-name) ,triv)]))
                     instr*)])
       (if safe
           instr*
           (emit-constraints-for var-name
             (with-output-language (Lflattened Primitive-Type) `(tunsigned ,nat))
             instr*)))]
    [(downcast-unsigned ,src ,safe ,nat2 ,nat1 ,triv)
     ;; TODO(kmillikin): This needs to be conditional on test.
     ;; NB: missing-guard-workarounds now implements a workaround that ensures
     ;; downcast-unsigned's safe flag is #t whenever the test might be false.
     (with-output-language (Lzkir Instruction)
       ;; TODO(kmillikin): The `copy` here is unnecessary.  Remove it.
       (cons `(copy ,var-name ,triv)
         (if safe
             instr*
             (emit-constraints-for triv
               (with-output-language (Lflattened Primitive-Type) `(tunsigned ,nat1))
               instr*))))]
    [else
      (fprintf (current-error-port) "unimplemented: ~s\n" (unparse-Lflattened ir))
      (assert cannot-happen)])

  ;; Path elements are either literals or Lflattened typed sequences of triv values.  Represent
  ;; the latter by the pair of the sequence of alignments and the sequence of ZKIR outputs.
  (Path-Element : Path-Element (ir) -> * (operand)
    [,path-index (VMalign path-index 1)]  ; <-- length in bytes is 1
    [(,src ,type ,triv* ...)
     (nanopass-case (Lflattened Type) type
       [(ty (,alignment* ...) (,primitive-type* ...))
        (make-zkir-val primitive-type* alignment* triv*)])])
  )
