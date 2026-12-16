/**
 * @module nomba/types/customers
 * @description Merchant customers and customer accounts types
 */

export type CustomerType = "INDIVIDUAL" | "BUSINESS";

/** None verified, BVN verified, or BVN and NIN verified. A NIN alone stays on `LEVEL_ZERO`. */
export type CustomerKycLevel = "LEVEL_ZERO" | "LEVEL_ONE" | "LEVEL_TWO";

/** The result of the latest KYC request. */
export type CustomerValidationStatus = "PENDING" | "VALIDATED" | "FAILED";

/** `CLOSING` while a close is in progress. */
export type CustomerLifecycleStatus = "ACTIVE" | "CLOSING" | "CLOSED";

/** `TRANSFER` is bank and wallet transfers; `VAS` is airtime, data and bill payments. */
export type CustomerAccountProduct = "TRANSFER" | "VAS";

export type CustomerKycFailureCode =
	| "ID_NOT_FOUND"
	| "NAME_MISMATCH"
	| "DOB_MISMATCH"
	| "ID_RESTRICTED"
	/** The check couldn't finish; it can be retried. */
	| "VERIFICATION_UNAVAILABLE"
	/** Your balance couldn't cover the verification fee. */
	| "INSUFFICIENT_BALANCE"
	| "CHARGE_FAILED"
	/** The check couldn't finish; it can be retried. */
	| "COMPLETION_FAILED"
	/** Not looked up or charged, because an earlier check in the same request couldn't finish. */
	| "NOT_CHECKED";

export type CreateCustomerParams = {
	/** Your own unique reference. It stays with this customer for good, even after a close. */
	customerReference: string;
	/** First and last name at least, up to 100 characters: letters, spaces, hyphens, apostrophes, periods. KYC checks it, and it can't be changed later. */
	customerName: string;
	email: string;
	phone: string;
	customerType: CustomerType;
};

/** Send only the fields to change; an empty string clears the field. */
export type UpdateCustomerParams = {
	email?: string;
	phone?: string;
};

export type ListCustomersParams = {
	/** Exact match. */
	customerReference?: string;
	/** Exact match. */
	email?: string;
	/** Exact match. */
	phone?: string;
	/** Page size. Defaults to 20, at most 100. */
	limit?: number;
	cursor?: string;
};

export type Customer = {
	/** Nomba's ID for the customer. Every other customer method takes it. */
	customerId: string;
	/** Use as the `subAccountId` for virtual accounts, transfers, bills, balance and transactions. `null` until `createAccount`. */
	customerAccountId: string | null;
	customerReference: string;
	/** `null` when cleared. */
	email: string | null;
	/** `null` when cleared. */
	phone: string | null;
	customerName: string;
	customerType: CustomerType;
	/** The name on the customer account, once it exists. */
	accountName?: string | null;
	/** The verified BVN. */
	bvn?: string | null;
	/** The verified NIN. */
	nin?: string | null;
	kycLevel: CustomerKycLevel;
	validationStatus: CustomerValidationStatus;
	/** Set only when the latest KYC request failed. */
	failureCode?: CustomerKycFailureCode | null;
	failureReason?: string | null;
	lifecycleStatus: CustomerLifecycleStatus;
	/** e.g. "2026-12-10T09:15:22.481203". The docs don't state the time zone. */
	createdAt: string;
	updatedAt: string;
	closedAt?: string | null;
	/** Only on the `close` response: how many virtual accounts the close expired. */
	expiredVirtualAccountCount?: number;
};

export type CustomerList = {
	results: Customer[];
	/** Pass as `cursor` to get the next page. `null` or absent on the last page. */
	cursor?: string | null;
};

/** At least one of `bvn` and `nin` is required. An ID already verified can be left out. */
export type SubmitCustomerKycParams = {
	/** Format `yyyy-MM-dd`. Must match the ID records. */
	dateOfBirth: string;
} & (
	| {
			/** 11 digits. */
			bvn: string;
			/** 11 digits. */
			nin?: string;
	  }
	| { bvn?: string; nin: string }
);

export type CustomerKycCharge = {
	/** `kyc:` followed by the `submissionRef`. */
	chargeRef: string;
	lookupOutcome: "FOUND" | "NOT_FOUND";
	/** Decimal string, e.g. "700.00" */
	amount: string;
	currency: string;
	status: "PENDING" | "CHARGED" | "NOT_CHARGED";
	createdAt: string;
	/** Absent until the fee is taken. */
	chargedAt?: string;
};

/** The check of one ID. */
export type CustomerKycSubmission = {
	submissionRef: string;
	/** Shared by the submissions of one KYC request. */
	requestRef: string;
	idType: "BVN" | "NIN";
	status: "PENDING" | "PASSED" | "FAILED";
	/** Only when `status` is `FAILED`. */
	failureCode?: CustomerKycFailureCode;
	createdAt: string;
	updatedAt: string;
	/** The verification fee. Absent when the ID was not charged. */
	charge?: CustomerKycCharge;
};

export type CustomerKycResult = {
	customer: Customer;
	/** `null` when no ID was checked. */
	requestRef: string | null;
	/** One per ID checked in this request, BVN first. Check each `status`: a failed check still resolves. */
	submissions: CustomerKycSubmission[];
	/** What the customer's level is now and what to send next. */
	message: string;
};

export type CustomerKycHistory = {
	kycLevel: CustomerKycLevel;
	validationStatus: CustomerValidationStatus;
	/** Every ID check made for the customer, newest first. */
	submissions: CustomerKycSubmission[];
};

/** `NombaError.data` when `createAccount` fails with 422: your tier's customer account limit was reached. */
export type CustomerAccountCountLimit = {
	/** Active customer accounts, or new ones per day (resets at midnight Lagos time). */
	errorCode:
		| "customer_account_limit_exceeded"
		| "customer_account_daily_limit_exceeded";
	/** e.g. "customer_accounts" */
	product: string;
	/** e.g. "STARTER" */
	tier: string;
	limit: number;
	used: number;
};

/** Amounts are in naira. A limit left out or `null` means no limit at that level. */
export type CustomerAccountLimits = {
	perTransactionLimit?: number | null;
	dailyLimit?: number | null;
	monthlyLimit?: number | null;
	/** The most transactions in a rolling hour. */
	velocityPerHour?: number | null;
	/** `false` switches the product off on this customer account. Defaults to `true`. */
	enabled?: boolean;
};

export type CustomerAccountLimit = {
	product: CustomerAccountProduct;
	/** The limits you set. Absent when you set none. */
	limits?: CustomerAccountLimits;
	/** What applies right now. Differs from `limits` for 24 hours after a raise. */
	inForce?: CustomerAccountLimits;
	/** When a pending raise takes effect (UTC). Absent when no raise is pending. */
	raiseTakesEffectAt?: string;
	/** Your business's own tier limits, which yours can't exceed. Absent when there are none. */
	businessLimits?: CustomerAccountLimits;
};
