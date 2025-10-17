;; scholarship-fund
;; A scholarship fund where sponsors deposit STX, admin approves students and starts sessions, and approved students claim grants per session after start block.

;; Constants
(define-constant ERR-NOT-OWNER (err u100))
(define-constant ERR-NOT-APPROVED (err u101))
(define-constant ERR-INSUFFICIENT-BALANCE (err u102))
(define-constant ERR-SESSION-NOT-STARTED (err u103))
(define-constant ERR-ALREADY-CLAIMED (err u104))
(define-constant ERR-INVALID-SESSION (err u105))
(define-constant ERR-TRANSFER-FAILED (err u106))
(define-constant ERR-INVALID-START-HEIGHT (err u108))
(define-constant ERR-INVALID-AMOUNT (err u109))

;; Data Variables
(define-data-var owner principal tx-sender)
(define-data-var next-session-id uint u1) ;; Starts at 1
(define-data-var total-deposits uint u0)
(define-data-var total-grants-disbursed uint u0)

;; Data Maps
(define-map approved-students principal {amount-per-session: uint})
(define-map sessions uint {start-height: uint})
(define-map claims {student: principal, session: uint} bool) ;; Tracks if claimed for a session

;; Private Functions
(define-private (is-owner)
  (is-eq tx-sender (var-get owner))
)

;; Public Functions
(define-public (deposit (amount uint))
  (begin
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
    (var-set total-deposits (+ (var-get total-deposits) amount))
    (print {event: "deposit", sender: tx-sender, amount: amount})
    (ok true)
  )
)

(define-public (approve-student (student principal) (amount-per-session uint))
  (begin
    (asserts! (is-owner) ERR-NOT-OWNER)
    (asserts! (> amount-per-session u0) ERR-INVALID-AMOUNT)
    (map-set approved-students student {amount-per-session: amount-per-session})
    (print {event: "approve-student", student: student, amount-per-session: amount-per-session})
    (ok true)
  )
)

(define-public (revoke-student (student principal))
  (begin
    (asserts! (is-owner) ERR-NOT-OWNER)
    (map-delete approved-students student)
    (print {event: "revoke-student", student: student})
    (ok true)
  )
)

(define-public (start-new-session (start-height uint))
  (let ((session-id (var-get next-session-id)))
    (begin
      (asserts! (is-owner) ERR-NOT-OWNER)
      (asserts! (> start-height stacks-block-height) ERR-INVALID-START-HEIGHT)
      (map-set sessions session-id {start-height: start-height})
      (var-set next-session-id (+ session-id u1))
      (print {event: "start-session", session-id: session-id, start-height: start-height})
      (ok session-id)
    )
  )
)

(define-public (claim-grant (session-id uint))
  (let (
    (student tx-sender)
    (student-info (unwrap! (map-get? approved-students student) ERR-NOT-APPROVED))
    (session-info (unwrap! (map-get? sessions session-id) ERR-INVALID-SESSION))
    (amount (get amount-per-session student-info))
    (start-height (get start-height session-info))
  )
    (begin
      (asserts! (>= stacks-block-height start-height) ERR-SESSION-NOT-STARTED)
      (asserts! (not (has-claimed student session-id)) ERR-ALREADY-CLAIMED)
      (asserts! (>= (get-balance) amount) ERR-INSUFFICIENT-BALANCE)
      (try! (as-contract (stx-transfer? amount tx-sender student)))
      (map-set claims {student: student, session: session-id} true)
      (var-set total-grants-disbursed (+ (var-get total-grants-disbursed) amount))
      (print {event: "claim-grant", student: student, session-id: session-id, amount: amount})
      (ok true)
    ) 
  ) 
)

(define-public (emergency-withdraw (recipient principal) (amount uint))
  (begin
    (asserts! (is-owner) ERR-NOT-OWNER)
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    (asserts! (>= (get-balance) amount) ERR-INSUFFICIENT-BALANCE)
    (try! (as-contract (stx-transfer? amount tx-sender recipient)))
    (print {event: "emergency-withdraw", recipient: recipient, amount: amount})
    (ok true)
  )
)

;; Read-Only Functions
(define-read-only (get-balance)
  (stx-get-balance (as-contract tx-sender))
)

(define-read-only (get-owner)
  (var-get owner)
)

(define-read-only (get-total-deposits)
  (var-get total-deposits)
)

(define-read-only (get-total-grants-disbursed)
  (var-get total-grants-disbursed)
)

(define-read-only (get-student-info (student principal))
  (map-get? approved-students student)
)

(define-read-only (get-session-info (session-id uint))
  (map-get? sessions session-id)
)

(define-read-only (has-claimed (student principal) (session-id uint))
  (default-to false (map-get? claims {student: student, session: session-id}))
)