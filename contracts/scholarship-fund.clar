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
;; Checks if the current transaction sender is the contract owner
(define-private (is-owner)
  (is-eq tx-sender (var-get owner))
)

;; Public Functions
;; Allows users to deposit STX into the scholarship fund
(define-public (deposit (amount uint))
  (begin
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
    (var-set total-deposits (+ (var-get total-deposits) amount))
    (print {event: "deposit", sender: tx-sender, amount: amount})
    (ok true)
  )
)

;; Approves a student for grants with a specified amount per session
(define-public (approve-student (student principal) (amount-per-session uint))
  (begin
    (asserts! (is-owner) ERR-NOT-OWNER)
    (asserts! (> amount-per-session u0) ERR-INVALID-AMOUNT)
    (map-set approved-students student {amount-per-session: amount-per-session})
    (print {event: "approve-student", student: student, amount-per-session: amount-per-session})
    (ok true)
  )
)

;; Revokes a student's approval for grants
(define-public (revoke-student (student principal))
  (begin
    (asserts! (is-owner) ERR-NOT-OWNER)
    (map-delete approved-students student)
    (print {event: "revoke-student", student: student})
    (ok true)
  )
)

;; Starts a new scholarship session with a specified start block height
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

;; Allows approved students to claim their grant for a specific session
(define-public (claim-grant (session-id uint))
  (let (
    (student tx-sender) ;; Get the student principal
    (student-info (unwrap! (map-get? approved-students student) ERR-NOT-APPROVED)) ;; Fetch student approval info
    (session-info (unwrap! (map-get? sessions session-id) ERR-INVALID-SESSION)) ;; Fetch session details
    (amount (get amount-per-session student-info)) ;; Get the grant amount per session
    (start-height (get start-height session-info)) ;; Get the session start height
  )
    (begin
      (asserts! (>= stacks-block-height start-height) ERR-SESSION-NOT-STARTED) ;; Ensure session has started
      (asserts! (not (has-claimed student session-id)) ERR-ALREADY-CLAIMED) ;; Check if already claimed
      (asserts! (>= (get-balance) amount) ERR-INSUFFICIENT-BALANCE) ;; Ensure sufficient balance
      (try! (as-contract (stx-transfer? amount tx-sender student))) ;; Transfer STX to student
      (map-set claims {student: student, session: session-id} true) ;; Mark as claimed
      (var-set total-grants-disbursed (+ (var-get total-grants-disbursed) amount)) ;; Update total disbursed
      (print {event: "claim-grant", student: student, session-id: session-id, amount: amount}) ;; Log event
      (ok true)
    )
  )
)

;; Allows the owner to withdraw funds in case of emergency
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
;; Returns the current STX balance of the contract
(define-read-only (get-balance)
  (stx-get-balance (as-contract tx-sender))
)

;; Returns the contract owner
(define-read-only (get-owner)
  (var-get owner)
)

;; Returns the total STX deposited into the fund
(define-read-only (get-total-deposits)
  (var-get total-deposits)
)

;; Returns the total STX disbursed as grants
(define-read-only (get-total-grants-disbursed)
  (var-get total-grants-disbursed)
)

;; Returns the approval info for a student
(define-read-only (get-student-info (student principal))
  (map-get? approved-students student)
)

;; Returns the info for a specific session
(define-read-only (get-session-info (session-id uint))
  (map-get? sessions session-id)
)

;; Checks if a student has claimed their grant for a specific session
(define-read-only (has-claimed (student principal) (session-id uint))
  (default-to false (map-get? claims {student: student, session: session-id}))
)