import { describe, expectTypeOf, test } from "vitest";
import type {
	CreateCustomerParams,
	Customer,
	CustomerAccountLimit,
	CustomerAccountLimits,
	CustomerKycCharge,
	CustomerKycHistory,
	CustomerKycResult,
	CustomerKycSubmission,
	CustomerList,
	ListCustomersParams,
	SubmitCustomerKycParams,
	UpdateCustomerParams,
} from "../../../../src/types/v1/customers/customers.types.js";
import type { RequiredKeys } from "../../../type-helpers.js";

describe("customers.types required fields", () => {
	test("params", () => {
		expectTypeOf<RequiredKeys<CreateCustomerParams>>().toEqualTypeOf<
			"customerReference" | "customerName" | "email" | "phone" | "customerType"
		>();
		expectTypeOf<RequiredKeys<UpdateCustomerParams>>().toEqualTypeOf<never>();
		expectTypeOf<RequiredKeys<ListCustomersParams>>().toEqualTypeOf<never>();
		expectTypeOf<RequiredKeys<CustomerAccountLimits>>().toEqualTypeOf<never>();
	});

	test("SubmitCustomerKycParams needs dateOfBirth and at least one ID", () => {
		type Dob = { dateOfBirth: string };
		expectTypeOf<Dob & { bvn: string }>().toExtend<SubmitCustomerKycParams>();
		expectTypeOf<Dob & { nin: string }>().toExtend<SubmitCustomerKycParams>();
		expectTypeOf<
			Dob & { bvn: string; nin: string }
		>().toExtend<SubmitCustomerKycParams>();
		expectTypeOf<Dob>().not.toExtend<SubmitCustomerKycParams>();
		expectTypeOf<{
			bvn: string;
		}>().not.toExtend<SubmitCustomerKycParams>();
	});

	test("responses", () => {
		expectTypeOf<RequiredKeys<Customer>>().toEqualTypeOf<
			| "customerId"
			| "customerAccountId"
			| "customerReference"
			| "email"
			| "phone"
			| "customerName"
			| "customerType"
			| "kycLevel"
			| "validationStatus"
			| "lifecycleStatus"
			| "createdAt"
			| "updatedAt"
		>();
		expectTypeOf<RequiredKeys<CustomerList>>().toEqualTypeOf<"results">();
		expectTypeOf<RequiredKeys<CustomerKycResult>>().toEqualTypeOf<
			"customer" | "requestRef" | "submissions" | "message"
		>();
		expectTypeOf<RequiredKeys<CustomerKycHistory>>().toEqualTypeOf<
			"kycLevel" | "validationStatus" | "submissions"
		>();
		expectTypeOf<RequiredKeys<CustomerKycSubmission>>().toEqualTypeOf<
			| "submissionRef"
			| "requestRef"
			| "idType"
			| "status"
			| "createdAt"
			| "updatedAt"
		>();
		expectTypeOf<RequiredKeys<CustomerKycCharge>>().toEqualTypeOf<
			| "chargeRef"
			| "lookupOutcome"
			| "amount"
			| "currency"
			| "status"
			| "createdAt"
		>();
		expectTypeOf<
			RequiredKeys<CustomerAccountLimit>
		>().toEqualTypeOf<"product">();
	});
});
