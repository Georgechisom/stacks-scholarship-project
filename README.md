# Stacks Scholarship Project

A decentralized scholarship fund built on the Stacks blockchain using Clarity smart contracts. This contract allows sponsors to deposit STX, administrators to approve students and manage sessions, and approved students to claim grants per session.

## Overview

The Scholarship Fund contract enables a transparent and automated way to manage educational scholarships. Key features include:

- **Deposits**: Anyone can deposit STX into the fund
- **Student Approval**: Admin approves students with specific grant amounts per session
- **Session Management**: Admin starts new scholarship sessions with start block heights
- **Grant Claims**: Approved students can claim their grants once sessions start
- **Emergency Withdrawals**: Admin can withdraw funds in emergencies
- **Transparency**: All actions are logged and balances are publicly queryable

## Contract Structure

### Constants

- Error codes for various failure scenarios (e.g., `ERR-NOT-OWNER`, `ERR-NOT-APPROVED`)

### Data Variables

- `owner`: The contract administrator
- `next-session-id`: Counter for session IDs
- `total-deposits`: Total STX deposited
- `total-grants-disbursed`: Total STX paid out as grants

### Data Maps

- `approved-students`: Maps student principals to their grant amounts per session
- `sessions`: Maps session IDs to start block heights
- `claims`: Tracks which students have claimed grants for specific sessions

## Functions

### Public Functions

#### `deposit(amount: uint)`

Allows users to deposit STX into the scholarship fund.

- **Parameters**: `amount` - Amount of STX to deposit (must be > 0)
- **Returns**: `(ok true)` on success
- **Events**: Logs deposit event with sender, amount

#### `approve-student(student: principal, amount-per-session: uint)`

Approves a student for grants with a specified amount per session.

- **Parameters**:
  - `student` - Principal of the student to approve
  - `amount-per-session` - Grant amount per session (must be > 0)
- **Requires**: Caller must be owner
- **Returns**: `(ok true)` on success
- **Events**: Logs approval event

#### `revoke-student(student: principal)`

Revokes a student's approval for grants.

- **Parameters**: `student` - Principal of the student to revoke
- **Requires**: Caller must be owner
- **Returns**: `(ok true)` on success
- **Events**: Logs revocation event

#### `start-new-session(start-height: uint)`

Starts a new scholarship session with a specified start block height.

- **Parameters**: `start-height` - Block height when session starts (must be > current height)
- **Requires**: Caller must be owner
- **Returns**: `(ok session-id)` on success
- **Events**: Logs session start event

#### `claim-grant(session-id: uint)`

Allows approved students to claim their grant for a specific session.

- **Parameters**: `session-id` - ID of the session to claim for
- **Requires**:
  - Student must be approved
  - Session must exist and have started
  - Student hasn't already claimed for this session
  - Sufficient contract balance
- **Returns**: `(ok true)` on success
- **Events**: Logs claim event with student, session, amount

#### `emergency-withdraw(recipient: principal, amount: uint)`

Allows the owner to withdraw funds in case of emergency.

- **Parameters**:
  - `recipient` - Principal to receive the funds
  - `amount` - Amount to withdraw (must be > 0)
- **Requires**: Caller must be owner, sufficient balance
- **Returns**: `(ok true)` on success
- **Events**: Logs withdrawal event

### Read-Only Functions

#### `get-balance()`

Returns the current STX balance of the contract.

#### `get-owner()`

Returns the contract owner principal.

#### `get-total-deposits()`

Returns the total STX deposited into the fund.

#### `get-total-grants-disbursed()`

Returns the total STX disbursed as grants.

#### `get-student-info(student: principal)`

Returns the approval info for a student (amount per session).

#### `get-session-info(session-id: uint)`

Returns the info for a specific session (start height).

#### `has-claimed(student: principal, session-id: uint)`

Checks if a student has claimed their grant for a specific session.

## Setup and Deployment

### Prerequisites

- [Clarinet](https://github.com/hirosystems/clarinet) installed
- Node.js and npm for testing

### Installation

1. Clone the repository
2. Install dependencies: `npm install`

### Testing

Run the test suite:

```bash
npm test
```

### Deployment

1. Configure deployment settings in `deployments/default.devnet-plan.yaml`
2. Deploy to devnet: `clarinet deployments generate --devnet`
3. For mainnet deployment, update the plan file accordingly

## Usage Examples

### Deposit Funds

```clarity
(contract-call? .scholarship-fund deposit u1000000) ;; Deposit 1 STX
```

### Approve Student

```clarity
(contract-call? .scholarship-fund approve-student 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM u500000) ;; Approve for 0.5 STX per session
```

### Start Session

```clarity
(contract-call? .scholarship-fund start-new-session u1000) ;; Start session at block 1000
```

### Claim Grant

```clarity
(contract-call? .scholarship-fund claim-grant u1) ;; Claim for session 1
```

## Security Considerations

- Only the owner can approve/revoke students, start sessions, and perform emergency withdrawals
- Students can only claim once per session
- Claims are only allowed after the session start block height
- All transfers use the contract's balance, ensuring no double-spending

## Events

The contract emits events for all major actions:

- `deposit`: When funds are deposited
- `approve-student`: When a student is approved
- `revoke-student`: When a student is revoked
- `start-session`: When a new session is started
- `claim-grant`: When a grant is claimed
- `emergency-withdraw`: When emergency withdrawal occurs

## License

This project is open source and available under the MIT License.
