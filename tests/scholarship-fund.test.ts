import { describe, it, expect, beforeEach } from "vitest";
import { initSimnet } from "@hirosystems/clarinet-sdk";
import { Cl } from "@stacks/transactions";

describe("Scholarship Fund Contract", () => {
  let simnet: any;
  let deployer: string;
  let sponsor: string;
  let student1: string;
  let student2: string;
  let recipient: string;

  beforeEach(async () => {
    simnet = await initSimnet();
    const accounts = simnet.getAccounts();
    deployer = accounts.get("deployer")!;
    sponsor = accounts.get("wallet_1")!;
    student1 = accounts.get("wallet_2")!;
    student2 = accounts.get("wallet_3")!;
    recipient = accounts.get("wallet_4")!;
  });

  describe("deposit", () => {
    it("should allow sponsors to deposit STX", () => {
      const depositAmount = 1000;

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(depositAmount)],
        sponsor
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it("should reject zero or negative deposits", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(0)],
        sponsor
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(109))); // ERR-INVALID-AMOUNT
    });

    it("should update total-deposits", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(5000)],
        sponsor
      );

      const totalDeposits = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-total-deposits",
        [],
        deployer
      );

      expect(totalDeposits.result).toEqual(Cl.uint(5000));
    });
  });

  describe("approve-student", () => {
    it("should allow owner to approve students", () => {
      const amountPerSession = 500;

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(amountPerSession)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it("should reject non-owner approval attempts", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        sponsor
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(100))); // ERR-NOT-OWNER
    });

    it("should reject invalid amount for approval", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(0)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(109))); // ERR-INVALID-AMOUNT
    });

    it("should update student info", () => {
      const amountPerSession = 750;

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(amountPerSession)],
        deployer
      );

      const studentInfo = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-student-info",
        [Cl.principal(student1)],
        deployer
      );

      expect(studentInfo.result).toEqual(
        Cl.some(Cl.tuple({ "amount-per-session": Cl.uint(amountPerSession) }))
      );
    });
  });

  describe("revoke-student", () => {
    it("should allow owner to revoke students", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "revoke-student",
        [Cl.principal(student1)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it("should remove student from approved list", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "revoke-student",
        [Cl.principal(student1)],
        deployer
      );

      const studentInfo = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-student-info",
        [Cl.principal(student1)],
        deployer
      );

      expect(studentInfo.result).toEqual(Cl.none());
    });

    it("should reject non-owner revoke attempts", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "revoke-student",
        [Cl.principal(student1)],
        sponsor
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(100))); // ERR-NOT-OWNER
    });
  });

  describe("start-new-session", () => {
    it("should allow owner to start a new session", () => {
      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 10;

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.uint(1)));
    });

    it("should increment session IDs correctly", () => {
      const currentHeight = simnet.blockHeight;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(currentHeight + 10)],
        deployer
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(currentHeight + 20)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.uint(2)));
    });

    it("should reject non-owner session creation", () => {
      const currentHeight = simnet.blockHeight;

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(currentHeight + 10)],
        sponsor
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(100))); // ERR-NOT-OWNER
    });

    it("should reject start height not greater than current block height", () => {
      const currentHeight = simnet.blockHeight;

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(currentHeight)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(108))); // ERR-INVALID-START-HEIGHT
    });

    it("should store session information correctly", () => {
      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 10;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      const sessionInfo = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-session-info",
        [Cl.uint(1)],
        deployer
      );

      expect(sessionInfo.result).toEqual(
        Cl.some(Cl.tuple({ "start-height": Cl.uint(startHeight) }))
      );
    });
  });

  describe("claim-grant", () => {
    it("should reject claim for non-approved students", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(101))); // ERR-NOT-APPROVED
    });

    it("should reject claim for non-existent sessions", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(999)],
        student1
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(105))); // ERR-INVALID-SESSION
    });

    it("should reject claim before session start height", () => {
      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 50;

      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(10000)],
        sponsor
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(103))); // ERR-SESSION-NOT-STARTED
    });

    it("should allow approved student to claim after session start", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(10000)],
        sponsor
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 2;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      // Advance blocks
      simnet.mineEmptyBlock(2);

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it("should reject duplicate claims for same session", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(10000)],
        sponsor
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 2;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      simnet.mineEmptyBlock(2);

      simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(104))); // ERR-ALREADY-CLAIMED
    });

    it("should update total-grants-disbursed", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(10000)],
        sponsor
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(750)],
        deployer
      );

      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 2;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      simnet.mineEmptyBlock(2);

      simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      const totalDisbursed = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-total-grants-disbursed",
        [],
        deployer
      );

      expect(totalDisbursed.result).toEqual(Cl.uint(750));
    });

    it("should reject claim when insufficient balance", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(100)],
        sponsor
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(5000)],
        deployer
      );

      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 2;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      simnet.mineEmptyBlock(2);

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(102))); // ERR-INSUFFICIENT-BALANCE
    });

    it("should allow multiple students to claim in same session", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(20000)],
        sponsor
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student1), Cl.uint(500)],
        deployer
      );

      simnet.callPublicFn(
        "scholarship-fund",
        "approve-student",
        [Cl.principal(student2), Cl.uint(600)],
        deployer
      );

      const currentHeight = simnet.blockHeight;
      const startHeight = currentHeight + 2;

      simnet.callPublicFn(
        "scholarship-fund",
        "start-new-session",
        [Cl.uint(startHeight)],
        deployer
      );

      simnet.mineEmptyBlock(2);

      simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student1
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "claim-grant",
        [Cl.uint(1)],
        student2
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.bool(true)));
    });
  });

  describe("emergency-withdraw", () => {
    it("should allow owner to emergency withdraw", () => {
      simnet.callPublicFn(
        "scholarship-fund",
        "deposit",
        [Cl.uint(5000)],
        sponsor
      );

      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "emergency-withdraw",
        [Cl.principal(recipient), Cl.uint(2000)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.ok(Cl.bool(true)));
    });

    it("should reject non-owner emergency withdrawals", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "emergency-withdraw",
        [Cl.principal(recipient), Cl.uint(1000)],
        sponsor
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(100))); // ERR-NOT-OWNER
    });

    it("should reject withdrawal with invalid amount", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "emergency-withdraw",
        [Cl.principal(recipient), Cl.uint(0)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(109))); // ERR-INVALID-AMOUNT
    });

    it("should reject withdrawal with insufficient balance", () => {
      const receipt = simnet.callPublicFn(
        "scholarship-fund",
        "emergency-withdraw",
        [Cl.principal(recipient), Cl.uint(10000)],
        deployer
      );

      expect(receipt.result).toEqual(Cl.error(Cl.uint(102))); // ERR-INSUFFICIENT-BALANCE
    });
  });

  describe("read-only functions", () => {
    it("should return contract owner", () => {
      const ownerResult = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-owner",
        [],
        deployer
      );

      expect(ownerResult.result).toEqual(Cl.principal(deployer));
    });

    it("should return zero balance initially", () => {
      const balanceResult = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-balance",
        [],
        deployer
      );

      expect(balanceResult.result).toEqual(Cl.uint(0));
    });

    it("has-claimed should return false for unclaimed sessions", () => {
      const hasClaimedResult = simnet.callReadOnlyFn(
        "scholarship-fund",
        "has-claimed",
        [Cl.principal(student1), Cl.uint(1)],
        deployer
      );

      expect(hasClaimedResult.result).toEqual(Cl.bool(false));
    });

    it("should return none for non-existent student info", () => {
      const studentInfo = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-student-info",
        [Cl.principal(student1)],
        deployer
      );

      expect(studentInfo.result).toEqual(Cl.none());
    });

    it("should return none for non-existent session info", () => {
      const sessionInfo = simnet.callReadOnlyFn(
        "scholarship-fund",
        "get-session-info",
        [Cl.uint(999)],
        deployer
      );

      expect(sessionInfo.result).toEqual(Cl.none());
    });
  });
});
