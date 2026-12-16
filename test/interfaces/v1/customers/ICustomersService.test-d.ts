import { expectTypeOf, test } from "vitest";
import type {
	Customer,
	CustomerAccountLimit,
	CustomerKycHistory,
	CustomerKycResult,
	CustomerList,
} from "../../../../src/index.js";
import type { ICustomersService } from "../../../../src/interfaces/v1/customers/ICustomersService.js";
import type { Nomba } from "../../../../src/nomba.js";
import type { CustomersService } from "../../../../src/services/v1/customers/customers.service.js";

test("CustomersService implements ICustomersService, exactly", () => {
	expectTypeOf<CustomersService>().toMatchTypeOf<ICustomersService>();
	expectTypeOf<keyof ICustomersService>().toEqualTypeOf<
		keyof CustomersService
	>();
});

test("nomba.customers is typed as ICustomersService", () => {
	expectTypeOf<Nomba["customers"]>().toEqualTypeOf<ICustomersService>();
});

test("return types match the documented response shapes", () => {
	type Returns<K extends keyof ICustomersService> = ReturnType<
		ICustomersService[K]
	>;
	expectTypeOf<
		Returns<"create" | "get" | "update" | "close" | "createAccount">
	>().toEqualTypeOf<Promise<Customer>>();
	expectTypeOf<Returns<"list">>().toEqualTypeOf<Promise<CustomerList>>();
	expectTypeOf<Returns<"iterate">>().toEqualTypeOf<AsyncGenerator<Customer>>();
	expectTypeOf<Returns<"submitKyc">>().toEqualTypeOf<
		Promise<CustomerKycResult>
	>();
	expectTypeOf<Returns<"getKyc">>().toEqualTypeOf<
		Promise<CustomerKycHistory>
	>();
	expectTypeOf<Returns<"getAccountLimits">>().toEqualTypeOf<
		Promise<CustomerAccountLimit[]>
	>();
	expectTypeOf<Returns<"setAccountLimits">>().toEqualTypeOf<
		Promise<CustomerAccountLimit>
	>();
	expectTypeOf<Returns<"removeAccountLimits">>().toEqualTypeOf<
		Promise<CustomerAccountLimit | undefined>
	>();
});
